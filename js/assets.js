import * as THREE from "three";
import { GLTFLoader } from "../vendor/three/addons/loaders/GLTFLoader.js";
import { MeshoptDecoder } from "../vendor/three/addons/libs/meshopt_decoder.module.js";
import { createGeneratedTextures } from "./textures.js";

const texLoader = new THREE.TextureLoader();

function triplanar(mat, scale) {
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uTri = { value: scale };
    shader.vertexShader = shader.vertexShader
      .replace("#include <common>", "#include <common>\nvarying vec3 vTriWorld;")
      .replace("#include <begin_vertex>", "#include <begin_vertex>\n vTriWorld = (modelMatrix * vec4(transformed, 1.0)).xyz;");
    shader.fragmentShader = shader.fragmentShader
      .replace("#include <common>", "#include <common>\nvarying vec3 vTriWorld;\nuniform float uTri;")
      .replace(
        "#include <map_fragment>",
        `#ifdef USE_MAP
          vec3 swN = normalize(cross(dFdx(vTriWorld), dFdy(vTriWorld)));
          vec3 swBlend = pow(abs(swN), vec3(3.0));
          swBlend /= max(swBlend.x + swBlend.y + swBlend.z, 1e-4);
          vec4 swTx = texture2D(map, vTriWorld.zy * uTri);
          vec4 swTy = texture2D(map, vTriWorld.xz * uTri);
          vec4 swTz = texture2D(map, vTriWorld.xy * uTri);
          vec4 sampledDiffuseColor = swTx * swBlend.x + swTy * swBlend.y + swTz * swBlend.z;
          diffuseColor *= sampledDiffuseColor;
        #endif`
      );
  };
  mat.customProgramCacheKey = () => `tri-${scale}`;
}

function configure(tex, color) {
  tex.colorSpace = color ? THREE.SRGBColorSpace : THREE.LinearSRGBColorSpace;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = 4;
  return tex;
}

function loadTex(url, color) {
  return texLoader.loadAsync(url).then((tex) => configure(tex, color));
}

export async function loadTextures() {
  const gen = createGeneratedTextures();
  const [
    sand,
    sandNormal,
    turf,
    turfNormal,
    rock,
    rockNormal,
    bark,
    barkNormal,
    wood,
    woodNormal,
    thatch,
    thatchNormal,
    leaf,
    grass,
  ] = await Promise.all([
    loadTex("./assets/textures/cc0/coast_sand_01_diff.jpg", true),
    loadTex("./assets/textures/cc0/coast_sand_01_nor.jpg", false),
    loadTex("./assets/textures/cc0/grass_ground_diff.jpg", true),
    loadTex("./assets/textures/cc0/grass_ground_nor.jpg", false),
    loadTex("./assets/textures/cc0/rock_boulder_dry_diff.jpg", true),
    loadTex("./assets/textures/cc0/rock_boulder_dry_nor.jpg", false),
    loadTex("./assets/textures/cc0/palm_tree_bark_diff.jpg", true),
    loadTex("./assets/textures/cc0/palm_tree_bark_nor.jpg", false),
    loadTex("./assets/textures/cc0/wood_floor_deck_diff.jpg", true),
    loadTex("./assets/textures/cc0/wood_floor_deck_nor.jpg", false),
    loadTex("./assets/textures/cc0/thatch_roof_angled_diff.jpg", true),
    loadTex("./assets/textures/cc0/thatch_roof_angled_nor.jpg", false),
    loadTex("./assets/textures/frond.png", true),
    loadTex("./assets/textures/grass.png", true),
  ]);
  leaf.wrapS = leaf.wrapT = THREE.ClampToEdgeWrapping;
  grass.wrapS = grass.wrapT = THREE.ClampToEdgeWrapping;
  return {
    ...gen,
    sand,
    sandNormal,
    turf,
    turfNormal,
    rock,
    rockNormal,
    bark,
    barkNormal,
    wood,
    woodNormal,
    thatch,
    thatchNormal,
    leaf,
    grass,
  };
}

async function loadGLB(url) {
  await MeshoptDecoder.ready;
  const loader = new GLTFLoader();
  loader.setMeshoptDecoder(MeshoptDecoder);
  const gltf = await loader.loadAsync(url);
  return gltf.scene;
}

export async function loadModels() {
  const [park, avatar, pirate] = await Promise.all([
    loadGLB("./assets/models/park.glb"),
    loadGLB("./assets/models/avatar.glb"),
    loadGLB("./assets/models/pirate.glb"),
  ]);
  return { park, avatar, pirate };
}

const KIT_NAMES = [
  "galleon",
  "cliff_a",
  "cliff_b",
  "rockwall",
  "waterfall",
  "cannon",
  "barrel",
  "chest",
  "palm",
  "ropepost",
  "skullrock",
  "signpost",
  "dock",
  "flowerbush",
];

