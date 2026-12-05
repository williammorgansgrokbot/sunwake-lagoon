# Credits

Sunwake Lagoon is original pirate mini-golf. The course, characters, and earlier prop meshes in `assets/models` were modeled for this game. They are not MiniMax assets and they do not use real resort or park brands.

The hole 4 set in `assets/models/pirate/` (galleon, cliff blocks, rock wall, waterfall, cannon, barrel, chest, palm, rope post, skull rock, signpost, dock, and flower bush) was generated for this project with Bill's ComfyUI pipeline (TRELLIS.2), then remeshed and compressed with meshopt and 1024 WebP textures. Those models are original to Sunwake Lagoon.

Photographs used as PBR textures are CC0 from [Poly Haven](https://polyhaven.com):

| Texture | Use |
| --- | --- |
| [coast_sand_01](https://polyhaven.com/a/coast_sand_01) | Beach sand color and normal |
| [grass_ground](https://polyhaven.com/a/grass_ground) | Putting-surface color and normal |
| [rock_boulder_dry](https://polyhaven.com/a/rock_boulder_dry) | Reef rock color and normal |
| [palm_tree_bark](https://polyhaven.com/a/palm_tree_bark) | Palm trunks |
| [wood_floor_deck](https://polyhaven.com/a/wood_floor_deck) | Dock planks, hut floor, rails |
| [thatch_roof_angled](https://polyhaven.com/a/thatch_roof_angled) | Tiki roof |

The frond and grass-tuft images in `assets/textures` were drawn for this project.

[Three.js](https://threejs.org/) r160 (MIT) is vendored in `vendor/three`, including `GLTFLoader` and the meshopt decoder. Mesh compression uses [meshoptimizer](https://github.com/zeux/meshoptimizer) (MIT) via `EXT_meshopt_compression`.
