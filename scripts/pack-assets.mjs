// 把 assets-private/build 里转换好的模型和贴图压缩、加密，生成 src/generated/assets.js
// 授权要求：网页里不能出现可以直接拿走的模型原文件，所以这里用 AES-GCM 加密。
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import crypto from 'node:crypto';

const SRC = 'assets-private/build';
const OUT = 'src/generated/assets.js';
const FILES = ['puppy.glb', 'offsets.json', 'albedo.webp', 'normal.webp', 'roughness.webp', 'ao.webp'];
const GZIP = /\.(glb|json)$/;

const key = crypto.randomBytes(32);
const items = {};
let total = 0;

for (const name of FILES) {
  const file = path.join(SRC, name);
  if (!fs.existsSync(file)) {
    console.error(`缺少 ${file}，请先用 tools/convert.html 转换模型`);
    process.exit(1);
  }
  const raw = fs.readFileSync(file);
  const packed = GZIP.test(name) ? zlib.gzipSync(raw, { level: 9 }) : raw;
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv('aes-256-gcm', key, iv);
  const data = Buffer.concat([cipher.update(packed), cipher.final(), cipher.getAuthTag()]);
  items[name] = { iv: iv.toString('base64'), gz: GZIP.test(name), data: data.toString('base64') };
  total += data.length;
  console.log(`${name}: ${(raw.length / 1024).toFixed(0)} KB → ${(data.length / 1024).toFixed(0)} KB`);
}

fs.mkdirSync(path.dirname(OUT), { recursive: true });
fs.writeFileSync(OUT,
  '// 自动生成，不要手改。由 scripts/pack-assets.mjs 生成\n' +
  `export const K = ${JSON.stringify(key.toString('base64'))};\n` +
  `export const ITEMS = ${JSON.stringify(items)};\n`);
console.log(`加密素材合计 ${(total / 1024).toFixed(0)} KB（base64 后约 ${(total * 4 / 3 / 1024).toFixed(0)} KB）`);