export async function loadKit() {
  const kit = {};
  await Promise.all(
    KIT_NAMES.map(async (name) => {
      const scene = await loadGLB(`./assets/models/pirate/${name}.glb`);
      scene.name = name;
      scene.traverse((obj) => {
        if (!obj.isMesh) return;
        obj.castShadow = true;
        obj.receiveShadow = true;
        const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
        for (const mat of mats) {
          if (!mat) continue;
          if (name === "galleon" || name === "palm" || name === "flowerbush") mat.side = THREE.DoubleSide;
          if (name === "cliff_b") {
            obj.material = mat.clone();
            obj.material.color.set(0xffc49a);
          }
        }
      });
      scene.updateMatrixWorld(true);
      kit[name] = { scene, box: new THREE.Box3().setFromObject(scene) };
    })
  );
  return kit;
}

export function bindPark(park, textures) {
  const fiber = new THREE.MeshPhysicalMaterial({
    name: "Fiberglass",
    color: 0xf4fffb,
    roughness: 0.16,
    metalness: 0.02,
    clearcoat: 0.85,
    clearcoatRoughness: 0.12,
    vertexColors: true,
    envMapIntensity: 0.45,
    side: THREE.DoubleSide,
  });
  const seen = new Set();
  park.traverse((obj) => {
    if (!obj.isMesh || !obj.material || seen.has(obj.material)) return;
    const mat = obj.material;
    seen.add(mat);
    const name = mat.name;
    const apply = (map, normal, rough) => {
      if (map) mat.map = map;
      if (normal) {
        mat.normalMap = normal;
        mat.normalScale = new THREE.Vector2(0.85, 0.85);
      }
      if (rough != null) mat.roughness = rough;
      mat.needsUpdate = true;
    };
    if (name === "Rock") {
      apply(textures.rock, textures.rockNormal, 0.84);
      mat.color.set(0xffe7c8);
      triplanar(mat, 0.55);
    } else if (name === "Bark") apply(textures.bark, textures.barkNormal, 0.86);
    else if (name === "Wood") {
      apply(textures.wood, textures.woodNormal, 0.62);
      triplanar(mat, 0.7);
    }
    else if (name === "Thatch") apply(textures.thatch, textures.thatchNormal, 0.9);
    else if (name === "Leaf") {
      apply(textures.leaf, null, 0.62);
      mat.alphaTest = 0.42;
      mat.side = THREE.DoubleSide;
    } else if (name === "Grass") {
      apply(textures.grass, null, 0.75);
      mat.alphaTest = 0.4;
      mat.side = THREE.DoubleSide;
      mat.color.set(0x9dce78);
    } else if (name === "Coral") {
      mat.normalMap = textures.rockNormal;
      mat.normalScale = new THREE.Vector2(0.2, 0.2);
      mat.roughness = 0.5;
      mat.needsUpdate = true;
    } else if (name === "Iron") {
      mat.color.set(0x2a3036);
      mat.metalness = 0.62;
      mat.roughness = 0.34;
    } else if (name === "Gold") {
      mat.color.set(0xffc94a);
      mat.metalness = 0.78;
      mat.roughness = 0.26;
    } else if (name === "Sail") {
      mat.color.set(0xfff6ea);
      mat.side = THREE.DoubleSide;
      mat.roughness = 0.72;
    } else if (name === "Flag") {
      mat.map = textures.flagPirate;
      mat.color.set(0xffffff);
      mat.side = THREE.DoubleSide;
    } else if (name === "RockWall") {
      apply(textures.rock, textures.rockNormal, 0.78);
      mat.color.set(0xfff0d4);
      triplanar(mat, 0.62);
    } else if (name === "Foliage") {
      mat.color.set(0x1f9a3a);
      mat.roughness = 0.62;
      mat.side = THREE.DoubleSide;
    } else if (name === "Fan") {
      mat.vertexColors = true;
      mat.side = THREE.DoubleSide;
      mat.roughness = 0.48;
      mat.color.set(0xffffff);
    } else if (name === "Slide") {
      const slide = fiber.clone();
      slide.name = "Slide";
      slide.color.set(0x15d0c4);
      slide.vertexColors = false;
      obj.material = slide;
    } else if (name === "Fiberglass") obj.material = fiber;
  });
  park.traverse((obj) => {
    if (!obj.isMesh || !obj.material) return;
    if (obj.material.name === "Fiberglass" && obj.material !== fiber) obj.material = fiber;
    if (obj.material.name === "Slide" && !obj.material.isMeshPhysicalMaterial) {
      const slide = fiber.clone();
      slide.name = "Slide";
      slide.color.set(0x15d0c4);
      slide.vertexColors = false;
      obj.material = slide;
    }
    if (obj.material && obj.material.name === "Fan" && obj.parent) obj.parent.visible = false;
    if (obj.isMesh) {
      obj.castShadow = true;
      obj.receiveShadow = true;
    }
  });
}
