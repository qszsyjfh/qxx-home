// 毛发效果：在小狗身上叠几层“外壳”，每层只保留一部分像素，看起来像一根根绒毛
// 所有外壳共用同一套骨骼，跟着动作一起动
import * as THREE from 'three';

function noiseTexture() {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext('2d');
  const img = ctx.createImageData(size, size);
  for (let i = 0; i < size * size; i++) {
    const v = Math.random() ** 1.6 * 255;
    img.data[i * 4] = img.data[i * 4 + 1] = img.data[i * 4 + 2] = v;
    img.data[i * 4 + 3] = 255;
  }
  ctx.putImageData(img, 0, 0);
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.magFilter = THREE.NearestFilter;
  tex.minFilter = THREE.NearestFilter;
  tex.generateMipmaps = false;
  return tex;
}

export function addFur(skinned, map, { length = 0.013, density = 70 } = {}) {
  const lowEnd = (navigator.hardwareConcurrency || 4) <= 4;
  const layers = lowEnd ? 6 : 12;
  const uniforms = {
    uShell: { value: 0 },
    uFurLen: { value: length },
    uDensity: { value: density },
    uNoise: { value: noiseTexture() },
  };
  const material = new THREE.MeshStandardMaterial({ map, roughness: 1, metalness: 0 });
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms);
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nuniform float uShell;\nuniform float uFurLen;')
      .replace('#include <skinning_vertex>', '#include <skinning_vertex>\ntransformed += normalize(objectNormal) * uFurLen * uShell;');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform float uShell;\nuniform float uDensity;\nuniform sampler2D uNoise;')
      .replace('#include <map_fragment>', `#include <map_fragment>
        float strand = texture2D(uNoise, vMapUv * uDensity).r;
        if (strand < uShell * 0.95 + 0.05) discard;
        // 眼睛、鼻子这种很深的地方不长毛
        if (dot(diffuseColor.rgb, vec3(0.333)) < 0.1) discard;
        diffuseColor.rgb *= mix(0.8, 1.08, uShell);`);
  };
  material.customProgramCacheKey = () => 'shiba-fur';

  const shells = [];
  for (let i = 1; i <= layers; i++) {
    const shell = new THREE.SkinnedMesh(skinned.geometry, material);
    shell.bind(skinned.skeleton, skinned.bindMatrix);
    shell.frustumCulled = false;
    shell.castShadow = false;
    shell.receiveShadow = true;
    const k = i / layers;
    shell.onBeforeRender = () => {
      uniforms.uShell.value = k;
      material.uniformsNeedUpdate = true;
    };
    skinned.parent.add(shell);
    shells.push(shell);
  }
  return {
    material,
    shells,
    setVisible(v) { shells.forEach((s) => { s.visible = v; }); },
  };
}
