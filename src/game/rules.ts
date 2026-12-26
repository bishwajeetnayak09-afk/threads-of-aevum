import itemsJson from '../data/items.json';
import threadsJson from '../data/threads.json';
import type {
  ExpectingChildState,
  GameState,
  ItemData,
  LifeStage,
  PlayerState,
  RaceId,
  RegionId,
  Season,
  ThreadCostType,
  ThreadElement,
  ThreadPower,
  ThreadStyle,
  Weather,
} from '../types/game';
import { clamp } from './rng';

export const SAVE_VERSION = 1;
export const DAYS_PER_SEASON = 28;
export const SEASONS: Season[] = ['Spring', 'Summer', 'Autumn', 'Winter'];
export const HOUSE_PRICE = 180;
export const GESTATION_DAYS = 84; // ~9 months in a 112-day year (3 seasons)

export function getLifeStage(age: number, race: RaceId): LifeStage {
  const adultAge = race === 'elf' ? 24 : 18;
  const elderAge = race === 'elf' ? 120 : race === 'dwarf' ? 92 : race === 'beastfolk' ? 48 : 62;
  if (age < 3) return 'infant';
  if (age < 13) return 'child';
  if (age < adultAge) return 'teen';
  if (age < elderAge) return 'adult';
  return 'elder';
}

export function getSeasonForDay(dayOfYear: number): Season {
  const idx = Math.floor(((Math.max(1, dayOfYear) - 1) % (DAYS_PER_SEASON * 4)) / DAYS_PER_SEASON);
  return SEASONS[idx] ?? 'Spring';
}

export function canRomanceNpc(playerAge: number, npcAge: number): boolean {
  return playerAge >= 18 && npcAge >= 18;
}

export function getDailyBondGain(baseGain: number, sameDayInteractions: number): {
  gain: number;
  capped: boolean;
} {
  if (baseGain <= 0) return { gain: baseGain, capped: false };
  if (sameDayInteractions <= 0) return { gain: baseGain, capped: false };
  if (sameDayInteractions === 1) return { gain: Math.max(1, Math.round(baseGain * 0.6)), capped: false };
  return { gain: 1, capped: true };
}

export function canMarryNpc(
  playerAge: number,
  npcAge: number,
  relationship: number,
  ownedHomesCount: number,
  opts?: { playerAlreadyMarried?: boolean; npcAlreadyMarriedToOther?: boolean },
): { allowed: boolean; reason?: string } {
  if (!canRomanceNpc(playerAge, npcAge)) {
    return { allowed: false, reason: 'Marriage is only for adults (18+).' };
  }
  if (opts?.playerAlreadyMarried) {
    return { allowed: false, reason: 'You are already married to someone else.' };
  }
  if (opts?.npcAlreadyMarriedToOther) {
    return { allowed: false, reason: 'They are already married to another resident.' };
  }
  if (ownedHomesCount < 1) {
    return {
      allowed: false,
      reason: `You must own a home before getting married. Buy a cottage first (${HOUSE_PRICE}g) right here, at the village Cottage For Sale, or via the Home button.`,
    };
  }
  if (relationship < 55) {
    return { allowed: false, reason: 'Build a stronger bond first across a few days (Bond 55+ required).' };
  }
  return { allowed: true };
}

export function canStartChild(
  playerAge: number,
  npcAge: number,
  ownedHomesCount: number,
  expecting: ExpectingChildState | null | undefined,
  playerFatigue = 0,
): { allowed: boolean; reason?: string } {
  if (!canRomanceNpc(playerAge, npcAge)) {
    return { allowed: false, reason: 'Only adults can start a family.' };
  }
  if (ownedHomesCount < 1) {
    return {
      allowed: false,
      reason: `You need a house to raise a child. Buy a cottage first (${HOUSE_PRICE}g).`,
    };
  }
  if (expecting && expecting.daysRemaining > 0) {
    return {
      allowed: false,
      reason: `You are already expecting a child with ${expecting.spouseName} (${expecting.daysRemaining} days remaining).`,
    };
  }
  if (playerFatigue > 85) {
    return { allowed: false, reason: 'You are exhausted right now — rest at home first before planning a family.' };
  }
  return { allowed: true };
}

