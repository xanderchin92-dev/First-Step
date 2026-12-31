import path from 'node:path';
import { Jimp } from 'jimp';

const OUT_DIR = path.resolve(process.cwd(), 'public/assets/antigravity');
const SCRATCH = 'C:/Users/Asus/.gemini/antigravity/brain/b606ebad-8c11-4756-b5c7-d7c0a5f2d223/scratch/village_layout_check.png';

// Exact world size = 1728 x 972 (16:9 ratio matching 2000x1125 native HD base map)
const W = 1728;
const H = 972;

// Walkable polygons matching VillageMapData.ts exactly!
const POLYGONS = [
  [
    [66, 200],
    [126, 178],
    [222, 198],
    [228, 232],
    [172, 252],
    [82, 236],
  ],
  [
    [170, 230],
    [206, 210],
    [398, 344],
    [354, 376],
  ],
  [
    [266, 398],
    [376, 342],
    [492, 344],
    [544, 386],
    [554, 458],
    [510, 496],
    [426, 466],
    [284, 450],
  ],
  [
    [612, 326],
    [736, 288],
    [856, 304],
    [868, 368],
    [838, 412],
    [758, 416],
    [658, 372],
  ],
  [
    [146, 574],
    [226, 514],
    [338, 480],
    [486, 486],
    [588, 466],
    [676, 424],
    [786, 372],
    [886, 338],
    [996, 358],
    [1048, 418],
    [1128, 468],
    [1108, 536],
    [986, 576],
    [846, 650],
    [774, 672],
    [674, 636],
    [618, 608],
    [536, 606],
    [436, 626],
    [430, 670],
    [330, 684],
    [214, 650],
  ],
  [
    [1042, 426],
    [1112, 390],
    [1152, 422],
    [1084, 458],
  ],
  [
    [1068, 356],
    [1228, 316],
    [1360, 360],
    [1332, 412],
    [1212, 420],
    [1100, 412],
  ],
  [
    [944, 548],
    [1016, 526],
    [1182, 656],
    [1098, 688],
  ],
  [
    [1056, 704],
    [1186, 654],
    [1324, 722],
    [1426, 796],
    [1416, 896],
    [1346, 950],
    [1190, 950],
    [1166, 894],
    [1184, 816],
    [1066, 756],
  ],
];

function pointInPoly(px, py, poly) {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [xi, yi] = poly[i];
    const [xj, yj] = poly[j];
    const inter = yi > py !== yj > py && px < ((xj - xi) * (py - yi)) / (yj - yi + 1e-9) + xi;
    if (inter) inside = !inside;
  }
  return inside;
}

function drawDot(img, cx, cy, r, rr, gg, bb) {
  const { width, height, data } = img.bitmap;
  for (let dy = -r; dy <= r; dy++) {
    for (let dx = -r; dx <= r; dx++) {
      if (dx * dx + dy * dy > r * r) continue;
      const x = Math.round(cx + dx);
      const y = Math.round(cy + dy);
      if (x < 0 || y < 0 || x >= width || y >= height) continue;
      const p = (y * width + x) * 4;
      data[p] = rr;
      data[p + 1] = gg;
      data[p + 2] = bb;
      data[p + 3] = 255;
    }
  }
}

async function run() {
  const map = await Jimp.read(path.join(OUT_DIR, 'village_base_map.jpg'));
  map.resize({ w: W, h: H });

  // Tint walkable pixels emerald so every cliff edge, bridge, stair & pond boundary is unmistakable!
  const d = map.bitmap.data;
  for (let y = 0; y < H; y += 2) {
    for (let x = 0; x < W; x += 2) {
      if (POLYGONS.some((poly) => pointInPoly(x, y, poly))) {
        const p = (y * W + x) * 4;
        d[p] = Math.round(d[p] * 0.72 + 40 * 0.28);
        d[p + 1] = Math.round(d[p + 1] * 0.72 + 255 * 0.28);
        d[p + 2] = Math.round(d[p + 2] * 0.72 + 120 * 0.28);
      }
    }
  }

  // Composite all new HD magenta-keyed buildings, portal, well, anvil & skill flag matching VillageMapData.ts!
  const placements = [
    { file: 'house_upgraded_townhouse.png', x: 752, y: 356, s: 0.68 },
    { file: 'house_blacksmith.png', x: 934, y: 376, s: 0.56 },
    { file: 'prop_anvil_toolrack.png', x: 992, y: 398, s: 0.36 },
    { file: 'house_stone_house.png', x: 710, y: 502, s: 0.63 },
    { file: 'house_thatched_cottage.png', x: 348, y: 572, s: 0.60 },
    { file: 'house_watchtower.png', x: 1226, y: 382, s: 0.58 },
    { file: 'prop_stone_well.png', x: 933, y: 462, s: 0.44 },
    { file: 'obj_dungeon_gate.png', x: 1316, y: 768, s: 0.62 },
    { file: 'house_storage_shed.png', x: 1314, y: 918, s: 0.52 },
    { file: 'prop_skill_flag.png', x: 1222, y: 846, s: 0.44 },
    { file: 'prop_wooden_fence.png', x: 254, y: 632, s: 0.42 },
  ];

  for (const pl of placements) {
    const img = await Jimp.read(path.join(OUT_DIR, pl.file));
    const tw = Math.round(img.bitmap.width * pl.s);
    const th = Math.round(img.bitmap.height * pl.s);
    img.resize({ w: tw, h: th });
    map.composite(img, Math.round(pl.x - tw / 2), Math.round(pl.y - th * 0.88));
  }

  // Draw bright red/yellow dots for NPCs & spawn points so we can verify every single one stands on solid ground!
  const markers = [
    { x: 810, y: 404, c: [255, 60, 60] },  // Elder Rowan
    { x: 966, y: 416, c: [255, 60, 60] },  // Garrick
    { x: 688, y: 548, c: [255, 60, 60] },  // Mirella
    { x: 382, y: 612, c: [255, 60, 60] },  // Irin
    { x: 414, y: 656, c: [255, 220, 40] }, // Old Finn (pond shoreline!)
    { x: 1262, y: 862, c: [255, 60, 60] }, // Tiffany
    { x: 912, y: 506, c: [60, 220, 255] }, // Default Spawn
    { x: 1244, y: 768, c: [60, 220, 255] }, // Return Spawn
  ];
  for (const m of markers) drawDot(map, m.x, m.y, 8, m.c[0], m.c[1], m.c[2]);

  map.resize({ w: 1280, h: 720 });
  await map.write(SCRATCH);
  console.log('[ok] layout check ->', SCRATCH);
}

run().catch(console.error);
