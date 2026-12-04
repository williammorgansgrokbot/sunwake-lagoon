import * as THREE from "three";

const CAUSTIC = /* glsl */ `
float swCaustic(vec2 p, float t) {
  vec2 q = p * 0.55;
  float h = sin(q.x * 2.4 + t * 0.75) + sin(q.y * 2.1 - t * 0.55);
  h += sin((q.x + q.y) * 1.6 + t * 0.4);
  float w = sin(q.x * 4.6 + h + t * 0.8) * sin(q.y * 4.1 - h * 0.6 + t);
  return pow(max(w, 0.0), 10.0);
}
`;

export function createMaterials(textures) {
  const uTime = { value: 0 };
  const uCaustic = { value: 1 };
  const uWaterY = { value: 0 };

  function wet(params) {
    const mat = new THREE.MeshStandardMaterial({
      roughness: 0.86,
      metalness: 0.02,
      ...params,
    });
    mat.onBeforeCompile = (shader) => {
      shader.uniforms.uTime = uTime;
      shader.uniforms.uCaustic = uCaustic;
      shader.uniforms.uWaterY = uWaterY;
      shader.vertexShader = shader.vertexShader
        .replace("#include <common>", "#include <common>\nvarying vec3 vCausticWorld;")
        .replace(
          "#include <begin_vertex>",
          `#include <begin_vertex>
          vCausticWorld = (modelMatrix * vec4(transformed, 1.0)).xyz;`
        );
      shader.fragmentShader = shader.fragmentShader
        .replace("#include <common>", `#include <common>\nvarying vec3 vCausticWorld;\nuniform float uTime;\nuniform float uCaustic;\nuniform float uWaterY;\n${CAUSTIC}`)
        .replace(
          "#include <roughnessmap_fragment>",
          `#include <roughnessmap_fragment>
          float swWet = smoothstep(0.2, -0.06, vCausticWorld.y - uWaterY);
          roughnessFactor = mix(roughnessFactor, min(roughnessFactor, 0.32), swWet);`
        )
        .replace(
          "#include <color_fragment>",
          `#include <color_fragment>
          float swBelow = smoothstep(0.06, -0.14, vCausticWorld.y - uWaterY);
          float swShade = smoothstep(0.22, -0.02, vCausticWorld.y - uWaterY);
          diffuseColor.rgb *= mix(vec3(1.0), vec3(0.58, 0.68, 0.7), swShade * 0.78);
          float c = swCaustic(vCausticWorld.xz, uTime);
          c += 0.65 * swCaustic(vCausticWorld.xz * 1.8 + vec2(3.1, 1.4), uTime * 1.25);
          diffuseColor.rgb += c * uCaustic * swBelow * vec3(0.42, 0.78, 0.74);`
        );
    };
    return mat;
  }

  const sand = wet({
    color: 0xf6ead4,
    roughness: 0.94,
    vertexColors: true,
    map: textures.sand,
  });
  if (sand.map) sand.map.repeat.set(8, 8);

  const wood = wet({
    color: 0xffffff,
    roughness: 0.62,
    map: textures.wood,
  });
  wood.map.repeat.set(2, 2);

  const rock = wet({ color: 0xd8c2b0, roughness: 0.78, vertexColors: true });
  const coral = wet({ color: 0xffb0a0, roughness: 0.55, vertexColors: true });
  const thatch = new THREE.MeshStandardMaterial({
    map: textures.thatch,
    roughness: 0.9,
    color: 0xffffff,
  });
  const bark = new THREE.MeshStandardMaterial({
    map: textures.bark,
    roughness: 0.86,
    color: 0xffffff,
  });
  const leaf = new THREE.MeshStandardMaterial({
    map: textures.leaf,
    alphaTest: 0.45,
    roughness: 0.7,
    side: THREE.DoubleSide,
    color: 0xffffff,
  });
  const foam = new THREE.MeshBasicMaterial({
    map: textures.foam,
    transparent: true,
    depthWrite: false,
    color: 0xffffff,
  });
  const flag = new THREE.MeshStandardMaterial({
    map: textures.flag,
    roughness: 0.6,
    side: THREE.DoubleSide,
  });
  const sign = new THREE.MeshStandardMaterial({
    map: textures.sign,
    roughness: 0.7,
  });
  const fiberglass = new THREE.MeshPhysicalMaterial({
    color: 0xffffff,
    roughness: 0.22,
    metalness: 0.02,
    clearcoat: 0.7,
    clearcoatRoughness: 0.18,
    vertexColors: true,
    envMapIntensity: 0.8,
  });

  return {
    uTime,
    uCaustic,
    uWaterY,
    sand,
    wood,
    rock,
    coral,
    thatch,
    bark,
    leaf,
    foam,
    flag,
    sign,
    fiberglass,
    wet,
  };
}
