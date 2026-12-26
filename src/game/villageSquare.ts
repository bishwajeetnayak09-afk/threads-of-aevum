import type { RegionData } from '../types/game';
import type { NpcLpcKey } from './lpcSprites';
import { createRng, hashString } from './rng';
import { TILE_SIZE } from './worldGen';

export const VILLAGE_W = 40;
export const VILLAGE_H = 30;
export const VILLAGE_PX_W = VILLAGE_W * TILE_SIZE;
export const VILLAGE_PX_H = VILLAGE_H * TILE_SIZE;

export interface VillageBuildingDef {
  id: string;
  name: string;
  kind: string;
  texKey: string;
  /** Center X in pixels */
  px: number;
  /** Bottom foot Y in pixels (also used for Y-depth sorting) */
  py: number;
  /** Doorway tile coordinate for proximity E interaction & interior return */
  tx: number;
  ty: number;
  /** Solid collision rect in pixels [left, top, right, bottom] */
  solidRect: [number, number, number, number];
  /** Optional sign icon texture placed near door */
  signKey?: string;
}

export interface VillagePropDef {
  texKey: string;
  /** Center X in pixels */
  px: number;
  /** Bottom foot Y in pixels */
  py: number;
  solid?: boolean;
  scale?: number;
  /** Optional depth override (e.g. shadows & flat flowers under feet) */
  flat?: boolean;
  isLamp?: boolean;
  isFire?: boolean;
}

export interface NpcWaypoint {
  px: number;
  py: number;
  pauseSec: number;
  faceDir: 'up' | 'down' | 'left' | 'right';
}

export interface VillageSchedule {
  lpcKey: NpcLpcKey;
  speed: number;
  stoop?: boolean;
  isChild?: boolean;
  waypoints: NpcWaypoint[];
}

export interface VillageSquareLayout {
  width: number;
  height: number;
  spawnTx: number;
  spawnTy: number;
  buildings: VillageBuildingDef[];
  props: VillagePropDef[];
  collidable: boolean[][];
  schedules: Record<NpcLpcKey, VillageSchedule>;
  lampPositions: Array<{ px: number; py: number; color: number; radius: number }>;
}

export interface BiomeStyle {
  groundTint: string;
  groundTintAlpha: number;
  pathTint: string;
  pathTintAlpha: number;
  waterTint: string;
  waterTintAlpha: number;
  buildingTint: number;
  treeTint: number;
  bgColor: string;
  treePool: string[];
  bushPool: string[];
  flowerDensity: number;
}

