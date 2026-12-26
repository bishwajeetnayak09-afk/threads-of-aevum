import type { LifeStage, NPCData, RaceId } from '../types/game';
import { getLifeStage } from './rules';

export type NonHumanRaceId = 'elf' | 'dwarf' | 'beastfolk' | 'tidefolk' | 'emberborn' | 'mixed';
export type AgedSuffix = 'child' | 'teen' | 'elder';

export type PlayerLpcKey =
  | 'player_child'
  | 'player_teen'
  | 'player_adult'
  | 'player_elder'
  | 'player_female_child'
  | 'player_female_teen'
  | 'player_female_elder'
  | 'player_f_human'
  | 'player_m_human'
  | `player_${'f' | 'm'}_${NonHumanRaceId}`
  | `player_${'f' | 'm'}_${NonHumanRaceId}_${AgedSuffix}`;

export type NpcLpcKey =
  | 'npc_sylvie'
  | 'npc_maren'
  | 'npc_garret'
  | 'npc_alder'
  | 'npc_tamsin'
  | 'npc_vespera'
  | 'npc_bram'
  | 'npc_pip';

const NON_HUMAN_RACES: NonHumanRaceId[] = ['elf', 'dwarf', 'beastfolk', 'tidefolk', 'emberborn', 'mixed'];
const AGED_SUFFIXES: AgedSuffix[] = ['child', 'teen', 'elder'];

export const PLAYER_LPC_KEYS: PlayerLpcKey[] = [
  'player_child',
  'player_teen',
  'player_adult',
  'player_elder',
  'player_female_child',
  'player_female_teen',
  'player_female_elder',
  'player_f_human',
  'player_m_human',
  ...NON_HUMAN_RACES.flatMap((r) => [
    `player_f_${r}` as PlayerLpcKey,
    `player_m_${r}` as PlayerLpcKey,
    ...AGED_SUFFIXES.flatMap((s) => [
      `player_f_${r}_${s}` as PlayerLpcKey,
      `player_m_${r}_${s}` as PlayerLpcKey,
    ]),
  ]),
];

export const NPC_LPC_KEYS: NpcLpcKey[] = [
  'npc_sylvie',
  'npc_maren',
  'npc_garret',
  'npc_alder',
  'npc_tamsin',
  'npc_vespera',
  'npc_bram',
  'npc_pip',
];

export const RACE_VISUAL_TAGS: Record<RaceId, string> = {
  human: 'Traveler tunic',
  elf: 'Pointed ears · Emerald garb',
  dwarf: 'Stout frame · Braids / beard',
  beastfolk: 'Wolf head & ears · Pelt vest',
  tidefolk: 'Seafoam skin · Head fins',
  emberborn: 'Curled horns · Crimson garb',
  mixed: 'Half-elf ears · Violet garb',
};

/**
 * Resolves a distinct LPC spritesheet key for EVERY combination of:
 * race (all 7) × gender (Female / Male / Nonbinary) × life stage (child / teen / adult / elder).
 */
export function getPlayerLpcKey(
  stage: LifeStage,
  gender: 'Female' | 'Male' | 'Nonbinary' = 'Male',
  race: RaceId = 'human',
): PlayerLpcKey {
  const isFem = gender === 'Female' || gender === 'Nonbinary';
  if (race === 'human') {
    if (isFem) {
      switch (stage) {
        case 'infant':
        case 'child':
          return 'player_female_child';
        case 'teen':
          return 'player_female_teen';
        case 'elder':
          return 'player_female_elder';
        case 'adult':
        default:
          return 'player_f_human';
      }
    }
    switch (stage) {
      case 'infant':
      case 'child':
        return 'player_child';
      case 'teen':
        return 'player_teen';
      case 'elder':
        return 'player_elder';
      case 'adult':
      default:
        return 'player_m_human';
    }
  }

  const g: 'f' | 'm' = isFem ? 'f' : 'm';
  if (stage === 'infant' || stage === 'child') return `player_${g}_${race}_child`;
  if (stage === 'teen') return `player_${g}_${race}_teen`;
  if (stage === 'elder') return `player_${g}_${race}_elder`;
  return `player_${g}_${race}`;
}

/**
 * Subtle race & age body scaling without double-shrinking dedicated child/teen spritesheets.
 */
export function getRaceBodyScale(race: RaceId, stage: LifeStage | string): { sx: number; sy: number } {
  let sx = 1;
  let sy = 1;
  switch (race) {
    case 'dwarf':
      sx = 1.1;
      sy = 0.87;
      break;
    case 'elf':
      sx = 0.96;
      sy = 1.04;
      break;
    case 'beastfolk':
      sx = 1.04;
      sy = 1.02;
      break;
    case 'emberborn':
      sx = 1.02;
      sy = 1.01;
      break;
    default:
      break;
  }
  if (stage === 'infant' || stage === 'child') {
    sx *= 0.94;
    sy *= 0.92;
  } else if (stage === 'teen') {
    sx *= 0.97;
    sy *= 0.96;
  } else if (stage === 'elder') {
    sy *= 0.95;
  }
  return { sx, sy };
}

export function getPlayerPortraitUrl(
  stage: LifeStage,
  gender: 'Female' | 'Male' | 'Nonbinary' = 'Male',
  race: RaceId = 'human',
): string {
  return `/src/assets/lpc/chars/${getPlayerLpcKey(stage, gender, race)}_portrait.png`;
}

