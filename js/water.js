import * as THREE from "three";
import { WATER_Y } from "./hole.js";

const VERT = /* glsl */ `
uniform float uTime;
uniform mat4 uTextureMatrix;
varying vec4 vReflectUv;
varying vec3 vWorld;
varying vec3 vViewPos;
varying float vWave;

float swell(vec2 p, float t) {
  float far = smoothstep(12.0, 30.0, length(p));
  float w = sin(p.x * 0.22 + t * 0.55) * 0.55 + sin(p.y * 0.18 - t * 0.4) * 0.45;
  return w * mix(0.006, 0.028, far);
}

void main() {
  vec3 pos = position;
  float w = swell(pos.xz, uTime);
  pos.y += w;
  vec4 world = modelMatrix * vec4(pos, 1.0);
  vWorld = world.xyz;
  vWave = w;
  vec4 mv = modelViewMatrix * vec4(pos, 1.0);
  vViewPos = mv.xyz;
  vReflectUv = uTextureMatrix * world;
  gl_Position = projectionMatrix * mv;
}
`;

const FRAG = /* glsl */ `
uniform sampler2D uReflection;
uniform sampler2D uRefraction;
uniform sampler2D uDepth;
uniform float uTime;
uniform vec3 uSunDir;
uniform vec2 uResolution;
uniform float uNear;
uniform float uFar;
uniform float uRefractionOn;
uniform float uBallWet;
uniform vec3 uBall;
uniform vec3 uShallow;
uniform vec3 uDeep;

varying vec4 vReflectUv;
varying vec3 vWorld;
varying vec3 vViewPos;
varying float vWave;

float swDepth(float z) {
  return (uNear * uFar) / ((uFar - uNear) * z - uFar);
}

float swCaustic(vec2 p, float t) {
  vec2 q = p * 0.85;
  float h = sin(q.x * 1.7 + t * 0.55) + sin(q.y * 1.45 - t * 0.42);
  h += sin((q.x + q.y) * 1.15 + t * 0.33);
  float w = sin(q.x * 3.1 + h + t) * sin(q.y * 2.8 - h * 0.6);
  return pow(max(w, 0.0), 12.0);
}

vec3 waveNormal(vec2 p, float t) {
  float e = 0.45;
  float h = sin(p.x * 0.85 + t * 0.7) + sin(p.y * 0.72 - t * 0.55) * 0.75 + sin((p.x + p.y) * 0.48 + t * 0.4) * 0.35;
  float hx = sin((p.x + e) * 0.85 + t * 0.7) + sin(p.y * 0.72 - t * 0.55) * 0.75 + sin((p.x + e + p.y) * 0.48 + t * 0.4) * 0.35;
  float hz = sin(p.x * 0.85 + t * 0.7) + sin((p.y + e) * 0.72 - t * 0.55) * 0.75 + sin((p.x + p.y + e) * 0.48 + t * 0.4) * 0.35;
  float dx = (hx - h) / e;
  float dz = (hz - h) / e;
  return normalize(vec3(-dx * 0.07, 1.0, -dz * 0.07));
}

void main() {
  vec3 n = waveNormal(vWorld.xz, uTime);
  vec2 screen = gl_FragCoord.xy / uResolution;
  vec2 distort = n.xz * 0.012;
  vec2 refrUv = clamp(screen + distort, 0.002, 0.998);
  vec3 viewDir = normalize(cameraPosition - vWorld);
  float ndv = clamp(dot(n, viewDir), 0.0, 1.0);
  // Water F0 is about 0.02. Looking down stays clear; only a glance picks up the sky.
  float fres = 0.02 + 0.98 * pow(1.0 - ndv, 5.0);
  fres = clamp(fres, 0.0, 0.55);

  vec4 reflH = vReflectUv + vec4(distort, 0.0, 0.0);
  vec2 reflUv = reflH.xy / max(reflH.w, 0.0001);
  vec3 refl = texture2D(uReflection, clamp(reflUv, 0.001, 0.999)).rgb;
  vec3 skyTint = vec3(0.62, 0.82, 0.95);
  refl = mix(refl, skyTint, 0.62);
  refl *= vec3(0.72, 0.86, 0.98);

  float radial = length(vWorld.xz);
  float lagoon = 1.0 - smoothstep(7.5, 16.0, radial);
  vec3 refr;
  float foam = 0.0;
  float depthMix = 0.15;
  if (uRefractionOn > 0.5) {
    refr = texture2D(uRefraction, refrUv).rgb;
    float dz = texture2D(uDepth, refrUv).x;
    float sceneZ = swDepth(dz);
    float diff = clamp(abs(sceneZ - vViewPos.z), 0.0, 8.0);
    depthMix = clamp(diff * 0.28, 0.0, 0.78);
    foam = (1.0 - smoothstep(0.04, 0.55, diff));
    foam *= 0.72 + 0.28 * sin(vWorld.x * 4.2 + vWorld.z * 3.6 - uTime * 1.6);
  } else {
    float shore = smoothstep(0.7, 0.0, abs(radial - 3.35)) + smoothstep(0.7, 0.0, abs(radial - 5.4));
    refr = mix(uShallow, uDeep, 0.25);
    foam = shore * (0.6 + 0.4 * sin(vWorld.x * 4.0 + uTime * 1.5));
    depthMix = 0.2;
  }
  depthMix = mix(depthMix, 0.95, 1.0 - lagoon);
  vec3 waterCol = mix(uShallow, uDeep, depthMix);
  refr *= vec3(0.62, 0.95, 0.9);
  refr = mix(refr, waterCol, 0.42 + depthMix * 0.5);
  float cau = swCaustic(vWorld.xz * 1.3, uTime) + 0.55 * swCaustic(vWorld.xz * 2.1 + 2.0, uTime * 1.2);
  refr += cau * lagoon * (1.0 - fres) * vec3(0.22, 0.42, 0.38);

  float ang = atan(vWorld.z, vWorld.x);
  float ring = smoothstep(3.2, 3.7, radial) * (1.0 - smoothstep(4.9, 5.5, radial));
  float flow = sin(ang * 7.0 - uTime * 0.9);
  float streak = smoothstep(0.88, 1.0, flow) * ring * lagoon;

  vec3 col = mix(refr, refl, fres * mix(1.0, 0.45, 1.0 - lagoon));
  col += streak * vec3(0.7, 0.95, 0.92) * 0.1;
  col = mix(col, vec3(0.9, 0.96, 0.95), clamp(foam, 0.0, 1.0) * 0.8 * lagoon);

  float bd = length(vWorld.xz - uBall.xz);
  float ballFoam = smoothstep(0.42, 0.1, bd) * uBallWet;
  col = mix(col, vec3(0.95, 0.98, 0.97), ballFoam * 0.45);

  vec3 halfV = normalize(uSunDir + viewDir);
  float spec = pow(max(dot(n, halfV), 0.0), 600.0);
  col += vec3(1.0, 0.97, 0.9) * spec * 0.55;

  gl_FragColor = vec4(col, 1.0);
}
`;