export const BIOME_STYLES: Record<string, BiomeStyle> = {
  heartland: {
    groundTint: '#000000',
    groundTintAlpha: 0,
    pathTint: '#000000',
    pathTintAlpha: 0,
    waterTint: '#000000',
    waterTintAlpha: 0,
    buildingTint: 0xffffff,
    treeTint: 0xffffff,
    bgColor: '#3e6a23',
    treePool: ['tree_oak', 'tree_oak_wide', 'tree_oak_tall', 'tree_blossom', 'tree_blossom_short', 'tree_dark', 'tree_pine', 'tree_pine_tall'],
    bushPool: ['bush_green', 'bush_pink', 'bush_round', 'cypress'],
    flowerDensity: 62,
  },
  varos: {
    groundTint: '#596a7a',
    groundTintAlpha: 0.34,
    pathTint: '#9c9b94',
    pathTintAlpha: 0.36,
    waterTint: '#1f4466',
    waterTintAlpha: 0.34,
    buildingTint: 0xdfe6f2,
    treeTint: 0xd0e0d4,
    bgColor: '#415058',
    treePool: ['tree_oak', 'tree_dark', 'tree_blossom_short', 'tree_pine', 'cypress'],
    bushPool: ['cypress', 'bush_round', 'bush_green'],
    flowerDensity: 34,
  },
  sylwood: {
    groundTint: '#174528',
    groundTintAlpha: 0.42,
    pathTint: '#594b34',
    pathTintAlpha: 0.3,
    waterTint: '#1e6e60',
    waterTintAlpha: 0.36,
    buildingTint: 0xcbe8d0,
    treeTint: 0xbef5cc,
    bgColor: '#1f442a',
    treePool: ['tree_dark', 'tree_oak_tall', 'tree_oak_wide', 'tree_blossom', 'tree_blossom_short'],
    bushPool: ['bush_green', 'bush_pink', 'bush_round'],
    flowerDensity: 72,
  },
  karn_peaks: {
    groundTint: '#4f4d4b',
    groundTintAlpha: 0.56,
    pathTint: '#6e655d',
    pathTintAlpha: 0.42,
    waterTint: '#2b4d66',
    waterTintAlpha: 0.38,
    buildingTint: 0xd8cfc8,
    treeTint: 0xaab5a8,
    bgColor: '#3f3d3b',
    treePool: ['tree_pine', 'tree_pine_tall', 'tree_dark'],
    bushPool: ['bush_round', 'cypress'],
    flowerDensity: 14,
  },
  ashen_wastes: {
    groundTint: '#c98842',
    groundTintAlpha: 0.62,
    pathTint: '#d6a465',
    pathTintAlpha: 0.46,
    waterTint: '#26696e',
    waterTintAlpha: 0.36,
    buildingTint: 0xffe0be,
    treeTint: 0xc9b573,
    bgColor: '#9c6734',
    treePool: ['cypress', 'tree_dark', 'tree_oak'],
    bushPool: ['bush_round', 'cypress'],
    flowerDensity: 12,
  },
  pearl_coast: {
    groundTint: '#3e9484',
    groundTintAlpha: 0.32,
    pathTint: '#d9c59c',
    pathTintAlpha: 0.46,
    waterTint: '#117a9e',
    waterTintAlpha: 0.32,
    buildingTint: 0xe8f7f7,
    treeTint: 0xc8f0de,
    bgColor: '#346e66',
    treePool: ['tree_blossom_short', 'tree_oak_wide', 'tree_oak', 'cypress'],
    bushPool: ['bush_pink', 'bush_green', 'bush_round'],
    flowerDensity: 44,
  },
  frostmarch: {
    groundTint: '#dceaf5',
    groundTintAlpha: 0.8,
    pathTint: '#8e9eb0',
    pathTintAlpha: 0.56,
    waterTint: '#266185',
    waterTintAlpha: 0.48,
    buildingTint: 0xe6f2ff,
    treeTint: 0xc2e2f2,
    bgColor: '#b9cfe0',
    treePool: ['tree_pine', 'tree_pine_tall'],
    bushPool: ['cypress', 'bush_round'],
    flowerDensity: 6,
  },
  hollow_deep: {
    groundTint: '#2c2540',
    groundTintAlpha: 0.68,
    pathTint: '#4f4663',
    pathTintAlpha: 0.54,
    waterTint: '#342b61',
    waterTintAlpha: 0.48,
    buildingTint: 0xbeb0d9,
    treeTint: 0x9b8db8,
    bgColor: '#252033',
    treePool: ['tree_pine_tall', 'tree_dark', 'cypress'],
    bushPool: ['cypress', 'bush_round'],
    flowerDensity: 18,
  },
};

export function getBiomeStyle(regionId: string): BiomeStyle {
  return BIOME_STYLES[regionId] ?? BIOME_STYLES.heartland;
}

function buildingTexForKind(kind: string, fallback: string): string {
  switch (kind) {
    case 'clinic':
      return 'bldg_clinic';
    case 'market':
    case 'dock':
      return 'bldg_market';
    case 'forge':
      return 'bldg_smithy';
    case 'inn':
      return 'bldg_inn';
    case 'court':
    case 'guild':
    case 'shrine':
    case 'ruin':
      return 'bldg_hall';
    case 'farm':
      return 'bldg_granary';
    default:
      return fallback;
  }
}

/**
 * Generates a handcrafted town square for ANY of the 8 regions using real LPC
 * buildings, terrain, trees, flowers, fences, fountain, lamps, and props.
 */