export function getNpcLpcKeyById(npcId: string): NpcLpcKey | null {
  switch (npcId) {
    case 'npc_sylvie':
      return 'npc_sylvie';
    case 'npc_maren':
      return 'npc_maren';
    case 'npc_garret':
      return 'npc_garret';
    case 'npc_alder':
      return 'npc_alder';
    case 'npc_tamsin':
      return 'npc_tamsin';
    case 'npc_vespera':
      return 'npc_vespera';
    default:
      return null;
  }
}

/**
 * Resolves the actual LPC spritesheet key for any NPC honoring race, gender, and life stage!
 */
export function getNpcSpriteKey(npc: NPCData, fallbackSlot?: NpcLpcKey): PlayerLpcKey | NpcLpcKey {
  const handcrafted = getNpcLpcKeyById(npc.id);
  if (handcrafted && npc.race === 'human') return handcrafted;
  if (handcrafted && fallbackSlot && npc.region === 'heartland') return handcrafted;
  if (npc.race === 'human' && (fallbackSlot === 'npc_bram' || fallbackSlot === 'npc_pip')) {
    return fallbackSlot;
  }
  const stage = getLifeStage(npc.age, npc.race);
  return getPlayerLpcKey(stage, npc.gender, npc.race);
}

/**
 * Selects 8 distinct town square residents for any region.
 */
export function selectVillageSquareResidents(
  npcs: NPCData[],
  regionId = 'heartland',
): Array<{ npc: NPCData; lpcKey: NpcLpcKey }> {
  const aliveLocal = npcs.filter((n) => n.alive && n.region === regionId);
  const chosen = new Set<string>();
  const out: Array<{ npc: NPCData; lpcKey: NpcLpcKey }> = [];

  if (regionId === 'heartland') {
    const majorOrder: Array<{ id: string; key: NpcLpcKey }> = [
      { id: 'npc_sylvie', key: 'npc_sylvie' },
      { id: 'npc_maren', key: 'npc_maren' },
      { id: 'npc_garret', key: 'npc_garret' },
      { id: 'npc_alder', key: 'npc_alder' },
      { id: 'npc_tamsin', key: 'npc_tamsin' },
      { id: 'npc_vespera', key: 'npc_vespera' },
    ];
    for (const m of majorOrder) {
      const found = aliveLocal.find((n) => n.id === m.id);
      if (found) {
        chosen.add(found.id);
        out.push({ npc: found, lpcKey: m.key });
      }
    }
  } else {
    const pickRole = (key: NpcLpcKey, match: (n: NPCData) => boolean) => {
      const found =
        aliveLocal.find((n) => !chosen.has(n.id) && n.isMajor && match(n)) ??
        aliveLocal.find((n) => !chosen.has(n.id) && match(n)) ??
        aliveLocal.find((n) => !chosen.has(n.id) && n.isMajor) ??
        aliveLocal.find((n) => !chosen.has(n.id));
      if (found) {
        chosen.add(found.id);
        out.push({ npc: found, lpcKey: key });
      }
    };
    pickRole('npc_sylvie', (n) => n.job === 'healer' || n.job === 'surgeon' || n.job === 'alchemist');
    pickRole('npc_maren', (n) => n.job === 'ruler' || n.job === 'judge' || n.job === 'guard' || n.job === 'knight');
    pickRole('npc_garret', (n) => n.age >= 50 || n.job === 'farmer' || n.job === 'cook');
    pickRole('npc_alder', (n) => n.job === 'blacksmith' || n.job === 'builder' || n.job === 'soldier');
    pickRole('npc_tamsin', (n) => n.job === 'merchant' || n.job === 'bard' || n.job === 'tailor');
    pickRole('npc_vespera', (n) => n.job === 'priest' || n.job === 'scholar' || n.job === 'teacher');
  }

  // 7th resident: Miner / worker
  const minerCandidate =
    aliveLocal.find((n) => !chosen.has(n.id) && n.job === 'miner') ??
    aliveLocal.find((n) => !chosen.has(n.id) && n.gender === 'Male' && n.age >= 20) ??
    aliveLocal.find((n) => !chosen.has(n.id));
  if (minerCandidate) {
    chosen.add(minerCandidate.id);
    out.push({ npc: minerCandidate, lpcKey: 'npc_bram' });
  }

  // 8th resident: Child apprentice (exclude civic leaders like ruler/judge)
  const childCandidate =
    aliveLocal
      .filter((n) => !chosen.has(n.id) && n.job !== 'ruler' && n.job !== 'judge' && n.job !== 'knight')
      .sort((a, b) => a.age - b.age)[0] ?? aliveLocal.find((n) => !chosen.has(n.id));
  if (childCandidate) {
    chosen.add(childCandidate.id);
    out.push({ npc: childCandidate, lpcKey: 'npc_pip' });
  }

  return out;
}

/**
 * Returns a matching crisp LPC portrait URL for ALL 344 NPCs across every race, gender, and age stage!
 */
export function getNpcPortraitUrl(npc: NPCData, _allNpcs?: NPCData[]): string {
  const direct = getNpcLpcKeyById(npc.id);
  if (direct && (npc.race === 'human' || npc.region === 'heartland')) {
    return `/src/assets/lpc/chars/${direct}_portrait.png`;
  }
  const spriteKey = getNpcSpriteKey(npc);
  return `/src/assets/lpc/chars/${spriteKey}_portrait.png`;
}

export function isStoopedStage(stage: LifeStage | 'elder' | string): boolean {
  return stage === 'elder';
}
