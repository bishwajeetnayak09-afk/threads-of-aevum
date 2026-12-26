import type { LifeStage, RaceId, RegionData } from '../types/game';
import type { TileKind } from './worldGen';

export function drawTileCanvas(kind: TileKind, region: RegionData, variant = 0): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = 32;
  c.height = 32;
  const ctx = c.getContext('2d')!;
  const p = region.palette;

  const fill = (x: number, y: number, w: number, h: number, color: string) => {
    ctx.fillStyle = color;
    ctx.fillRect(x, y, w, h);
  };

  switch (kind) {
    case 'ground':
      fill(0, 0, 32, 32, p.ground);
      fill(4, 6, 2, 2, p.groundAlt);
      fill(20, 14, 2, 2, p.groundAlt);
      fill(12, 24, 3, 2, p.groundAlt);
      if (variant % 2 === 1) {
        fill(24, 6, 2, 2, 'rgba(255,255,255,0.08)');
        fill(8, 16, 2, 2, 'rgba(255,255,255,0.06)');
      }
      break;
    case 'ground_alt':
      fill(0, 0, 32, 32, p.groundAlt);
      fill(6, 4, 3, 2, p.ground);
      fill(18, 22, 3, 2, p.ground);
      fill(25, 10, 2, 2, 'rgba(0,0,0,0.12)');
      break;
    case 'flower':
      fill(0, 0, 32, 32, p.ground);
      fill(6, 8, 4, 4, p.foliage);
      fill(7, 7, 2, 2, p.accent);
      fill(20, 18, 4, 4, p.foliage);
      fill(21, 17, 2, 2, '#fff4d6');
      fill(12, 24, 3, 3, p.foliage);
      fill(13, 23, 2, 2, p.accent);
      break;
    case 'path':
      fill(0, 0, 32, 32, p.path);
      fill(2, 4, 8, 6, 'rgba(255,255,255,0.08)');
      fill(14, 12, 10, 6, 'rgba(0,0,0,0.08)');
      fill(4, 20, 7, 6, 'rgba(0,0,0,0.06)');
      fill(22, 22, 6, 5, 'rgba(255,255,255,0.07)');
      break;
    case 'water':
      fill(0, 0, 32, 32, p.water);
      fill(4, 8, 10, 2, 'rgba(255,255,255,0.22)');
      fill(16, 20, 11, 2, 'rgba(255,255,255,0.16)');
      fill(2, 26, 8, 2, 'rgba(0,0,0,0.16)');
      break;
    case 'bridge':
    case 'dock':
      fill(0, 0, 32, 32, '#5c422c');
      for (let y = 0; y < 32; y += 6) {
        fill(0, y, 32, 4, '#7d5a3b');
        fill(0, y + 4, 32, 1, '#3b2819');
      }
      fill(0, 0, 3, 32, '#402c1c');
      fill(29, 0, 3, 32, '#402c1c');
      break;
    case 'crop':
      fill(0, 0, 32, 32, '#4f3a26');
      for (let y = 3; y < 30; y += 7) {
        fill(2, y, 28, 3, '#3c2a1b');
        fill(4, y - 1, 2, 4, '#d9b24c');
        fill(10, y - 1, 2, 4, '#c7a13e');
        fill(16, y - 1, 2, 4, '#e3be58');
        fill(22, y - 1, 2, 4, '#c7a13e');
      }
      break;
    case 'wall':
      fill(0, 0, 32, 32, p.wall);
      fill(0, 0, 32, 4, 'rgba(0,0,0,0.22)');
      fill(4, 8, 8, 10, '#2a241f');
      fill(5, 9, 6, 8, '#f0c975');
      fill(7, 9, 2, 8, '#4f3b2a');
      fill(5, 12, 6, 2, '#4f3b2a');
      fill(18, 10, 10, 22, '#4a3525');
      fill(25, 20, 2, 2, '#e0b354');
      break;
    case 'roof':
      fill(0, 0, 32, 32, p.roof);
      for (let y = 0; y < 32; y += 8) {
        fill(0, y, 32, 2, 'rgba(0,0,0,0.2)');
        fill(0, y + 2, 32, 2, 'rgba(255,255,255,0.08)');
      }
      break;
    case 'tree':
      fill(0, 0, 32, 32, p.ground);
      fill(13, 21, 6, 10, '#4f3622');
      fill(5, 5, 22, 18, p.foliage);
      fill(7, 3, 18, 16, p.foliage);
      fill(9, 5, 8, 6, 'rgba(255,255,255,0.12)');
      fill(14, 15, 10, 6, 'rgba(0,0,0,0.16)');
      break;
    case 'ruin':
      fill(0, 0, 32, 32, p.groundAlt);
      fill(4, 4, 24, 24, '#595561');
      fill(6, 6, 20, 20, '#3e3b45');
      fill(10, 8, 12, 4, '#7d7787');
      fill(8, 18, 16, 4, 'rgba(200,150,255,0.2)');
      break;
  }

  return c;
}

