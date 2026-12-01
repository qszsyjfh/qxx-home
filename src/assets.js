// 运行时解密内嵌的素材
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
  const item = ITEMS[name];
  if (!item) throw new Error('没有这个素材：' + name);
  const plain = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: b64(item.iv) }, await getKey(), b64(item.data));
  return item.gz ? gunzip(plain) : plain;
}

export async function loadImageBitmap(name) {
  const buf = await loadAsset(name);
  return createImageBitmap(new Blob([buf], { type: 'image/webp' }), { imageOrientation: 'flipY' });
}