export function buildVillageSquareLayout(region: RegionData, seed: number): VillageSquareLayout {
  const rng = createRng(hashString(`village_sq_${region.id}_${seed}`));
  const style = getBiomeStyle(region.id);
  const isHeartland = region.id === 'heartland';

  const collidable: boolean[][] = Array.from({ length: VILLAGE_H }, () =>
    Array.from({ length: VILLAGE_W }, () => false),
  );

  // Outer world bounds
  for (let y = 0; y < VILLAGE_H; y++) {
    for (let x = 0; x < VILLAGE_W; x++) {
      if (x <= 1 || x >= VILLAGE_W - 2 || y <= 1 || y >= VILLAGE_H - 2) {
        collidable[y][x] = true;
      }
    }
  }

  // Stream along the western edge (x = 4..6), crossed by wooden bridge at y = 14..16
  for (let y = 0; y < VILLAGE_H; y++) {
    if (y >= 14 && y <= 16) continue;
    collidable[y][4] = true;
    collidable[y][5] = true;
    collidable[y][6] = true;
  }

  const markRectSolid = (x0: number, y0: number, x1: number, y1: number) => {
    const tx0 = Math.max(0, Math.floor(x0 / TILE_SIZE));
    const ty0 = Math.max(0, Math.floor(y0 / TILE_SIZE));
    const tx1 = Math.min(VILLAGE_W - 1, Math.floor(x1 / TILE_SIZE));
    const ty1 = Math.min(VILLAGE_H - 1, Math.floor(y1 / TILE_SIZE));
    for (let ty = ty0; ty <= ty1; ty++) {
      for (let tx = tx0; tx <= tx1; tx++) {
        collidable[ty][tx] = true;
      }
    }
  };

  const lm = (i: number, fallbackId: string, fallbackName: string, fallbackKind: string) => ({
    id: region.landmarks[i]?.id ?? fallbackId,
    name: region.landmarks[i]?.name ?? fallbackName,
    kind: region.landmarks[i]?.kind ?? fallbackKind,
  });

  const slot0 = isHeartland ? { id: region.landmarks[2]?.id ?? 'lm_clinic', name: 'Hearthside Clinic', kind: 'clinic' } : lm(2, 'lm_clinic', `${region.name} Clinic`, 'clinic');
  const slot1 = isHeartland ? { id: region.landmarks[0]?.id ?? 'lm_market', name: 'Millbrook Market', kind: 'market' } : lm(0, 'lm_market', `${region.name} Market`, 'market');
  const slot2 = isHeartland ? { id: region.landmarks[3]?.id ?? 'lm_smithy', name: "Alder's Smithy", kind: 'forge' } : lm(3, 'lm_smithy', `${region.name} Forge`, 'forge');
  const slot3 = isHeartland ? { id: region.landmarks[1]?.id ?? 'lm_inn', name: 'The Golden Sheaf Inn', kind: 'inn' } : lm(1, 'lm_inn', `${region.name} Inn`, 'inn');
  const slot4 = isHeartland ? { id: region.landmarks[4]?.id ?? 'lm_hall', name: "Reeve's Hall", kind: 'court' } : lm(4, 'lm_hall', `${region.name} Hall`, 'court');
  const slot5 = isHeartland ? { id: region.landmarks[5]?.id ?? 'lm_granary', name: 'Southfield Granary', kind: 'farm' } : lm(5, 'lm_granary', `${region.name} Granary`, 'farm');

  // 6 Distinct Village Square Buildings framed cleanly around the central fountain plaza (640, 480)
  const buildings: VillageBuildingDef[] = [
    {
      ...slot0,
      texKey: buildingTexForKind(slot0.kind, 'bldg_clinic'),
      px: 384,
      py: 376,
      tx: 11,
      ty: 12,
      solidRect: [280, 224, 488, 356],
    },
    {
      ...slot1,
      texKey: buildingTexForKind(slot1.kind, 'bldg_market'),
      px: 640,
      py: 356,
      tx: 20,
      ty: 11,
      solidRect: [534, 268, 746, 344],
    },
    {
      ...slot2,
      texKey: buildingTexForKind(slot2.kind, 'bldg_smithy'),
      px: 928,
      py: 372,
      tx: 29,
      ty: 12,
      solidRect: [844, 232, 1012, 354],
      signKey: 'sign_sword',
    },
    {
      ...slot3,
      texKey: buildingTexForKind(slot3.kind, 'bldg_inn'),
      px: 416,
      py: 696,
      tx: 14,
      ty: 22,
      solidRect: [340, 560, 492, 672],
      signKey: 'sign_inn',
    },
    {
      ...slot4,
      texKey: buildingTexForKind(slot4.kind, 'bldg_hall'),
      px: 912,
      py: 704,
      tx: 28,
      ty: 22,
      solidRect: [808, 536, 1016, 684],
    },
    {
      ...slot5,
      texKey: buildingTexForKind(slot5.kind, 'bldg_granary'),
      px: 640,
      py: 742,
      tx: 20,
      ty: 23,
      solidRect: [538, 588, 742, 718],
    },
    {
      id: `home_sale_${region.id}`,
      name: `Cottage For Sale`,
      kind: 'home_sale',
      texKey: 'bldg_inn',
      px: 1118,
      py: 454,
      tx: 35,
      ty: 14,
      solidRect: [1046, 336, 1190, 434],
    },
  ];

  for (const b of buildings) {
    markRectSolid(b.solidRect[0], b.solidRect[1], b.solidRect[2], b.solidRect[3]);
    // Ensure doorway tile is always walkable
    if (collidable[b.ty]) collidable[b.ty][b.tx] = false;
    if (collidable[b.ty + 1]) collidable[b.ty + 1][b.tx] = false;
  }

  // Centerpiece Fountain (640, 488)
  const props: VillagePropDef[] = [
    { texKey: 'fountain', px: 640, py: 500, solid: true },
  ];
  markRectSolid(612, 444, 668, 494);

  // 4 Street Lamps framing the village square plaza + 2 flanking Reeve's Hall
  const lampPositions: Array<{ px: number; py: number; color: number; radius: number }> = [
    { px: 540, py: 420, color: 0xffc66e, radius: 135 },
    { px: 740, py: 420, color: 0xffc66e, radius: 135 },
    { px: 540, py: 556, color: 0xffc66e, radius: 135 },
    { px: 740, py: 556, color: 0xffc66e, radius: 135 },
    { px: 822, py: 706, color: 0xffc66e, radius: 115 },
    { px: 1002, py: 706, color: 0xffc66e, radius: 115 },
  ];
  for (const lp of lampPositions) {
    props.push({ texKey: 'lamp_lit', px: lp.px, py: lp.py, solid: false, isLamp: true });
  }

  // Building-specific authentic props!
  // 1. Clinic — fern planters flanking steps + herb crate
  props.push(
    { texKey: 'planter_fern', px: 298, py: 382 },
    { texKey: 'planter_tree', px: 472, py: 384 },
    { texKey: 'barrel_water', px: 266, py: 368, solid: true },
  );

  // 2. Market — extra barrels, crates, baskets around the twin awning stalls
  props.push(
    { texKey: 'barrel_cluster', px: 504, py: 344, solid: true },
    { texKey: 'basket_tall', px: 764, py: 348 },
    { texKey: 'crate_light', px: 786, py: 336 },
    { texKey: 'box_open', px: 514, py: 372 },
  );

  // 3. Alder's Smithy — real anvil, bubbling fire cauldron, tool rack, cooling water barrel, sword sign
  props.push(
    { texKey: 'anvil', px: 842, py: 396, solid: true },
    { texKey: 'cauldron_fire', px: 884, py: 400, solid: true, isFire: true },
    { texKey: 'tool_rack', px: 1020, py: 366 },
    { texKey: 'barrel_water', px: 814, py: 380, solid: true },
    { texKey: 'crate_wood', px: 1036, py: 394, solid: true },
    { texKey: 'sign_sword', px: 988, py: 378 },
  );
  lampPositions.push({ px: 884, py: 384, color: 0xff8c42, radius: 110 });
  markRectSolid(832, 378, 896, 404);

  // 4. The Golden Sheaf Inn — oak barrels, crates, INN pixel sign
  props.push(
    { texKey: 'barrel_cluster', px: 318, py: 676, solid: true },
    { texKey: 'barrel', px: 508, py: 676, solid: true },
    { texKey: 'crate_wood', px: 516, py: 702 },
    { texKey: 'sign_inn', px: 346, py: 688 },
  );

  // 5. Reeve's Hall — ornamental urn trees flanking the grand stone entrance
  props.push(
    { texKey: 'urn_tree', px: 856, py: 716 },
    { texKey: 'urn_tree', px: 968, py: 716 },
  );

  // 6. Southfield Granary — hay bales, sacks/crates, barrels, rustic fence along yard
  props.push(
    { texKey: 'hay_pile', px: 520, py: 726 },
    { texKey: 'crate_light', px: 760, py: 722 },
    { texKey: 'barrel', px: 786, py: 714 },
  );

  // Wooden bridge over the western stream
  props.push({ texKey: 'bridge_wood', px: 176, py: 520, flat: true });

  // Rustic wooden fences framing yards & western meadow (kept clear of Garret's stoop!)
  for (const fx of [280, 352, 424]) {
    props.push({ texKey: 'fence_h', px: fx, py: 786 });
  }
  for (const fx of [548, 620, 692]) {
    props.push({ texKey: 'fence_h', px: fx, py: 794 });
  }
  for (const fx of [828, 900, 972]) {
    props.push({ texKey: 'fence_h', px: fx, py: 786 });
  }

  // Lush framing trees (biome-adapted!) with soft ground shadows
  const treeSpotsRaw: Array<{ px: number; py: number; tex: string }> = [
    // North meadow treeline
    { px: 110, py: 180, tex: 'tree_pine' },
    { px: 224, py: 210, tex: 'tree_oak_wide' },
    { px: 320, py: 168, tex: 'tree_blossom' },
    { px: 472, py: 174, tex: 'tree_dark' },
    { px: 640, py: 152, tex: 'tree_oak_tall' },
    { px: 800, py: 170, tex: 'tree_blossom_short' },
    { px: 960, py: 162, tex: 'tree_oak' },
    { px: 1096, py: 196, tex: 'tree_pine_tall' },
    // East border woods (pushed slightly right of the buyable Cottage!)
    { px: 1218, py: 296, tex: 'tree_dark' },
    { px: 1222, py: 548, tex: 'tree_blossom' },
    { px: 1184, py: 690, tex: 'tree_oak_wide' },
    { px: 1100, py: 822, tex: 'tree_pine' },
    // West bank across stream
    { px: 90, py: 344, tex: 'tree_oak' },
    { px: 82, py: 500, tex: 'tree_blossom_short' },
    { px: 92, py: 678, tex: 'tree_dark' },
    { px: 88, py: 820, tex: 'tree_pine_tall' },
    // Village accent trees flanking the central square corners
    { px: 274, py: 462, tex: 'tree_blossom_short' },
    { px: 1020, py: 590, tex: 'tree_blossom' },
    // South treeline
    { px: 256, py: 858, tex: 'tree_oak' },
    { px: 492, py: 874, tex: 'tree_dark' },
    { px: 760, py: 872, tex: 'tree_oak_wide' },
    { px: 980, py: 862, tex: 'tree_oak' },
  ];
  for (let i = 0; i < treeSpotsRaw.length; i++) {
    const tr = treeSpotsRaw[i];
    const tex = isHeartland ? tr.tex : style.treePool[i % style.treePool.length];
    props.push({ texKey: 'tree_shadow', px: tr.px, py: tr.py - 2, flat: true });
    props.push({ texKey: tex, px: tr.px, py: tr.py, solid: true });
    markRectSolid(tr.px - 18, tr.py - 24, tr.px + 18, tr.py - 4);
  }

  // Varied bushes & cypress (biome-adapted!)
  const bushSpots: Array<[number, number, string]> = [
    [258, 396, 'bush_green'],
    [492, 232, 'bush_pink'],
    [784, 240, 'bush_pink'],
    [1044, 342, 'bush_green'],
    [262, 594, 'bush_round'],
    [1054, 592, 'cypress'],
    [774, 590, 'cypress'],
    [526, 616, 'bush_green'],
    [762, 466, 'bush_pink'],
    [516, 466, 'bush_pink'],
  ];
  for (let i = 0; i < bushSpots.length; i++) {
    const [bx, by, tex] = bushSpots[i];
    props.push({ texKey: isHeartland ? tex : style.bushPool[i % style.bushPool.length], px: bx, py: by });
  }

  // Soft wildflowers & tall grass tufts scattered organically across meadow areas (avoiding central dirt plaza)
  const flowerKeys = ['flower_red', 'flower_gold', 'flower_blue', 'flower_pink', 'flower_white'];
  for (let i = 0; i < style.flowerDensity; i++) {
    const fx = 240 + rng() * 820;
    const fy = 176 + rng() * 680;
    // Skip central plaza & road
    if (fx > 480 && fx < 800 && fy > 360 && fy < 580) continue;
    if (fy > 446 && fy < 528) continue;
    if (fx > 602 && fx < 678 && fy > 330 && fy < 610) continue;
    // Skip building footprints
    if (buildings.some((b) => fx > b.solidRect[0] - 14 && fx < b.solidRect[2] + 14 && fy > b.solidRect[1] - 10 && fy < b.solidRect[3] + 18)) continue;
    const isTuft = rng() > 0.65;
    props.push({
      texKey: isTuft ? 'grass_tuft' : flowerKeys[Math.floor(rng() * flowerKeys.length)],
      px: Math.round(fx),
      py: Math.round(fy),
      flat: true,
    });
  }

  // Living 4-direction walk/work/idle waypoint schedules for all 8 village square NPCs!
  const schedules: Record<NpcLpcKey, VillageSchedule> = {
    npc_sylvie: {
      lpcKey: 'npc_sylvie',
      speed: 44,
      waypoints: [
        { px: 382, py: 416, pauseSec: 2.8, faceDir: 'down' },
        { px: 472, py: 468, pauseSec: 1.6, faceDir: 'right' },
        { px: 572, py: 474, pauseSec: 3.2, faceDir: 'right' },
        { px: 468, py: 416, pauseSec: 2.0, faceDir: 'up' },
      ],
    },
    npc_maren: {
      lpcKey: 'npc_maren',
      speed: 38,
      waypoints: [
        { px: 908, py: 734, pauseSec: 3.0, faceDir: 'down' },
        { px: 822, py: 742, pauseSec: 2.2, faceDir: 'left' },
        { px: 760, py: 536, pauseSec: 2.8, faceDir: 'left' },
        { px: 766, py: 736, pauseSec: 2.0, faceDir: 'up' },
      ],
    },
    npc_garret: {
      lpcKey: 'npc_garret',
      speed: 28,
      stoop: true,
      waypoints: [
        { px: 562, py: 748, pauseSec: 3.8, faceDir: 'up' },
        { px: 486, py: 734, pauseSec: 3.0, faceDir: 'left' },
        { px: 556, py: 568, pauseSec: 4.0, faceDir: 'up' },
      ],
    },
    npc_alder: {
      lpcKey: 'npc_alder',
      speed: 36,
      waypoints: [
        { px: 856, py: 422, pauseSec: 3.6, faceDir: 'up' },
        { px: 928, py: 420, pauseSec: 2.6, faceDir: 'up' },
        { px: 990, py: 422, pauseSec: 3.2, faceDir: 'up' },
        { px: 896, py: 428, pauseSec: 2.2, faceDir: 'up' },
      ],
    },
    npc_tamsin: {
      lpcKey: 'npc_tamsin',
      speed: 46,
      waypoints: [
        { px: 590, py: 382, pauseSec: 3.0, faceDir: 'down' },
        { px: 688, py: 382, pauseSec: 3.2, faceDir: 'down' },
        { px: 742, py: 446, pauseSec: 1.8, faceDir: 'left' },
        { px: 642, py: 410, pauseSec: 2.4, faceDir: 'down' },
      ],
    },
    npc_vespera: {
      lpcKey: 'npc_vespera',
      speed: 38,
      waypoints: [
        { px: 710, py: 472, pauseSec: 3.5, faceDir: 'left' },
        { px: 712, py: 546, pauseSec: 2.5, faceDir: 'up' },
        { px: 566, py: 544, pauseSec: 3.0, faceDir: 'up' },
        { px: 568, py: 442, pauseSec: 2.6, faceDir: 'right' },
      ],
    },
    npc_bram: {
      lpcKey: 'npc_bram',
      speed: 42,
      waypoints: [
        { px: 812, py: 478, pauseSec: 2.6, faceDir: 'right' },
        { px: 958, py: 486, pauseSec: 3.0, faceDir: 'up' },
        { px: 904, py: 506, pauseSec: 2.0, faceDir: 'left' },
        { px: 778, py: 432, pauseSec: 2.4, faceDir: 'right' },
      ],
    },
    npc_pip: {
      lpcKey: 'npc_pip',
      speed: 58,
      isChild: true,
      waypoints: [
        { px: 682, py: 534, pauseSec: 1.5, faceDir: 'left' },
        { px: 702, py: 454, pauseSec: 1.4, faceDir: 'left' },
        { px: 576, py: 456, pauseSec: 1.6, faceDir: 'down' },
        { px: 566, py: 522, pauseSec: 1.8, faceDir: 'right' },
      ],
    },
  };

  return {
    width: VILLAGE_W,
    height: VILLAGE_H,
    spawnTx: 18,
    spawnTy: 16,
    buildings,
    props,
    collidable,
    schedules,
    lampPositions,
  };
}