export function createWater(renderer) {
  const geo = new THREE.CircleGeometry(90, 160);
  geo.rotateX(-Math.PI / 2);
  const uniforms = {
    uTime: { value: 0 },
    uTextureMatrix: { value: new THREE.Matrix4() },
    uReflection: { value: null },
    uRefraction: { value: null },
    uDepth: { value: null },
    uSunDir: { value: new THREE.Vector3(0.5, 0.8, 0.3).normalize() },
    uResolution: { value: new THREE.Vector2(1, 1) },
    uNear: { value: 0.2 },
    uFar: { value: 180 },
    uRefractionOn: { value: 1 },
    uBallWet: { value: 0 },
    uBall: { value: new THREE.Vector3() },
    uShallow: { value: new THREE.Color("#3ad4c4") },
    uDeep: { value: new THREE.Color("#0b7f8c") },
  };
  const mat = new THREE.ShaderMaterial({
    uniforms,
    vertexShader: VERT,
    fragmentShader: FRAG,
    transparent: false,
  });
  mat.toneMapped = true;
  const SEA_Y = -5.6;
  const mesh = new THREE.Mesh(geo, mat);
  mesh.position.y = SEA_Y;
  mesh.name = "lagoon";
  mesh.receiveShadow = false;
  mesh.frustumCulled = false;

  const virtual = new THREE.PerspectiveCamera();
  const normal = new THREE.Vector3(0, 1, 0);
  const point = new THREE.Vector3(0, SEA_Y, 0);
  const view = new THREE.Vector3();
  const target = new THREE.Vector3();
  const look = new THREE.Vector3();
  const camPos = new THREE.Vector3();
  const rot = new THREE.Matrix4();
  const plane = new THREE.Plane();
  const clip = new THREE.Vector4();
  const q = new THREE.Vector4();
  const textureMatrix = uniforms.uTextureMatrix.value;

  let reflectRT = makeTarget(16, 16, false);
  let refractRT = makeTarget(16, 16, true);
  uniforms.uReflection.value = reflectRT.texture;
  uniforms.uRefraction.value = refractRT.texture;
  uniforms.uDepth.value = refractRT.depthTexture;

  function resize(width, height, tier) {
    const rw = Math.max(16, Math.floor(width * tier.reflectionScale));
    const rh = Math.max(16, Math.floor(height * tier.reflectionScale));
    reflectRT.dispose();
    reflectRT = makeTarget(rw, rh, false);
    uniforms.uReflection.value = reflectRT.texture;
    const qw = tier.refraction ? Math.max(16, Math.floor(width * tier.refractionScale)) : 4;
    const qh = tier.refraction ? Math.max(16, Math.floor(height * tier.refractionScale)) : 4;
    refractRT.dispose();
    refractRT = makeTarget(qw, qh, tier.refraction);
    uniforms.uRefraction.value = refractRT.texture;
    uniforms.uDepth.value = refractRT.depthTexture;
    uniforms.uRefractionOn.value = tier.refraction ? 1 : 0;
    uniforms.uResolution.value.set(width, height);
  }

  function renderBuffers(scene, camera) {
    mesh.visible = false;
    const prev = renderer.getRenderTarget();
    const oldAuto = renderer.shadowMap.autoUpdate;
    renderer.shadowMap.autoUpdate = false;

    if (uniforms.uRefractionOn.value > 0.5) {
      renderer.setRenderTarget(refractRT);
      renderer.clear();
      renderer.render(scene, camera);
    }

    renderReflection(scene, camera);

    renderer.shadowMap.autoUpdate = oldAuto;
    renderer.setRenderTarget(prev);
    mesh.visible = true;
  }

  function renderReflection(scene, camera) {
    camPos.setFromMatrixPosition(camera.matrixWorld);
    view.subVectors(point, camPos);
    if (view.dot(normal) > 0) return;
    view.reflect(normal).negate();
    view.add(point);
    rot.extractRotation(camera.matrixWorld);
    look.set(0, 0, -1).applyMatrix4(rot).add(camPos);
    target.subVectors(point, look);
    target.reflect(normal).negate();
    target.add(point);
    virtual.position.copy(view);
    virtual.up.set(0, 1, 0).applyMatrix4(rot);
    virtual.up.reflect(normal);
    virtual.lookAt(target);
    virtual.far = camera.far;
    virtual.near = camera.near;
    virtual.updateMatrixWorld();
    virtual.projectionMatrix.copy(camera.projectionMatrix);

    textureMatrix.set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1);
    textureMatrix.multiply(virtual.projectionMatrix);
    textureMatrix.multiply(virtual.matrixWorldInverse);

    plane.setFromNormalAndCoplanarPoint(normal, point);
    plane.applyMatrix4(virtual.matrixWorldInverse);
    clip.set(plane.normal.x, plane.normal.y, plane.normal.z, plane.constant);
    const pr = virtual.projectionMatrix;
    const el = pr.elements;
    q.x = (Math.sign(clip.x) + el[8]) / el[0];
    q.y = (Math.sign(clip.y) + el[9]) / el[5];
    q.z = -1;
    q.w = (1 + el[10]) / el[14];
    clip.multiplyScalar(2 / clip.dot(q));
    const bias = 0.003;
    el[2] = clip.x;
    el[6] = clip.y;
    el[10] = clip.z + 1 - bias;
    el[14] = clip.w;

    renderer.setRenderTarget(reflectRT);
    renderer.clear();
    renderer.render(scene, virtual);
  }

  return {
    mesh,
    uniforms,
    resize,
    renderBuffers,
    setBall(ball, wet) {
      uniforms.uBall.value.set(ball.x, WATER_Y, ball.z);
      uniforms.uBallWet.value = wet ? 1 : 0;
    },
    setSun(dir) {
      uniforms.uSunDir.value.copy(dir).normalize();
    },
  };
}

function makeTarget(w, h, depth) {
  const rt = new THREE.WebGLRenderTarget(w, h, {
    minFilter: THREE.LinearFilter,
    magFilter: THREE.LinearFilter,
    depthBuffer: true,
    colorSpace: THREE.SRGBColorSpace,
  });
  if (depth) {
    rt.depthTexture = new THREE.DepthTexture(w, h);
    rt.depthTexture.format = THREE.DepthFormat;
    rt.depthTexture.type = THREE.UnsignedShortType;
  }
  return rt;
}
