import * as THREE from "three";

const COMPOSITE = /* glsl */ `
uniform sampler2D tScene;
uniform sampler2D tBloom;
uniform vec2 uTexel;
uniform float uBloom;
varying vec2 vUv;

float luma(vec3 c) { return dot(c, vec3(0.299, 0.587, 0.114)); }

void main() {
  vec3 rgbM = texture2D(tScene, vUv).rgb;
  float lM = luma(rgbM);
  float lN = luma(texture2D(tScene, vUv + vec2(0.0, uTexel.y)).rgb);
  float lS = luma(texture2D(tScene, vUv - vec2(0.0, uTexel.y)).rgb);
  float lE = luma(texture2D(tScene, vUv + vec2(uTexel.x, 0.0)).rgb);
  float lW = luma(texture2D(tScene, vUv - vec2(uTexel.x, 0.0)).rgb);
  vec2 dir = vec2(lW - lE, lS - lN);
  float dirReduce = max((lN + lS + lE + lW) * 0.25 * 0.5, 1.0 / 128.0);
  float inv = 1.0 / (min(abs(dir.x), abs(dir.y)) + dirReduce);
  dir = clamp(dir * inv * uTexel, vec2(-2.0), vec2(2.0)) * uTexel;
  vec3 a = 0.5 * (
    texture2D(tScene, vUv + dir * (1.0 / 3.0 - 0.5)).rgb +
    texture2D(tScene, vUv + dir * (2.0 / 3.0 - 0.5)).rgb
  );
  vec3 b = a * 0.5 + 0.25 * (
    texture2D(tScene, vUv + dir * -0.5).rgb +
    texture2D(tScene, vUv + dir * 0.5).rgb
  );
  float lA = luma(a);
  float lMin = min(lM, min(min(lN, lS), min(lE, lW)));
  float lMax = max(lM, max(max(lN, lS), max(lE, lW)));
  vec3 sceneCol = (luma(b) < lMin || luma(b) > lMax) ? a : b;

  vec3 bloom = texture2D(tBloom, vUv).rgb;
  vec3 col = sceneCol + bloom * uBloom;
  float l = dot(col, vec3(0.299, 0.587, 0.114));
  vec3 shadowTint = col * vec3(0.92, 1.02, 1.04);
  vec3 sunTint = col * vec3(1.08, 1.03, 0.94);
  col = mix(shadowTint, sunTint, smoothstep(0.16, 0.68, l));
  col = mix(vec3(l), col, 1.32);
  col *= 1.06;
  float vig = smoothstep(1.15, 0.35, length(vUv - 0.5));
  col *= mix(0.94, 1.0, vig);
  gl_FragColor = vec4(col, 1.0);
}
`;

const BRIGHT = /* glsl */ `
uniform sampler2D tScene;
varying vec2 vUv;
void main() {
  vec3 c = texture2D(tScene, vUv).rgb;
  float l = dot(c, vec3(0.2126, 0.7152, 0.0722));
  gl_FragColor = vec4(c * smoothstep(0.72, 1.15, l), 1.0);
}
`;

const BLUR = /* glsl */ `
uniform sampler2D tScene;
uniform vec2 uDir;
varying vec2 vUv;
void main() {
  vec3 c = texture2D(tScene, vUv).rgb * 0.227;
  c += texture2D(tScene, vUv + uDir * 1.4).rgb * 0.316;
  c += texture2D(tScene, vUv - uDir * 1.4).rgb * 0.316;
  c += texture2D(tScene, vUv + uDir * 3.2).rgb * 0.07;
  c += texture2D(tScene, vUv - uDir * 3.2).rgb * 0.07;
  gl_FragColor = vec4(c, 1.0);
}
`;

export function createPost(renderer) {
  const sceneRT = makeRT(16, 16);
  const bloomA = makeRT(8, 8);
  const bloomB = makeRT(8, 8);
  const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2));
  const cam = new THREE.Camera();
  const stage = new THREE.Scene();
  stage.add(quad);
  const brightMat = new THREE.ShaderMaterial({
    uniforms: { tScene: { value: sceneRT.texture } },
    vertexShader: "varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }",
    fragmentShader: BRIGHT,
    depthTest: false,
    toneMapped: false,
  });
  const blurMat = new THREE.ShaderMaterial({
    uniforms: {
      tScene: { value: bloomA.texture },
      uDir: { value: new THREE.Vector2(1, 0) },
    },
    vertexShader: brightMat.vertexShader,
    fragmentShader: BLUR,
    depthTest: false,
    toneMapped: false,
  });
  const compMat = new THREE.ShaderMaterial({
    uniforms: {
      tScene: { value: sceneRT.texture },
      tBloom: { value: bloomB.texture },
      uTexel: { value: new THREE.Vector2(1, 1) },
      uBloom: { value: 0.4 },
    },
    vertexShader: brightMat.vertexShader,
    fragmentShader: COMPOSITE,
    depthTest: false,
    toneMapped: false,
  });

  let bloomStrength = 0.4;

  function resize(width, height, tier) {
    sceneRT.setSize(width, height);
    const bw = Math.max(8, width >> 2);
    const bh = Math.max(8, height >> 2);
    bloomA.setSize(bw, bh);
    bloomB.setSize(bw, bh);
    compMat.uniforms.uTexel.value.set(1 / width, 1 / height);
    bloomStrength = tier.bloom;
    compMat.uniforms.uBloom.value = bloomStrength;
  }

  function render(scene, camera) {
    renderer.setRenderTarget(sceneRT);
    renderer.clear();
    renderer.render(scene, camera);
    if (bloomStrength > 0.01) {
      quad.material = brightMat;
      renderer.setRenderTarget(bloomA);
      renderer.clear();
      renderer.render(stage, cam);
      blurMat.uniforms.tScene.value = bloomA.texture;
      blurMat.uniforms.uDir.value.set(1 / bloomA.width, 0);
      quad.material = blurMat;
      renderer.setRenderTarget(bloomB);
      renderer.render(stage, cam);
      blurMat.uniforms.tScene.value = bloomB.texture;
      blurMat.uniforms.uDir.value.set(0, 1 / bloomA.height);
      renderer.setRenderTarget(bloomA);
      renderer.render(stage, cam);
      compMat.uniforms.tBloom.value = bloomA.texture;
    } else {
      compMat.uniforms.uBloom.value = 0;
    }
    quad.material = compMat;
    renderer.setRenderTarget(null);
    renderer.render(stage, cam);
    compMat.uniforms.uBloom.value = bloomStrength;
  }

  return { resize, render };
}

function makeRT(w, h) {
  return new THREE.WebGLRenderTarget(w, h, {
    minFilter: THREE.LinearFilter,
    magFilter: THREE.LinearFilter,
    depthBuffer: true,
    colorSpace: THREE.SRGBColorSpace,
  });
}
