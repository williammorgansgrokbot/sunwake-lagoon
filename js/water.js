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
  float far = smoothstep(10.0, 26.0, length(p));
  float w = sin(p.x * 0.35 + t * 0.8) * 0.5 + sin(p.y * 0.28 - t * 0.6) * 0.35;
  return w * mix(0.012, 0.11, far);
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

vec3 waveNormal(vec2 p, float t) {
  float e = 0.12;
  float h = sin(p.x * 1.7 + t * 1.15) * 0.5 + sin(p.y * 2.05 - t * 0.95) * 0.35 + sin((p.x + p.y) * 3.1 + t * 1.4) * 0.18;
  float hx = sin((p.x + e) * 1.7 + t * 1.15) * 0.5 + sin(p.y * 2.05 - t * 0.95) * 0.35 + sin((p.x + e + p.y) * 3.1 + t * 1.4) * 0.18;
  float hz = sin(p.x * 1.7 + t * 1.15) * 0.5 + sin((p.y + e) * 2.05 - t * 0.95) * 0.35 + sin((p.x + p.y + e) * 3.1 + t * 1.4) * 0.18;
  vec3 n = normalize(vec3(h - hx, e, h - hz));
  return n;
}

void main() {
  vec3 n = waveNormal(vWorld.xz, uTime);
  vec2 screen = gl_FragCoord.xy / uResolution;
  vec2 distort = n.xz * 0.035;
  vec2 refrUv = clamp(screen + distort, 0.002, 0.998);
  vec3 viewDir = normalize(cameraPosition - vWorld);
  float ndv = clamp(dot(n, viewDir), 0.0, 1.0);
  float fres = pow(1.0 - ndv, 3.2);
  fres = clamp(fres * 0.92 + 0.04, 0.0, 1.0);

  vec4 reflH = vReflectUv + vec4(distort * 0.45, 0.0, 0.0);
  vec2 reflUv = reflH.xy / max(reflH.w, 0.0001);
  vec3 refl = texture2D(uReflection, clamp(reflUv, 0.001, 0.999)).rgb;

  vec3 refr;
  float foam = 0.0;
  if (uRefractionOn > 0.5) {
    refr = texture2D(uRefraction, refrUv).rgb;
    float dz = texture2D(uDepth, refrUv).x;
    float sceneZ = swDepth(dz);
    float diff = clamp(abs(sceneZ - vViewPos.z), 0.0, 6.0);
    refr = mix(refr, uDeep, clamp(diff * 0.38, 0.0, 0.5));
    foam = (1.0 - smoothstep(0.02, 0.42, diff));
    foam *= 0.65 + 0.35 * sin(vWorld.x * 5.5 + vWorld.z * 4.0 - uTime * 2.2);
  } else {
    float r = length(vWorld.xz);
    float shore = smoothstep(0.55, 0.0, abs(r - 3.3)) + smoothstep(0.6, 0.0, abs(r - 5.5));
    refr = mix(uShallow, uDeep, 0.35 + 0.15 * sin(vWorld.x * 0.2));
    foam = shore * (0.55 + 0.45 * sin(vWorld.x * 6.0 + uTime * 2.0));
  }

  float ang = atan(vWorld.z, vWorld.x);
  float ring = smoothstep(3.15, 3.6, length(vWorld.xz)) * (1.0 - smoothstep(5.0, 5.6, length(vWorld.xz)));
  float flow = sin(ang * 8.0 - uTime * 1.4);
  float streak = smoothstep(0.82, 1.0, flow) * ring;

  vec3 col = mix(refr, refl, fres);
  col += streak * vec3(0.65, 0.9, 0.88) * 0.16;
  col = mix(col, vec3(0.92, 0.97, 0.96), clamp(foam, 0.0, 1.0) * 0.72);

  float bd = length(vWorld.xz - uBall.xz);
  float ballFoam = smoothstep(0.55, 0.12, bd) * uBallWet;
  col = mix(col, vec3(1.0), ballFoam * 0.55);

  vec3 halfV = normalize(uSunDir + viewDir);
  float spec = pow(max(dot(n, halfV), 0.0), 240.0);
  float glitter = pow(max(dot(n, halfV), 0.0), 28.0);
  col += vec3(1.0, 0.96, 0.88) * spec * 1.35;
  col += vec3(1.0, 0.9, 0.7) * glitter * 0.08;

  gl_FragColor = vec4(col, 1.0);
}
`;

export function createWater(renderer) {
  const geo = new THREE.CircleGeometry(78, 80);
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
    uShallow: { value: new THREE.Color("#b7f6ea") },
    uDeep: { value: new THREE.Color("#147f8c") },
  };
  const mat = new THREE.ShaderMaterial({
    uniforms,
    vertexShader: VERT,
    fragmentShader: FRAG,
    transparent: false,
  });
  mat.toneMapped = true;
  const mesh = new THREE.Mesh(geo, mat);
  mesh.position.y = WATER_Y;
  mesh.name = "lagoon";
  mesh.receiveShadow = false;
  mesh.frustumCulled = false;

  const virtual = new THREE.PerspectiveCamera();
  const normal = new THREE.Vector3(0, 1, 0);
  const point = new THREE.Vector3(0, WATER_Y, 0);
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