export function drawCharacterSprite(opts: {
  skinTone: string;
  hairColor: string;
  outfitColor: string;
  stage: LifeStage;
  race: RaceId;
  hasThreadGlow?: string;
  isPlayer?: boolean;
}): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = 32;
  c.height = 32;
  const ctx = c.getContext('2d')!;
  const fill = (x: number, y: number, w: number, h: number, color: string) => {
    ctx.fillStyle = color;
    ctx.fillRect(x, y, w, h);
  };

  // Ground shadow
  ctx.fillStyle = 'rgba(0,0,0,0.32)';
  ctx.beginPath();
  ctx.ellipse(16, 29, opts.stage === 'infant' ? 6 : 9, 3, 0, 0, Math.PI * 2);
  ctx.fill();

  const yOff = opts.stage === 'infant' ? 8 : opts.stage === 'child' ? 4 : 0;
  const hair = opts.stage === 'elder' ? '#d4d0c8' : opts.hairColor;

  // Optional player subtle golden halo ring under feet
  if (opts.isPlayer) {
    ctx.strokeStyle = 'rgba(245, 198, 92, 0.72)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(16, 29, 11, 4, 0, 0, Math.PI * 2);
    ctx.stroke();
  }

  // Boots / legs
  if (opts.stage !== 'infant') {
    fill(11, 24, 4, 5, '#2b2420');
    fill(17, 24, 4, 5, '#2b2420');
  }

  // Cloak / torso
  fill(9, 14 + yOff, 14, 11 - Math.floor(yOff / 2), opts.outfitColor);
  fill(11, 14 + yOff, 10, 2, 'rgba(255,255,255,0.18)');
  fill(9, 20 + yOff / 2, 14, 2, '#30261e'); // belt

  // Arms
  fill(7, 15 + yOff, 3, 7 - Math.floor(yOff / 2), opts.outfitColor);
  fill(22, 15 + yOff, 3, 7 - Math.floor(yOff / 2), opts.outfitColor);
  fill(7, 21 + yOff / 2, 3, 2, opts.skinTone);
  fill(22, 21 + yOff / 2, 3, 2, opts.skinTone);

  // Head
  fill(10, 4 + yOff, 12, 11, opts.skinTone);
  // Hair
  fill(9, 3 + yOff, 14, 4, hair);
  fill(9, 5 + yOff, 2, 6, hair);
  fill(21, 5 + yOff, 2, 6, hair);

  // Racial features
  if (opts.race === 'elf') {
    fill(7, 8 + yOff, 3, 2, opts.skinTone);
    fill(22, 8 + yOff, 3, 2, opts.skinTone);
  } else if (opts.race === 'beastfolk') {
    fill(10, 1 + yOff, 3, 3, hair);
    fill(19, 1 + yOff, 3, 3, hair);
  } else if (opts.race === 'dwarf' && opts.stage !== 'child' && opts.stage !== 'infant') {
    fill(11, 12 + yOff, 10, 5, hair);
  }

  // Eyes
  fill(12, 9 + yOff, 2, 2, '#1f1916');
  fill(18, 9 + yOff, 2, 2, '#1f1916');

  // Subtle Thread wisp floating beside non-Null NPCs
  if (opts.hasThreadGlow) {
    fill(25, 6 + yOff, 2, 6, opts.hasThreadGlow);
    fill(24, 5 + yOff, 4, 2, '#ffffff');
  }

  return c;
}

