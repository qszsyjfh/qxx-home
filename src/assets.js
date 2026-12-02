// 运行时读取素材
// - 正式版：素材是加密内嵌在网页里的，这里解密
// - 本地预览：直接从你电脑的 assets-private/build 读取（手机通过 Wi-Fi 打开 http 地址时，浏览器不允许用解密功能）
import { K, ITEMS } from './generated/assets.js';

const b64 = (s) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));

let keyPromise;
function getKey() {
  keyPromise ??= crypto.subtle.importKey('raw', b64(K), 'AES-GCM', false, ['decrypt']);
  return keyPromise;
}

async function gunzip(buf) {
  const stream = new Blob([buf]).stream().pipeThrough(new DecompressionStream('gzip'));
  return new Response(stream).arrayBuffer();
}

export async function loadAsset(name) {
  if (import.meta.env.DEV) {
    const res = await fetch(`/assets-private/build/${name}`);
    if (!res.ok) throw new Error('本地预览找不到素材：' + name);
    return res.arrayBuffer();
  }
  const item = ITEMS[name];
  if (!item) throw new Error('没有这个素材：' + name);
  const plain = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: b64(item.iv) }, await getKey(), b64(item.data));
  return item.gz ? gunzip(plain) : plain;
}

export async function loadImageBitmap(name) {
  const buf = await loadAsset(name);
  return createImageBitmap(new Blob([buf], { type: 'image/webp' }), { imageOrientation: 'flipY' });
}