export function advanceExpectingChild(
  expecting: ExpectingChildState | null | undefined,
  days = 1,
): { next: ExpectingChildState | null; born: boolean } {
  if (!expecting) return { next: null, born: false };
  const remaining = expecting.daysRemaining - days;
  if (remaining <= 0) {
    return { next: null, born: true };
  }
  return { next: { ...expecting, daysRemaining: remaining }, born: false };
}

export function computeWeaponBonus(weaponId: string | null): number {
  if (!weaponId) return 0;
  const item = (itemsJson as ItemData[]).find((i) => i.id === weaponId);
  return item?.attack ?? 0;
}

export function computeArmorBonus(armorId: string | null): number {
  if (!armorId) return 0;
  const item = (itemsJson as ItemData[]).find((i) => i.id === armorId);
  return item?.defense ?? 0;
}

export function computePlayerAttack(player: PlayerState): number {
  return Math.round(6 + player.stats.str * 1.4 + player.level * 2 + computeWeaponBonus(player.equippedWeapon));
}

export function computePlayerDefense(player: PlayerState): number {
  return Math.round(3 + player.stats.end * 1.1 + computeArmorBonus(player.equippedArmor));
}

export function computeThreadName(element: ThreadElement, style: ThreadStyle): string {
  const mutation = threadsJson.mutations.find((m) => m.combo[0] === element && m.combo[1] === style);
  if (mutation) return mutation.name;
  return `${element} ${style}`;
}

export function computeThreadDamage(
  thread: ThreadPower,
  playerLevel: number,
  playerInt: number,
  enemyWeakness: ThreadElement,
  isBoss = false,
): { damage: number; isWeak: boolean; isMutation: boolean; healAmount: number; bindTurns: number } {
  const styleData = threadsJson.styles.find((s) => s.id === thread.style);
  const mult = styleData?.powerMult ?? 1;
  let dmg = (14 + playerInt * 1.9 + playerLevel * 3 + thread.level * 4) * mult;
  if (thread.unlockedNodes.includes('knot_1')) dmg *= 1.15;
  if (thread.costType === 'Vitality') dmg *= 1.2;
  if (thread.costType === 'Memory') dmg *= 1.15;
  const elementData = threadsJson.elements.find((e) => e.id === thread.element);
  const isWeak =
    enemyWeakness === thread.element ||
    thread.element === 'Null' ||
    elementData?.strongAgainst === enemyWeakness;
  if (isWeak) dmg *= 1.35;
  if (isBoss && thread.unlockedNodes.includes('knot_7')) dmg *= 1.4;
  const isMutation = threadsJson.mutations.some((m) => m.combo[0] === thread.element && m.combo[1] === thread.style);
  if (isMutation) dmg *= 1.2;
  const healAmount = thread.style === 'Mend' ? Math.round(18 + playerInt * 1.6 + (isMutation ? 14 : 0)) : 0;
  const bindTurns = thread.style === 'Bind' ? (thread.unlockedNodes.includes('knot_4') ? 3 : 2) : 0;
  return { damage: Math.round(dmg), isWeak, isMutation, healAmount, bindTurns };
}

export function getThreadCostEffect(costType: ThreadCostType, hasSteadyLoom: boolean): {
  fatigue: number;
  hp: number;
  stress: number;
  gold: number;
} {
  const factor = hasSteadyLoom ? 0.75 : 1;
  switch (costType) {
    case 'Stamina':
      return { fatigue: Math.round(8 * factor), hp: 0, stress: 0, gold: 0 };
    case 'Vitality':
      return { fatigue: 0, hp: Math.round(6 * factor), stress: 0, gold: 0 };
    case 'Memory':
      return { fatigue: 0, hp: 0, stress: Math.round(6 * factor), gold: 0 };
    case 'Gold':
      return { fatigue: 0, hp: 0, stress: 0, gold: Math.round(5 * factor) };
    case 'Stress':
      return { fatigue: 0, hp: 0, stress: Math.round(8 * factor), gold: 0 };
  }
}

