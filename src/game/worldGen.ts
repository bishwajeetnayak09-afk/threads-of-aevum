import type { RegionData, RegionId } from '../types/game';
import { createRng, hashString } from './rng';

export const MAP_WIDTH = 44;
export const MAP_HEIGHT = 32;
export const CHUNK_SIZE = 16;
export const TILE_SIZE = 32;

export type TileKind =
  | 'ground'
  | 'ground_alt'
  | 'path'
  | 'water'
  | 'wall'
  | 'roof'
  | 'tree'
  | 'crop'
  | 'bridge'
  | 'dock'
  | 'flower'
  | 'ruin';

export interface WorldMapData {
  regionId: RegionId;
  width: number;
  height: number;
  tiles: TileKind[][];
  collidable: boolean[][];
  chunks: Map<string, { cx: number; cy: number; tiles: TileKind[][] }>;
  buildings: Array<{ id: string; name: string; kind: string; tx: number; ty: number; w: number; h: number }>;
  spawnTx: number;
  spawnTy: number;
}

export function generateRegionMap(region: RegionData, seed: number): WorldMapData {
  const rng = createRng(hashString(`${region.id}_${seed}`));
  const tiles: TileKind[][] = [];
  const collidable: boolean[][] = [];

  for (let y = 0; y < MAP_HEIGHT; y++) {
    tiles[y] = [];
    collidable[y] = [];
    for (let x = 0; x < MAP_WIDTH; x++) {
      const noise = rng();
      let kind: TileKind = noise > 0.58 ? 'ground_alt' : 'ground';
      if (noise > 0.92) kind = 'flower';
      tiles[y][x] = kind;
      collidable[y][x] = false;
    }
  }

  // Border trees / cliffs
  for (let y = 0; y < MAP_HEIGHT; y++) {
    for (let x = 0; x < MAP_WIDTH; x++) {
      const edge = x === 0 || y === 0 || x === MAP_WIDTH - 1 || y === MAP_HEIGHT - 1;
      const nearEdge = x === 1 || y === 1 || x === MAP_WIDTH - 2 || y === MAP_HEIGHT - 2;
      if (edge || (nearEdge && rng() > 0.35)) {
        tiles[y][x] = region.id === 'hollow_deep' || region.id === 'karn_peaks' ? 'ruin' : 'tree';
        collidable[y][x] = true;
      }
    }
  }

  // Winding river or coast
  if (region.seaAccess) {
    for (let y = 2; y < MAP_HEIGHT - 2; y++) {
      for (let x = 0; x < 7; x++) {
        tiles[y][x] = 'water';
        collidable[y][x] = true;
      }
    }
    // Dock pier
    for (let x = 4; x <= 9; x++) {
      tiles[18][x] = 'dock';
      collidable[18][x] = false;
      tiles[19][x] = 'dock';
      collidable[19][x] = false;
    }
  } else {
    let riverX = 8;
    for (let y = 2; y < MAP_HEIGHT - 2; y++) {
      if (rng() > 0.65) riverX += rng() > 0.5 ? 1 : -1;
      riverX = Math.max(5, Math.min(10, riverX));
      tiles[y][riverX] = 'water';
      tiles[y][riverX + 1] = 'water';
      collidable[y][riverX] = true;
      collidable[y][riverX + 1] = true;
    }
    // Bridge across river on main east-west road
    for (let x = 4; x <= 12; x++) {
      if (tiles[16][x] === 'water') {
        tiles[16][x] = 'bridge';
        collidable[16][x] = false;
      }
      if (tiles[17][x] === 'water') {
        tiles[17][x] = 'bridge';
        collidable[17][x] = false;
      }
    }
  }

  // Main village roads
  for (let x = 8; x < MAP_WIDTH - 4; x++) {
    tiles[16][x] = 'path';
    tiles[17][x] = 'path';
    collidable[16][x] = false;
    collidable[17][x] = false;
  }
  for (let y = 7; y < MAP_HEIGHT - 4; y++) {
    tiles[y][22] = 'path';
    tiles[y][23] = 'path';
    collidable[y][22] = false;
    collidable[y][23] = false;
  }

  // Central plaza
  for (let y = 15; y <= 18; y++) {
    for (let x = 20; x <= 25; x++) {
      tiles[y][x] = 'path';
      collidable[y][x] = false;
    }
  }

  // Crop plots in agricultural regions
  if (region.id === 'heartland' || region.id === 'sylwood' || region.id === 'pearl_coast') {
    for (let y = 23; y <= 26; y++) {
      for (let x = 12; x <= 17; x++) {
        tiles[y][x] = 'crop';
        collidable[y][x] = false;
      }
    }
  }

  // Scatter trees / ruins safely away from plaza and roads
  for (let i = 0; i < 65; i++) {
    const x = 3 + Math.floor(rng() * (MAP_WIDTH - 6));
    const y = 3 + Math.floor(rng() * (MAP_HEIGHT - 6));
    if (Math.abs(y - 16.5) <= 2.5 || Math.abs(x - 22.5) <= 2.5) continue;
    if (tiles[y][x] === 'ground' || tiles[y][x] === 'ground_alt') {
      tiles[y][x] = region.id === 'karn_peaks' || region.id === 'hollow_deep' ? 'ruin' : 'tree';
      collidable[y][x] = true;
    }
  }

  // Place landmark buildings (walkable doorway tiles right in front!)
  const buildings: WorldMapData['buildings'] = [];
  for (const lm of region.landmarks) {
    const w = 3;
    const h = 2;
    const startX = Math.max(4, Math.min(MAP_WIDTH - 6, lm.tx - 1));
    const startY = Math.max(4, Math.min(MAP_HEIGHT - 6, lm.ty - 2));
    for (let dy = 0; dy < h; dy++) {
      for (let dx = 0; dx < w; dx++) {
        const bx = startX + dx;
        const by = startY + dy;
        tiles[by][bx] = dy === 0 ? 'roof' : 'wall';
        collidable[by][bx] = true;
      }
    }
    // Clear entrance courtyard around doorway
    const doorX = startX + 1;
    const doorY = startY + h;
    for (let dy = 0; dy <= 1; dy++) {
      for (let dx = -1; dx <= 1; dx++) {
        const cx = doorX + dx;
        const cy = doorY + dy;
        if (cy >= 0 && cy < MAP_HEIGHT && cx >= 0 && cx < MAP_WIDTH) {
          if (tiles[cy][cx] !== 'water') {
            tiles[cy][cx] = 'path';
            collidable[cy][cx] = false;
          }
        }
      }
    }
    buildings.push({ id: lm.id, name: lm.name, kind: lm.kind, tx: doorX, ty: doorY, w, h });
  }

  // Add enterable NPC resident homes around every region's square (supports all 8 regions!)
  const npcHomeSpots = [
    { idx: 0, label: `${region.name} Cottage`, tx: 15, ty: 13 },
    { idx: 1, label: `${region.name} Row House`, tx: 29, ty: 13 },
    { idx: 2, label: `${region.name} Hearthstead`, tx: 29, ty: 22 },
  ];
  for (const hs of npcHomeSpots) {
    const startX = Math.max(4, Math.min(MAP_WIDTH - 6, hs.tx - 1));
    const startY = Math.max(4, Math.min(MAP_HEIGHT - 6, hs.ty - 2));
    const doorX = startX + 1;
    const doorY = startY + 2;
    for (let dy = 0; dy < 2; dy++) {
      for (let dx = 0; dx < 3; dx++) {
        tiles[startY + dy][startX + dx] = dy === 0 ? 'roof' : 'wall';
        collidable[startY + dy][startX + dx] = true;
      }
    }
    for (let dy = 0; dy <= 1; dy++) {
      for (let dx = -1; dx <= 1; dx++) {
        const cx = doorX + dx;
        const cy = doorY + dy;
        if (cy >= 0 && cy < MAP_HEIGHT && cx >= 0 && cx < MAP_WIDTH && tiles[cy][cx] !== 'water') {
          tiles[cy][cx] = 'path';
          collidable[cy][cx] = false;
        }
      }
    }
    buildings.push({
      id: `home_${region.id}_${hs.idx}`,
      name: hs.label,
      kind: 'home',
      tx: doorX,
      ty: doorY,
      w: 3,
      h: 2,
    });
  }

  // Ensure open spawn tile in central plaza
  const spawnTx = 22;
  const spawnTy = 17;
  for (let dy = -1; dy <= 1; dy++) {
    for (let dx = -1; dx <= 1; dx++) {
      const sy = spawnTy + dy;
      const sx = spawnTx + dx;
      tiles[sy][sx] = 'path';
      collidable[sy][sx] = false;
    }
  }

  // Partition into chunks for fast chunked lookup
  const chunks = new Map<string, { cx: number; cy: number; tiles: TileKind[][] }>();
  const cxCount = Math.ceil(MAP_WIDTH / CHUNK_SIZE);
  const cyCount = Math.ceil(MAP_HEIGHT / CHUNK_SIZE);
  for (let cy = 0; cy < cyCount; cy++) {
    for (let cx = 0; cx < cxCount; cx++) {
      const chunkTiles: TileKind[][] = [];
      for (let ly = 0; ly < CHUNK_SIZE; ly++) {
        chunkTiles[ly] = [];
        for (let lx = 0; lx < CHUNK_SIZE; lx++) {
          const wx = cx * CHUNK_SIZE + lx;
          const wy = cy * CHUNK_SIZE + ly;
          chunkTiles[ly][lx] = wx < MAP_WIDTH && wy < MAP_HEIGHT ? tiles[wy][wx] : 'ground';
        }
      }
      chunks.set(`${cx}_${cy}`, { cx, cy, tiles: chunkTiles });
    }
  }

  return { regionId: region.id, width: MAP_WIDTH, height: MAP_HEIGHT, tiles, collidable, chunks, buildings, spawnTx, spawnTy };
}
