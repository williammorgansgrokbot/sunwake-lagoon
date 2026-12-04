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
          float swWet = smoothstep(0.12, -0.08, vCausticWorld.y - uWaterY);
          roughnessFactor = mix(roughnessFactor, min(roughnessFactor, 0.28), swWet);`
        )
        .replace(
          "#include <color_fragment>",
          `#include <color_fragment>
          float swBelow = smoothstep(0.04, -0.16, vCausticWorld.y - uWaterY);
          float swShade = smoothstep(0.16, -0.06, vCausticWorld.y - uWaterY);
          diffuseColor.rgb *= mix(vec3(1.0), vec3(0.55, 0.62, 0.66), swShade * 0.85);
          float c = swCaustic(vCausticWorld.xz, uTime);
          c += 0.7 * swCaustic(vCausticWorld.xz * 1.7 + vec2(3.1, 1.4), uTime * 1.15);
          diffuseColor.rgb += c * uCaustic * swBelow * vec3(0.55, 0.95, 0.9);`
        );
    };
    return mat;
  }

  const sand = wet({
    color: 0xf4e0c2,
    roughness: 0.92,
    vertexColors: true,
    map: textures.sand,
    normalMap: textures.sandNormal,
    normalScale: new THREE.Vector2(0.45, 0.45),
  });
  if (sand.map) sand.map.repeat.set(10, 10);
  if (sand.normalMap) sand.normalMap.repeat.set(10, 10);

  const turf = new THREE.MeshStandardMaterial({
    color: 0x2f9a46,
    roughness: 0.86,
    map: textures.turf,
  });
  turf.map.repeat.set(4, 4);
  turf.map.wrapS = turf.map.wrapT = THREE.RepeatWrapping;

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
    color: 0xfff7f2,
    roughness: 0.28,
    metalness: 0.0,
    clearcoat: 0.55,
    clearcoatRoughness: 0.22,
    vertexColors: true,
    envMapIntensity: 0.35,
  });

  return {
    uTime,
    uCaustic,
    uWaterY,
    sand,
    turf,
    grass: new THREE.MeshStandardMaterial({
      map: textures.grass,
      alphaTest: 0.4,
      side: THREE.DoubleSide,
      roughness: 0.8,
      color: 0x8dce74,
    }),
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