export function drawInteriorTileCanvas(kind: import('./interiorGen').InteriorTileKind, region: RegionData): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = 32;
  c.height = 32;
  const ctx = c.getContext('2d')!;
  const fill = (x: number, y: number, w: number, h: number, color: string) => {
    ctx.fillStyle = color;
    ctx.fillRect(x, y, w, h);
  };

  switch (kind) {
    case 'floor_wood':
      fill(0, 0, 32, 32, '#694a30');
      for (let y = 0; y < 32; y += 8) {
        fill(0, y, 32, 7, y % 16 === 0 ? '#735235' : '#63452c');
        fill(0, y + 7, 32, 1, '#47301d');
      }
      fill(12, 0, 1, 8, '#47301d');
      fill(24, 8, 1, 8, '#47301d');
      break;
    case 'floor_stone':
      fill(0, 0, 32, 32, '#4a4e57');
      fill(1, 1, 14, 14, '#565a64');
      fill(17, 1, 14, 14, '#50545e');
      fill(1, 17, 14, 14, '#50545e');
      fill(17, 17, 14, 14, '#585d68');
      break;
    case 'rug':
      fill(0, 0, 32, 32, '#7d2f33');
      fill(2, 2, 28, 28, '#963b3e');
      fill(4, 4, 24, 24, '#7d2f33');
      fill(6, 6, 20, 20, region.palette.accent);
      fill(8, 8, 16, 16, '#873539');
      break;
    case 'wall_in':
      fill(0, 0, 32, 32, '#2d262b');
      fill(0, 0, 32, 10, '#3e343a');
      fill(2, 12, 13, 8, '#382f35');
      fill(17, 12, 13, 8, '#382f35');
      fill(0, 28, 32, 4, '#1b161a');
      break;
    case 'door_mat':
      fill(0, 0, 32, 32, '#5c422c');
      fill(4, 6, 24, 20, '#d9a441');
      fill(6, 8, 20, 16, '#402c1c');
      fill(14, 12, 4, 8, '#f4cf76');
      fill(11, 17, 10, 3, '#f4cf76');
      break;
    case 'hearth':
      fill(0, 0, 32, 32, '#3d3638');
      fill(4, 4, 24, 24, '#241e20');
      fill(7, 10, 18, 14, '#c94c24');
      fill(10, 12, 12, 10, '#f29e38');
      fill(13, 15, 6, 6, '#fff0b3');
      break;
    case 'bed':
      fill(0, 0, 32, 32, '#694a30');
      fill(3, 2, 26, 28, '#4a3220');
      fill(5, 4, 22, 8, '#ede6d8');
      fill(5, 12, 22, 16, '#3b5878');
      fill(5, 12, 22, 3, '#d9a441');
      break;
    case 'counter':
      fill(0, 0, 32, 32, '#694a30');
      fill(0, 6, 32, 22, '#4d321d');
      fill(0, 4, 32, 8, '#91643d');
      fill(2, 6, 28, 2, 'rgba(255,255,255,0.18)');
      break;
    case 'table':
      fill(0, 0, 32, 32, '#63452c');
      fill(3, 4, 26, 20, '#8c623d');
      fill(5, 6, 22, 16, '#a3764c');
      fill(6, 24, 4, 6, '#402c1c');
      fill(22, 24, 4, 6, '#402c1c');
      fill(11, 10, 6, 6, '#e8e0cf');
      break;
    case 'anvil':
      fill(0, 0, 32, 32, '#4a4e57');
      fill(6, 18, 20, 10, '#30343b');
      fill(3, 10, 26, 9, '#5e6573');
      fill(6, 8, 20, 4, '#8b95a8');
      fill(13, 12, 6, 3, '#f7a84f');
      break;
    case 'altar':
      fill(0, 0, 32, 32, '#4a4e57');
      fill(3, 5, 26, 22, '#3d394a');
      fill(5, 7, 22, 12, '#625878');
      fill(12, 8, 8, 8, '#f4cf76');
      fill(14, 10, 4, 4, '#fff8db');
      break;
    case 'bookshelf':
      fill(0, 0, 32, 32, '#3b2819');
      fill(2, 2, 28, 28, '#543924');
      for (let y = 4; y < 28; y += 8) {
        fill(4, y, 4, 6, '#a3413e');
        fill(9, y, 4, 6, '#3e6e58');
        fill(14, y, 5, 6, '#3b5878');
        fill(20, y, 4, 6, '#c7963e');
        fill(25, y, 3, 6, '#7a4d82');
      }
      break;
    case 'pillar':
      fill(0, 0, 32, 32, '#4a4e57');
      fill(6, 2, 20, 28, '#6e727d');
      fill(8, 2, 6, 28, '#878b96');
      fill(4, 24, 24, 6, '#50545e');
      break;
    case 'crystal':
      fill(0, 0, 32, 32, '#3c3747');
      fill(11, 4, 10, 22, '#9b6ee6');
      fill(13, 6, 4, 18, '#d5baff');
      fill(8, 12, 6, 14, '#724eb3');
      fill(18, 14, 6, 12, '#b58cf5');
      break;
    case 'stairs_down':
      fill(0, 0, 32, 32, '#282330');
      for (let i = 0; i < 5; i++) {
        fill(2 + i * 2, 4 + i * 5, 28 - i * 4, 4, i % 2 === 0 ? '#5c5569' : '#403a4a');
      }
      fill(12, 14, 8, 6, '#d9a441');
      break;
  }

  return c;
}