export function applyDailyNeeds(player: PlayerState, weather: Weather): { warnings: string[]; diedOf: string | null } {
  const warnings: string[] = [];
  player.hunger = clamp(player.hunger + 16, 0, 100);
  player.fatigue = clamp(player.fatigue + (weather === 'Storm' || weather === 'Sandstorm' ? 16 : 11), 0, 100);

  if (player.hunger >= 85) {
    player.health = clamp(player.health - 8, 0, player.maxHealth);
    player.happiness = clamp(player.happiness - 6, 0, 100);
    warnings.push('Severe hunger is draining your health.');
  }
  if (player.fatigue >= 90) {
    player.stress = clamp(player.stress + 8, 0, 100);
    warnings.push('You are exhausted — rest at an inn or home hearth.');
  }
  if (player.illness) {
    player.health = clamp(player.health - 6, 0, player.maxHealth);
    warnings.push(`Untreated illness (${player.illness}) is weakening you.`);
  }
  if (player.health <= 25 && player.health > 0) {
    warnings.push('Fair warning: Your vitality is critically low.');
  }
  if (player.age >= player.maxAge - 4 && player.age < player.maxAge) {
    warnings.push('Fair warning: Your Thread feels thin with age. Consider choosing an heir.');
  }

  player.deathWarning = warnings.length > 0 ? warnings[0] : null;
  let diedOf: string | null = null;
  if (player.health <= 0) {
    diedOf = player.illness ? `Succumbed to ${player.illness}` : player.hunger >= 95 ? 'Starvation' : 'Fatal wounds';
  } else if (player.age >= player.maxAge) {
    diedOf = 'Old age — passed peacefully as your life completed its weave.';
  }
  return { warnings, diedOf };
}

export function evaluateDiagnosis(selectedIllnessId: string, actualIllnessId: string): {
  correct: boolean;
  message: string;
} {
  if (selectedIllnessId === actualIllnessId) {
    return { correct: true, message: 'Diagnosis confirmed! The treatment matches every symptom.' };
  }
  return { correct: false, message: 'Treatment mismatch — the patient still shows lingering symptoms.' };
}

export function computeTravelDays(
  baseDays: number,
  transport: PlayerState['activeTransport'],
  requiresBoat?: boolean,
): { days: number; allowed: boolean; reason?: string } {
  if (requiresBoat && transport !== 'boat') {
    return { days: baseDays, allowed: false, reason: 'This sea crossing requires a Coastal Skiff (buy at Market or Dock).' };
  }
  const factor = transport === 'horse' ? 0.5 : transport === 'boat' ? 0.7 : transport === 'cart' ? 1.1 : 1;
  return { days: Math.max(1, Math.round(baseDays * factor)), allowed: true };
}

export function checkStoryProgression(state: GameState): void {
  const { player, story, quests } = state;
  const completedCount = quests.filter((q) => q.status === 'completed').length;
  if (story.act === 1) {
    if (player.age >= 16 || player.gold >= 150 || completedCount >= 1 || story.flags.metMaren) {
      story.act = 2;
      story.actProgress = 15;
      state.log.unshift({
        day: state.day,
        year: state.year,
        text: 'Act II Begins: Roads of Silk & Iron — rumors of snapping Threads spread beyond Heartland.',
        kind: 'story',
      });
    }
  } else if (story.act === 2) {
    if (player.visitedRegions.length >= 2 && (completedCount >= 2 || story.actProgress >= 100)) {
      story.act = 3;
      story.actProgress = 25;
      state.log.unshift({
        day: state.day,
        year: state.year,
        text: 'Act III Begins: The Broken Choir — scholars uncover the Severed Loom beneath Aevum.',
        kind: 'story',
      });
    }
  } else if (story.act === 3) {
    if (player.thread.unlockedNodes.length >= 1 || player.visitedRegions.length >= 4 || story.actProgress >= 100) {
      story.act = 4;
      story.actProgress = 35;
      state.log.unshift({
        day: state.day,
        year: state.year,
        text: 'Act IV Begins: War of the Spindles — the nations mobilize around the cracked sky.',
        kind: 'story',
      });
    }
  } else if (story.act === 4) {
    if (player.defeatedBosses.length >= 1 || player.region === 'hollow_deep') {
      story.act = 5;
      story.actProgress = 80;
      state.log.unshift({
        day: state.day,
        year: state.year,
        text: 'Act V Begins: The Last Thread — the fate of Aevum awaits your final choice.',
        kind: 'story',
      });
    }
  }
}

export function getRegionTaxDue(income: number, taxRate: number): number {
  return Math.max(0, Math.round(income * taxRate));
}

export function canAffordRecipe(inventory: Record<string, number>, recipe?: Record<string, number>): boolean {
  if (!recipe) return false;
  return Object.entries(recipe).every(([id, count]) => (inventory[id] ?? 0) >= count);
}

export function getVisitedCountLabel(regions: RegionId[]): string {
  return `${regions.length} / 8`;
}
