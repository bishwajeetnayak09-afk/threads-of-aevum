import type { ActiveInterior, RegionData } from '../types/game';
import { createRng, hashString } from './rng';

export type InteriorTileKind =
  | 'floor_wood'
  | 'floor_stone'
  | 'rug'
  | 'wall_in'
  | 'door_mat'
  | 'hearth'
  | 'bed'
  | 'counter'
  | 'table'
  | 'anvil'
  | 'altar'
  | 'bookshelf'
  | 'pillar'
  | 'crystal'
  | 'stairs_down';

export type StationAction =
  | 'exit'
  | 'clinic'
  | 'work'
  | 'rest'
  | 'eat'
  | 'market'
  | 'craft'
  | 'thread'
  | 'journal'
  | 'social'
  | 'pay_fine'
  | 'delve_combat'
  | 'next_floor'
  | 'gather_relic'
  | 'throne_room';

export interface InteriorStation {
  id: string;
  label: string;
  hint: string;
  tx: number;
  ty: number;
  action: StationAction;
}

export interface InteriorMapData {
  interior: ActiveInterior;
  width: number;
  height: number;
  tiles: InteriorTileKind[][];
  collidable: boolean[][];
  spawnTx: number;
  spawnTy: number;
  exitTx: number;
  exitTy: number;
  stations: InteriorStation[];
  ambientTint: number;
  ambientAlpha: number;
}