/**
 * Bakes the entire natural non-checkerboard Heartland village square ground
 * (soft grass variation + smooth organic cobblestone/pebble paths + gentle stream banks + wheat patch)
 * using the real downloaded LPC grass/dirt/water images onto a single crisp canvas!
 */
export function bakeVillageGroundCanvas(
  images: {
    grass0: HTMLImageElement;
    grass1: HTMLImageElement;
    grass2: HTMLImageElement;
    grass3: HTMLImageElement;
    dirt0: HTMLImageElement;
    dirt1: HTMLImageElement;
    water: HTMLImageElement;
  },
  seed: number,
  regionId = 'heartland',
): HTMLCanvasElement {
  const style = getBiomeStyle(regionId);
  const canvas = document.createElement('canvas');
  canvas.width = VILLAGE_PX_W;
  canvas.height = VILLAGE_PX_H;
  const ctx = canvas.getContext('2d')!;
  ctx.imageSmoothingEnabled = false;

  const rng = createRng(hashString(`ground_${regionId}_${seed}`));
  const grasses = [images.grass0, images.grass1, images.grass2, images.grass3];

  // 1. Natural meadow grass — organic clumps, NO checkerboard!
  for (let y = 0; y < VILLAGE_H; y++) {
    for (let x = 0; x < VILLAGE_W; x++) {
      const n = Math.sin(x * 0.45 + seed * 0.1) * Math.cos(y * 0.42) + (rng() - 0.5) * 1.1;
      const g = n > 0.65 ? grasses[2] : n > 0.15 ? grasses[0] : n > -0.35 ? grasses[1] : grasses[3];
      ctx.drawImage(g, x * TILE_SIZE, y * TILE_SIZE, TILE_SIZE, TILE_SIZE);
    }
  }

  // Apply biome ground color grade preserving crisp LPC grass grain!
  if (style.groundTintAlpha > 0) {
    ctx.save();
    ctx.globalAlpha = style.groundTintAlpha;
    ctx.fillStyle = style.groundTint;
    ctx.fillRect(0, 0, VILLAGE_PX_W, VILLAGE_PX_H);
    ctx.restore();
  }

  // Subtle dappled sunlit patches (soft translucent, not squares!)
  for (let i = 0; i < 28; i++) {
    const rx = rng() * VILLAGE_PX_W;
    const ry = rng() * VILLAGE_PX_H;
    const rad = 52 + rng() * 90;
    const grad = ctx.createRadialGradient(rx, ry, 4, rx, ry, rad);
    if (i % 2 === 0) {
      grad.addColorStop(0, 'rgba(218, 240, 182, 0.11)');
      grad.addColorStop(1, 'rgba(218, 240, 182, 0)');
    } else {
      grad.addColorStop(0, 'rgba(22, 42, 18, 0.11)');
      grad.addColorStop(1, 'rgba(22, 42, 18, 0)');
    }
    ctx.fillStyle = grad;
    ctx.fillRect(rx - rad, ry - rad, rad * 2, rad * 2);
  }

  // 2. Smooth curved dirt plaza & connecting village lanes using a real LPC dirt pattern + soft feathered edges!
  const dirtCanvas = document.createElement('canvas');
  dirtCanvas.width = VILLAGE_PX_W;
  dirtCanvas.height = VILLAGE_PX_H;
  const dctx = dirtCanvas.getContext('2d')!;
  dctx.imageSmoothingEnabled = false;
  for (let y = 0; y < VILLAGE_H; y++) {
    for (let x = 0; x < VILLAGE_W; x++) {
      dctx.drawImage((x + y * 3) % 5 === 0 ? images.dirt1 : images.dirt0, x * TILE_SIZE, y * TILE_SIZE, TILE_SIZE, TILE_SIZE);
    }
  }
  if (style.pathTintAlpha > 0) {
    dctx.save();
    dctx.globalAlpha = style.pathTintAlpha;
    dctx.fillStyle = style.pathTint;
    dctx.fillRect(0, 0, VILLAGE_PX_W, VILLAGE_PX_H);
    dctx.restore();
  }

  const drawSmoothPathMask = (mctx: CanvasRenderingContext2D) => {
    mctx.fillStyle = '#000';
    // Central oval village square plaza around fountain
    mctx.beginPath();
    mctx.ellipse(640, 492, 168, 92, 0, 0, Math.PI * 2);
    mctx.fill();

    const roundRect = (x: number, y: number, w: number, h: number, r: number) => {
      mctx.beginPath();
      mctx.roundRect(x, y, w, h, r);
      mctx.fill();
    };

    // East-west main road through the bridge
    roundRect(0, 456, VILLAGE_PX_W, 68, 28);
    // North-south central avenue (Market -> Fountain -> Granary)
    roundRect(606, 336, 68, 444, 28);
    // Walkways to building doorways
    roundRect(334, 344, 102, 140, 26); // Clinic
    roundRect(840, 356, 178, 132, 26); // Smithy yard
    roundRect(354, 494, 132, 224, 28); // Inn courtyard
    roundRect(838, 492, 148, 240, 28); // Reeve's Hall forecourt
    roundRect(560, 718, 164, 52, 22);  // Granary stoop
  };

  // Soft outer grass-dirt edge border shadow
  const borderMask = document.createElement('canvas');
  borderMask.width = VILLAGE_PX_W;
  borderMask.height = VILLAGE_PX_H;
  const bctx = borderMask.getContext('2d')!;
  bctx.filter = 'blur(3px)';
  drawSmoothPathMask(bctx);
  ctx.save();
  ctx.globalAlpha = 0.34;
  ctx.drawImage(borderMask, 0, 0);
  ctx.restore();

  // Clip dirt pattern smoothly inside blurred edge mask
  const maskedDirt = document.createElement('canvas');
  maskedDirt.width = VILLAGE_PX_W;
  maskedDirt.height = VILLAGE_PX_H;
  const mdctx = maskedDirt.getContext('2d')!;
  mdctx.filter = 'blur(2.2px)';
  drawSmoothPathMask(mdctx);
  mdctx.filter = 'none';
  mdctx.globalCompositeOperation = 'source-in';
  mdctx.drawImage(dirtCanvas, 0, 0);
  ctx.drawImage(maskedDirt, 0, 0);

  // Subtle decorative stone cobble ring around central fountain!
  ctx.save();
  ctx.strokeStyle = 'rgba(222, 206, 176, 0.42)';
  ctx.lineWidth = 3;
  ctx.setLineDash([10, 6]);
  ctx.beginPath();
  ctx.ellipse(640, 490, 96, 54, 0, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();

  // 3. Soft cultivated garden soil patch beside Southfield Granary (x=548..732, y=792..844)
  ctx.save();
  ctx.fillStyle = '#5a3d28';
  ctx.beginPath();
  ctx.roundRect(552, 796, 180, 48, 12);
  ctx.fill();
  ctx.fillStyle = '#755033';
  for (let row = 0; row < 3; row++) {
    ctx.fillRect(560, 804 + row * 14, 164, 7);
  }
  ctx.restore();

  // 4. Natural winding western stream (centered ~174px) with organic grassy/sandy banks & sparkling LPC water
  const riverPath = (rctx: CanvasRenderingContext2D, halfWidth: number) => {
    rctx.beginPath();
    for (let y = 0; y <= VILLAGE_PX_H; y += 16) {
      const cx = 175 + Math.sin(y * 0.011) * 14 + Math.cos(y * 0.025) * 4;
      if (y === 0) rctx.moveTo(cx - halfWidth, y);
      else rctx.lineTo(cx - halfWidth, y);
    }
    for (let y = VILLAGE_PX_H; y >= 0; y -= 16) {
      const cx = 175 + Math.sin(y * 0.011) * 14 + Math.cos(y * 0.025) * 4;
      rctx.lineTo(cx + halfWidth, y);
    }
    rctx.closePath();
  };

  // Soft dark grass shadow along riverbank
  const bankShadow = document.createElement('canvas');
  bankShadow.width = VILLAGE_PX_W;
  bankShadow.height = VILLAGE_PX_H;
  const bsctx = bankShadow.getContext('2d')!;
  bsctx.filter = 'blur(4px)';
  bsctx.fillStyle = '#3b4e22';
  riverPath(bsctx, 56);
  bsctx.fill();
  ctx.save();
  ctx.globalAlpha = 0.45;
  ctx.drawImage(bankShadow, 0, 0);
  ctx.restore();

  // Warm sandy bank edge
  const bankCanvas = document.createElement('canvas');
  bankCanvas.width = VILLAGE_PX_W;
  bankCanvas.height = VILLAGE_PX_H;
  const wctx = bankCanvas.getContext('2d')!;
  wctx.filter = 'blur(1.5px)';
  wctx.fillStyle = '#735535';
  riverPath(wctx, 48);
  wctx.fill();
  wctx.fillStyle = '#977a52';
  riverPath(wctx, 44);
  wctx.fill();
  ctx.drawImage(bankCanvas, 0, 0);

  // Fill organic stream channel with sparkling LPC water pattern
  ctx.save();
  riverPath(ctx, 38);
  ctx.clip();
  for (let y = 0; y < VILLAGE_PX_H; y += 32) {
    for (let x = 112; x < 248; x += 32) {
      ctx.drawImage(images.water, 0, 160, 32, 32, x, y, 32, 32);
    }
  }
  if (style.waterTintAlpha > 0) {
    ctx.globalAlpha = style.waterTintAlpha;
    ctx.fillStyle = style.waterTint;
    ctx.fillRect(110, 0, 140, VILLAGE_PX_H);
  }
  ctx.restore();

  // Soft shoreline highlight ripples following river curve
  ctx.save();
  ctx.strokeStyle = 'rgba(214, 242, 255, 0.34)';
  ctx.lineWidth = 2;
  for (const offset of [-34, 34]) {
    ctx.beginPath();
    for (let y = 0; y <= VILLAGE_PX_H; y += 16) {
      const cx = 175 + Math.sin(y * 0.011) * 14 + Math.cos(y * 0.025) * 4;
      if (y === 0) ctx.moveTo(cx + offset, y);
      else ctx.lineTo(cx + offset, y);
    }
    ctx.stroke();
  }
  ctx.restore();

  return canvas;
}