export function generateInteriorMap(interior: ActiveInterior, region: RegionData, seed: number): InteriorMapData {
  const isRuin = interior.kind === 'ruin';
  const width = isRuin ? 22 : 16;
  const height = isRuin ? 15 : 11;
  const rng = createRng(hashString(`${interior.buildingId}_${interior.floor}_${seed}`));
  const baseFloor: InteriorTileKind =
    interior.kind === 'inn' || interior.kind === 'market' || interior.kind === 'farm' ? 'floor_wood' : 'floor_stone';

  const tiles: InteriorTileKind[][] = [];
  const collidable: boolean[][] = [];
  for (let y = 0; y < height; y++) {
    tiles[y] = [];
    collidable[y] = [];
    for (let x = 0; x < width; x++) {
      const isBorder = y === 0 || y === 1 || y === height - 1 || x === 0 || x === width - 1;
      tiles[y][x] = isBorder ? 'wall_in' : baseFloor;
      collidable[y][x] = isBorder;
    }
  }

  // Central doorway mat on bottom wall
  const exitTx = Math.floor(width / 2);
  const exitTy = height - 1;
  tiles[exitTy][exitTx] = 'door_mat';
  collidable[exitTy][exitTx] = false;
  tiles[exitTy - 1][exitTx] = 'rug';
  collidable[exitTy - 1][exitTx] = false;

  const spawnTx = exitTx;
  const spawnTy = exitTy - 1;

  // Helper to place a prop safely
  const placeProp = (x: number, y: number, kind: InteriorTileKind, solid = true) => {
    if (y >= 0 && y < height && x >= 0 && x < width) {
      tiles[y][x] = kind;
      collidable[y][x] = solid;
    }
  };

  // Warm center carpet runner for civic/cozy buildings
  if (!isRuin) {
    for (let y = 4; y <= height - 3; y++) {
      tiles[y][exitTx - 1] = 'rug';
      tiles[y][exitTx] = 'rug';
      tiles[y][exitTx + 1] = 'rug';
    }
  }

  const stations: InteriorStation[] = [
    {
      id: 'st_exit',
      label: 'Exit Door',
      hint: `E · Exit to ${region.name}`,
      tx: exitTx,
      ty: exitTy,
      action: 'exit',
    },
  ];

  switch (interior.kind) {
    case 'clinic':
      placeProp(4, 3, 'bed', true);
      placeProp(11, 3, 'bed', true);
      placeProp(7, 3, 'table', true);
      placeProp(8, 3, 'table', true);
      placeProp(2, 2, 'bookshelf', true);
      placeProp(13, 2, 'bookshelf', true);
      placeProp(4, 6, 'hearth', true);
      stations.push(
        { id: 'st_exam', label: 'Exam Table', hint: 'E · Open Clinic & Diagnose Patients', tx: 7, ty: 4, action: 'clinic' },
        { id: 'st_rest', label: 'Recovery Cot', hint: 'E · Rest & Recover Health', tx: 4, ty: 4, action: 'rest' },
        { id: 'st_apoth', label: 'Herb Shelf', hint: 'E · Craft Remedies & Salves', tx: 11, ty: 4, action: 'craft' },
      );
      break;

    case 'home':
      placeProp(3, 2, 'hearth', true);
      placeProp(4, 2, 'hearth', true);
      placeProp(12, 3, 'bed', true);
      placeProp(13, 3, 'bed', true);
      placeProp(7, 4, 'table', true);
      placeProp(8, 4, 'table', true);
      placeProp(2, 5, 'bookshelf', true);
      placeProp(13, 6, 'bookshelf', true);
      stations.push(
        { id: 'st_home_bed', label: interior.ownerName ? `${interior.ownerName.split(' ')[0]}'s Bed` : 'Your Bed', hint: interior.ownerName ? 'E · Rest Briefly' : 'E · Sleep in Your Bed (+1 day, Full Rest)', tx: 12, ty: 4, action: 'rest' },
        { id: 'st_home_cook', label: 'Home Hearth', hint: 'E · Cook & Craft Items', tx: 4, ty: 3, action: 'craft' },
        { id: 'st_home_desk', label: 'Family Desk', hint: 'E · View Family & Residents', tx: 7, ty: 5, action: 'social' },
      );
      break;

    case 'inn':
      placeProp(3, 2, 'hearth', true);
      placeProp(4, 2, 'hearth', true);
      placeProp(7, 3, 'counter', true);
      placeProp(8, 3, 'counter', true);
      placeProp(9, 3, 'counter', true);
      placeProp(12, 3, 'bed', true);
      placeProp(13, 3, 'bed', true);
      placeProp(3, 6, 'table', true);
      placeProp(12, 6, 'table', true);
      stations.push(
        { id: 'st_bed', label: 'Inn Bed', hint: 'E · Sleep & Restore Full Energy (+1 day)', tx: 12, ty: 4, action: 'rest' },
        { id: 'st_bar', label: 'Hearth Counter', hint: 'E · Order Warm Meal (8g)', tx: 8, ty: 4, action: 'eat' },
        { id: 'st_gossip', label: 'Tavern Table', hint: 'E · Meet Patrons & Check Lineage', tx: 3, ty: 7, action: 'social' },
      );
      break;

    case 'forge':
      placeProp(7, 2, 'hearth', true);
      placeProp(8, 2, 'hearth', true);
      placeProp(7, 4, 'anvil', true);
      placeProp(4, 3, 'counter', true);
      placeProp(11, 3, 'counter', true);
      placeProp(3, 6, 'table', true);
      stations.push(
        { id: 'st_anvil', label: 'Master Anvil', hint: 'E · Craft Weapons & Gear', tx: 7, ty: 5, action: 'craft' },
        { id: 'st_work', label: 'Forge Bench', hint: 'E · Work a Career Shift', tx: 11, ty: 4, action: 'work' },
        { id: 'st_shop', label: 'Tool Rack', hint: 'E · Buy & Sell Equipment', tx: 4, ty: 4, action: 'market' },
      );
      break;

    case 'market':
    case 'dock':
    case 'farm':
      placeProp(4, 3, 'counter', true);
      placeProp(5, 3, 'counter', true);
      placeProp(10, 3, 'counter', true);
      placeProp(11, 3, 'counter', true);
      placeProp(7, 2, 'bookshelf', true);
      placeProp(3, 6, 'table', true);
      placeProp(12, 6, 'table', true);
      stations.push(
        { id: 'st_trade', label: 'Trade Counter', hint: 'E · Browse Market & Supplies', tx: 5, ty: 4, action: 'market' },
        { id: 'st_craft', label: 'Work Table', hint: 'E · Cook & Craft Goods', tx: 10, ty: 4, action: 'craft' },
        { id: 'st_shift', label: 'Ledger Desk', hint: 'E · Work Career Shift', tx: 7, ty: 3, action: 'work' },
      );
      break;

    case 'shrine':
      placeProp(7, 3, 'altar', true);
      placeProp(8, 3, 'altar', true);
      placeProp(4, 3, 'crystal', true);
      placeProp(11, 3, 'crystal', true);
      placeProp(3, 6, 'pillar', true);
      placeProp(12, 6, 'pillar', true);
      stations.push(
        { id: 'st_altar', label: 'Thread Altar', hint: 'E · Weave & Upgrade Your Thread', tx: 7, ty: 4, action: 'thread' },
        { id: 'st_chron', label: 'Sky Chronicle', hint: 'E · Open Story Journal & Acts', tx: 11, ty: 4, action: 'journal' },
        { id: 'st_calm', label: 'Sanctuary Stone', hint: 'E · Quiet Rest & Clear Stress', tx: 4, ty: 4, action: 'rest' },
      );
      break;

    case 'court':
    case 'guild':
      placeProp(7, 2, 'altar', true);
      placeProp(8, 2, 'altar', true);
      placeProp(3, 2, 'bookshelf', true);
      placeProp(4, 2, 'bookshelf', true);
      placeProp(11, 2, 'bookshelf', true);
      placeProp(12, 2, 'bookshelf', true);
      placeProp(4, 5, 'table', true);
      placeProp(11, 5, 'table', true);
      stations.push(
        { id: 'st_bench', label: 'Magistrate Bench', hint: 'E · Pay Fines / Resolve Standing', tx: 7, ty: 3, action: 'pay_fine' },
        { id: 'st_throne', label: 'Throne Room', hint: 'E · Royal Throne Room Audience', tx: 8, ty: 3, action: 'throne_room' },
        { id: 'st_records', label: 'Archive Shelf', hint: 'E · Review Chronicle & Quests', tx: 4, ty: 3, action: 'journal' },
        { id: 'st_roster', label: 'Citizen Ledger', hint: 'E · View Residents & Family Tree', tx: 11, ty: 6, action: 'social' },
      );
      break;

    case 'ruin': {
      // Multi-floor dungeon chamber with pillars, echo crystals, relic cache, guardian encounter, and stairs down
      for (const [px, py] of [
        [5, 4], [16, 4], [5, 10], [16, 10], [10, 7], [11, 7],
      ]) {
        placeProp(px, py, 'pillar', true);
      }
      const crystalSpots = [
        [3, 3], [18, 3], [3, 11], [18, 11],
      ];
      for (const [cx, cy] of crystalSpots) {
        if (rng() > 0.2) placeProp(cx, cy, 'crystal', true);
      }
      const stairsX = Math.floor(width / 2);
      const stairsY = 3;
      tiles[stairsY][stairsX] = 'stairs_down';
      collidable[stairsY][stairsX] = false;
      placeProp(15, 3, 'altar', true);
      placeProp(6, 3, 'crystal', true);

      stations.push(
        {
          id: 'st_guardian',
          label: 'Echo Rift',
          hint: `E · Engage Floor ${interior.floor} Guardian`,
          tx: 6,
          ty: 4,
          action: 'delve_combat',
        },
        {
          id: 'st_relic',
          label: 'Ancient Cache',
          hint: 'E · Search Relic Cache',
          tx: 15,
          ty: 4,
          action: 'gather_relic',
        },
      );
      if (interior.floor < 5) {
        stations.push({
          id: 'st_stairs',
          label: 'Descending Stairs',
          hint: `E · Descend to Floor ${interior.floor + 1}`,
          tx: stairsX,
          ty: stairsY,
          action: 'next_floor',
        });
      }
      break;
    }
  }

  return {
    interior,
    width,
    height,
    tiles,
    collidable,
    spawnTx,
    spawnTy,
    exitTx,
    exitTy,
    stations,
    ambientTint: isRuin ? 0x1a1333 : interior.kind === 'forge' ? 0x4f2314 : interior.kind === 'shrine' ? 0x201a3b : 0x2e1f12,
    ambientAlpha: isRuin ? 0.26 : interior.kind === 'forge' ? 0.14 : 0.08,
  };
}
