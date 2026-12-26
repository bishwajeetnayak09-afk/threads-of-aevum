import careersJson from '../data/careers.json';
import type {
  CareerData,
  CareerId,
  GameState,
  HiredStaffMember,
  NPCData,
  PlayerLifeData,
  WarServiceState,
  WarState,
} from '../types/game';
import { clamp, createRng, intRange, pick } from './rng';
import { canMarryNpc, getLifeStage, HOUSE_PRICE } from './rules';
import { ensureHeartlandSimulation, recalculateHeartlandPrices } from './villageSim';

export const MILITARY_RANKS = ['Recruit', 'Private', 'Sergeant', 'Captain', 'Commander'];
export const ADOPTION_COST = 95;
export const COUNCIL_CAMPAIGN_COST = 60;

export interface LifeActionResult {
  ok: boolean;
  message: string;
}

export interface LegacyReport {
  playerName: string;
  race: string;
  age: number;
  generation: number;
  deathCause: string;
  actReached: number;
  regionsVisited: number;
  deeds: string[];
  lovedOnes: string[];
  childrenOutcomes: Array<{ name: string; age: number; path: string; upbringing: string }>;
  warSummary: string;
  goldLeft: number;
  debtLeft: number;
  propertiesCount: number;
  charityTotal: number;
  willSplit: { heirGold: number; spouseGold: number; charityGold: number; message: string };
}

function addDeed(life: PlayerLifeData, text: string): void {
  if (!life.deeds.includes(text)) {
    life.deeds.unshift(text);
    if (life.deeds.length > 24) life.deeds.length = 24;
  }
}

function addTrait(life: PlayerLifeData, trait: string): void {
  if (!life.personalityTraits.includes(trait) && life.personalityTraits.length < 5) {
    life.personalityTraits.push(trait);
  }
}

/**
 * Guarantees player.life exists on new games and older saved games seamlessly.
 */
export function ensureHumanLifeState(state: GameState): PlayerLifeData {
  if (!state.player.life) {
    state.player.life = {
      hygiene: 82,
      fitness: 64,
      sleepDebt: 14,
      griefDays: 0,
      confidence: 58,
      loneliness: 28,
      personalityTraits: [state.player.inheritedTraits[0] ?? 'Curious'],
      habits: { exercise: 0, study: 0, drinking: 0, gambling: 0 },
      habitRisk: { alcoholDependence: 0, gamblingUrge: 0 },
      upbringingScore: state.player.age < 13 ? 50 : 62,
      deeds: [`Began life in Millbrook under the cracked sky (Act I).`],
      lastStageActionDay: 0,
      jobSatisfaction: 64,
      missedShifts: 0,
      retired: false,
      pension: 0,
      hiredStaff: [],
      courtshipNpcId: null,
      partnerGoalStatus: 'No partner yet',
      partnerHarmony: 70,
      childrenCare: {},
      parentCare: {},
      will: {
        heirPercent: 70,
        spousePercent: 20,
        charityPercent: 10,
        message: 'Carry the Thread kindly and protect our home.',
      },
      warService: {
        status: 'civilian',
        role: 'none',
        rank: 0,
        daysServed: 0,
        battlesFought: 0,
        wounds: 0,
        trauma: 0,
        isVeteran: false,
        lostComrades: [],
        log: [],
      },
      councilMember: false,
      councilVotes: 0,
      charityTotal: 0,
      faith: 45,
      festivalsAttended: 0,
      courtSummons: null,
      lawRecord: [],
    };
  }

  // Ensure every living parent & child in familyTree has a tracking entry
  for (const m of state.familyTree) {
    if (m.relation === 'Parent' && !state.player.life.parentCare[m.id]) {
      state.player.life.parentCare[m.id] = {
        health: m.alive ? clamp(95 - Math.max(0, m.age - 45) * 2, 22, 95) : 0,
        caredDays: 0,
        lastCareDay: 0,
      };
    }
    if ((m.relation === 'Child' || m.relation === 'Heir') && !state.player.life.childrenCare[m.id]) {
      state.player.life.childrenCare[m.id] = {
        care: 72,
        schooling: m.age >= 6 ? 35 : 0,
        fedToday: true,
        memoryLog: ['Remembers coming home under a warm hearth.'],
      };
    }
  }

  return state.player.life;
}

/**
 * Daily real-human player tick: Body, Mind, Relationships, Children, Parents, Staff Payroll, War, & Society.
 */
export function tickHumanLifeDay(state: GameState): string[] {
  const life = ensureHumanLifeState(state);
  const p = state.player;
  const rng = createRng(state.seed + state.day * 571 + p.age * 17);
  const notes: string[] = [];

  // 1. Body: hygiene, sleep debt, fitness, elder ageing
  life.hygiene = clamp(life.hygiene - 9, 0, 100);
  life.sleepDebt = clamp(life.sleepDebt + (p.fatigue >= 70 ? 12 : 6), 0, 100);
  if (p.lifeStage === 'elder') {
    life.fitness = clamp(life.fitness - 0.6, 10, 100);
    if (p.maxHealth > 62 && state.day % 14 === 0) {
      p.maxHealth = Math.max(60, p.maxHealth - 1);
      p.health = Math.min(p.health, p.maxHealth);
    }
  } else if (life.habits.exercise === 0) {
    life.fitness = clamp(life.fitness - 0.3, 15, 100);
  }

  if (life.hygiene < 25) {
    p.happiness = clamp(p.happiness - 4, 0, 100);
    p.reputation = clamp(p.reputation - 1, -100, 100);
    notes.push('Low hygiene is hurting your mood and reputation.');
  }
  if (life.sleepDebt >= 75) {
    p.stress = clamp(p.stress + 6, 0, 100);
    p.health = clamp(p.health - 2, 0, p.maxHealth);
    notes.push('Sleep deprivation is draining your focus and health.');
  }

  // Alcohol dependence long-term toll
  if (life.habitRisk.alcoholDependence >= 35) {
    p.health = clamp(p.health - 2, 0, p.maxHealth);
    life.fitness = clamp(life.fitness - 1, 5, 100);
    notes.push('Heavy drinking is wearing on your health.');
  }

  // 2. Relationships protect health vs isolation harms it
  const closeBonds = state.npcs.filter((n) => n.alive && n.relationship >= 45);
  const spouse = state.npcs.find((n) => n.alive && (n.relationTag === 'Spouse' || n.familyIds.partnerId === 'player'));
  if (closeBonds.length >= 2 || spouse) {
    life.loneliness = clamp(life.loneliness - 6, 0, 100);
    p.stress = clamp(p.stress - 3, 0, 100);
    if (p.happiness < 80) p.happiness = clamp(p.happiness + 1, 0, 100);
  } else {
    life.loneliness = clamp(life.loneliness + 7, 0, 100);
    if (life.loneliness >= 70) {
      p.stress = clamp(p.stress + 4, 0, 100);
      p.happiness = clamp(p.happiness - 3, 0, 100);
      notes.push('Isolation is raising your stress. Visit friends or family.');
    }
  }

  // Grief & war trauma slowly fade, or hurt sleep/mood while strong
  if (life.griefDays > 0) {
    life.griefDays -= 1;
    p.happiness = clamp(p.happiness - 3, 0, 100);
    p.stress = clamp(p.stress + 2, 0, 100);
  }
  if (life.warService.trauma > 0) {
    if (life.warService.trauma >= 45) {
      p.stress = clamp(p.stress + 4, 0, 100);
      life.sleepDebt = clamp(life.sleepDebt + 4, 0, 100);
      if (state.day % 5 === 0) notes.push('War nightmares disturbed your rest.');
    }
    if (spouse || closeBonds.length >= 3) {
      life.warService.trauma = Math.max(0, life.warService.trauma - 1);
    }
  }

  // 3. Work & Hired Staff Payroll (every day for owned business staff)
  if (!life.retired && p.lifeStage === 'adult') {
    life.missedShifts += 1;
    if (life.missedShifts >= 6 && life.jobSatisfaction > 20) {
      life.jobSatisfaction = clamp(life.jobSatisfaction - 3, 0, 100);
    }
    if (life.jobSatisfaction < 35) {
      p.happiness = clamp(p.happiness - 2, 0, 100);
    }
  }
  if (life.retired && life.pension > 0) {
    p.gold += life.pension;
  }
  if (p.career.ownsBusiness && life.hiredStaff.length > 0) {
    let payroll = 0;
    let earned = 0;
    for (const s of life.hiredStaff) {
      payroll += s.wage;
      earned += Math.round(s.wage * s.productivity);
    }
    const net = earned - payroll;
    p.gold = Math.max(0, p.gold + net);
    if (net < 0) notes.push(`Business payroll exceeded income (${net}g).`);
  }

  // Weekly home bills/property upkeep (every 7 days)
  if (state.day % 7 === 0) {
    const bills = p.properties.length > 0 ? p.properties.length * 6 : p.lifeStage === 'adult' ? 5 : 0;
    const warTax = state.war?.active ? state.war.taxSurcharge : 0;
    const totalBill = bills + warTax;
    if (totalBill > 0) {
      if (p.gold >= totalBill) {
        p.gold -= totalBill;
      } else {
        p.taxOwed += totalBill;
        notes.push(`Missed weekly bills (${totalBill}g added to taxes/debt owed).`);
      }
    }
  }

  // 4. Partner autonomy: checks harmony, mood & neglect
  if (spouse) {
    if (spouse.relationship < 30 || life.partnerHarmony < 25) {
      life.partnerGoalStatus = 'Unhappy — needs honest talk or forgiveness';
      if (state.day % 7 === 0 && rng() < 0.25) {
        spouse.relationTag = 'Ex-Spouse';
        spouse.familyIds.partnerId = undefined;
        life.partnerHarmony = 20;
        life.griefDays = 10;
        p.happiness = clamp(p.happiness - 18, 0, 100);
        addDeed(life, `Separated from ${spouse.name} after prolonged conflict.`);
        notes.push(`${spouse.name} left the household due to unresolved conflict.`);
      }
    } else if (life.partnerHarmony >= 70) {
      life.partnerGoalStatus = `Supporting ${spouse.goal.toLowerCase()}`;
    } else {
      life.partnerGoalStatus = `Stressed about bills and time apart`;
    }
  }

  // 5. Children need daily care, food, and schooling; grow into their own adult paths
  for (const child of state.familyTree.filter((m) => (m.relation === 'Child' || m.relation === 'Heir') && m.alive)) {
    const rec = life.childrenCare[child.id];
    if (!rec) continue;
    rec.care = clamp(rec.care - 6, 0, 100);
    rec.fedToday = false;
    if (child.age >= 6 && child.age < 18 && state.day % 7 === 0 && rec.schooling < 100) {
      // Passive town school decay unless funded/attended
      rec.care = clamp(rec.care - 2, 0, 100);
    }
    if (child.age >= 18 && !rec.chosenPath) {
      const pool: CareerId[] = rec.schooling >= 60 ? ['scholar', 'healer', 'judge', 'alchemist'] : rec.care >= 65 ? ['merchant', 'baker', 'blacksmith', 'artist'] : ['farmer', 'guard', 'sailor', 'hunter'];
      const path = pick(rng, pool);
      rec.chosenPath = path;
      child.career = path;
      rec.memoryLog.push(rec.care >= 60 ? `Chose to become a ${path}, grateful for a loving home.` : `Left home to become a ${path} and forge their own way.`);
      addDeed(life, `${child.name} came of age and chose the life of a ${path}.`);
      notes.push(`${child.name} chose to pursue a career as ${path}.`);
    }
  }

  // 6. Ageing parents health & loss
  for (const parent of state.familyTree.filter((m) => m.relation === 'Parent' && m.alive)) {
    const pc = life.parentCare[parent.id];
    if (!pc) continue;
    if (parent.age >= 58) {
      pc.health = clamp(pc.health - 0.5, 0, 100);
      if (pc.health <= 0) {
        parent.alive = false;
        life.griefDays = 14;
        p.happiness = clamp(p.happiness - 22, 0, 100);
        p.stress = clamp(p.stress + 18, 0, 100);
        addDeed(life, `Mourned parent ${parent.name} (cared for ${pc.caredDays} times).`);
        notes.push(`Your parent ${parent.name} passed away. Grief weighs heavily on your heart.`);
      }
    }
  }

  // 7. Political War outbreak & ongoing effects
  if (!state.war && (state.story.act >= 3 || (state.day >= 25 && rng() < 0.03))) {
    startPoliticalWar(state, 'Border tariff dispute and rumors of snapped Threads along the northern pass.');
    notes.push(`War broke out: ${state.war!.name}! Prices and taxes have risen.`);
  } else if (state.war?.active) {
    state.war.daysActive += 1;
    if (life.warService.status === 'active') {
      life.warService.daysServed += 1;
      const pay = 8 + life.warService.rank * 4;
      p.gold += pay;
      if (life.warService.daysServed % 14 === 0 && life.warService.rank < MILITARY_RANKS.length - 1) {
        life.warService.rank += 1;
        life.confidence = clamp(life.confidence + 10, 0, 100);
        addDeed(life, `Promoted to ${MILITARY_RANKS[life.warService.rank]} in ${state.war.name}.`);
      }
    }
    if (state.war.daysActive >= 45 && rng() < 0.06) {
      state.war.active = false;
      state.war.resolvedOutcome = rng() < 0.6 ? 'victory' : 'truce';
      state.war.priceMultiplierBread = 1;
      state.war.priceMultiplierIron = 1;
      state.war.taxSurcharge = 0;
      if (life.warService.status === 'active') {
        life.warService.status = 'veteran';
        life.warService.isVeteran = true;
        addDeed(life, `Returned home as a war veteran (${state.war.resolvedOutcome}).`);
      }
      if (state.heartlandSim) recalculateHeartlandPrices(state.heartlandSim, state.war);
      notes.push(`The war ended in a ${state.war.resolvedOutcome}! Markets begin to settle.`);
    }
  }

  // 8. Crime / Court summons if wanted
  if (p.wantedLevel >= 2 && !life.courtSummons) {
    life.courtSummons = {
      charge: 'Public theft / disturbance in town',
      fine: p.wantedLevel * 28,
      jailDays: p.wantedLevel * 2,
      dayIssued: state.day,
      source: 'crime',
    };
    notes.push('A court summons was delivered! Open Life → Society to face your hearing.');
  }

  // Sync dynamic personality traits from cumulative choices
  if (life.habits.exercise >= 5) addTrait(life, 'Disciplined');
  if (life.habits.study >= 5) addTrait(life, 'Scholarly');
  if (life.charityTotal >= 40) addTrait(life, 'Compassionate');
  if (life.habits.gambling >= 4) addTrait(life, 'Risk-Taker');
  if (life.warService.isVeteran) addTrait(life, 'Steadfast');

  return notes;
}

// ----------------- BODY, MIND & HABITS -----------------

export function performBodyAction(
  state: GameState,
  action: 'wash' | 'sleep' | 'exercise' | 'study' | 'drink' | 'gamble' | 'therapy',
): LifeActionResult {
  const life = ensureHumanLifeState(state);
  const p = state.player;
  const rng = createRng(state.seed + state.day * 37 + life.habits.gambling * 13 + p.xp);

  switch (action) {
    case 'wash':
      life.hygiene = clamp(life.hygiene + 45, 0, 100);
      p.fatigue = clamp(p.fatigue + 3, 0, 100);
      p.happiness = clamp(p.happiness + 4, 0, 100);
      return { ok: true, message: 'Bathed and dressed cleanly (+45 hygiene, +4 mood, -3 energy).' };
    case 'sleep':
      life.sleepDebt = clamp(life.sleepDebt - 45, 0, 100);
      p.fatigue = clamp(p.fatigue - 38, 0, 100);
      p.stress = clamp(p.stress - 8, 0, 100);
      p.health = clamp(p.health + 5, 0, p.maxHealth);
      return { ok: true, message: 'Slept deeply (+38 energy, -45 sleep debt, -8 stress).' };
    case 'exercise':
      if (p.fatigue > 88) return { ok: false, message: 'Too exhausted to train — rest first.' };
      life.habits.exercise += 1;
      life.fitness = clamp(life.fitness + 8, 0, 100);
      life.confidence = clamp(life.confidence + 4, 0, 100);
      life.hygiene = clamp(life.hygiene - 12, 0, 100);
      p.fatigue = clamp(p.fatigue + 16, 0, 100);
      p.hunger = clamp(p.hunger + 12, 0, 100);
      p.stats.str += life.habits.exercise % 4 === 0 ? 1 : 0;
      p.happiness = clamp(p.happiness + 6, 0, 100);
      return { ok: true, message: 'Trained hard (+8 fitness, +4 confidence, +6 mood; costs energy, hunger & hygiene).' };
    case 'study':
      if (p.fatigue > 88) return { ok: false, message: 'Too tired to focus on books right now.' };
      life.habits.study += 1;
      life.confidence = clamp(life.confidence + 3, 0, 100);
      life.loneliness = clamp(life.loneliness + 4, 0, 100);
      p.fatigue = clamp(p.fatigue + 12, 0, 100);
      p.xp += 12;
      p.stats.int += life.habits.study % 4 === 0 ? 1 : 0;
      return { ok: true, message: 'Studied ancient ledgers (+12 XP, +3 confidence; costs energy & adds solitude).' };
    case 'drink': {
      if (p.gold < 8) return { ok: false, message: 'Need 8g for a round at the inn.' };
      p.gold -= 8;
      life.habits.drinking += 1;
      life.habitRisk.alcoholDependence = clamp(life.habitRisk.alcoholDependence + 10, 0, 100);
      p.stress = clamp(p.stress - 18, 0, 100);
      p.happiness = clamp(p.happiness + 8, 0, 100);
      life.fitness = clamp(life.fitness - 4, 0, 100);
      p.health = clamp(p.health - 3, 0, p.maxHealth);
      return { ok: true, message: 'Drank heavily (-8g, -18 stress, +8 mood now; -3 health, -4 fitness, dependence rises!).' };
    }
    case 'gamble': {
      const stake = 20;
      if (p.gold < stake) return { ok: false, message: `Need ${stake}g to sit at the dice table.` };
      p.gold -= stake;
      life.habits.gambling += 1;
      life.habitRisk.gamblingUrge = clamp(life.habitRisk.gamblingUrge + 12, 0, 100);
      const win = rng() < 0.42;
      if (win) {
        p.gold += stake * 2;
        p.happiness = clamp(p.happiness + 10, 0, 100);
        life.confidence = clamp(life.confidence + 6, 0, 100);
        return { ok: true, message: `Won the dice roll! (+${stake}g net, +10 mood; gambling urge rises).` };
      }
      p.stress = clamp(p.stress + 12, 0, 100);
      p.happiness = clamp(p.happiness - 10, 0, 100);
      return { ok: true, message: `Lost ${stake}g at the dice table (+12 stress, -10 mood; gambling urge rises).` };
    }
    case 'therapy': {
      if (p.gold < 18) return { ok: false, message: 'Counseling at Millbrook Clinic costs 18g.' };
      p.gold -= 18;
      life.warService.trauma = Math.max(0, life.warService.trauma - 22);
      life.griefDays = Math.max(0, life.griefDays - 4);
      life.habitRisk.alcoholDependence = Math.max(0, life.habitRisk.alcoholDependence - 15);
      life.habitRisk.gamblingUrge = Math.max(0, life.habitRisk.gamblingUrge - 15);
      p.stress = clamp(p.stress - 16, 0, 100);
      return { ok: true, message: 'Spoke with a healer (-18g, eased trauma, grief, stress & urges).' };
    }
  }
}

// ----------------- LIFE STAGE ACTIONS -----------------

export function performStageAction(state: GameState, actionId: string): LifeActionResult {
  const life = ensureHumanLifeState(state);
  const p = state.player;
  if (life.lastStageActionDay === state.day) {
    return { ok: false, message: 'You already took a milestone action today. Rest or advance time.' };
  }
  life.lastStageActionDay = state.day;

  if (p.lifeStage === 'infant') {
    life.upbringingScore = clamp(life.upbringingScore + 8, 0, 100);
    if (actionId === 'songs') {
      addTrait(life, 'Empathetic');
      p.stats.cha += 1;
    } else {
      addTrait(life, 'Curious');
      p.stats.int += 1;
    }
    p.happiness = clamp(p.happiness + 10, 0, 100);
    return { ok: true, message: 'Upbringing shapes your early traits (+8 upbringing, +10 mood).' };
  }
  if (p.lifeStage === 'child') {
    if (actionId === 'school') {
      life.habits.study += 1;
      p.stats.int += 1;
      p.fatigue = clamp(p.fatigue + 10, 0, 100);
      addDeed(life, 'Studied diligently in Millbrook village school.');
      return { ok: true, message: 'Attended school (+1 INT, -10 energy).' };
    }
    if (actionId === 'play') {
      life.loneliness = clamp(life.loneliness - 18, 0, 100);
      p.happiness = clamp(p.happiness + 14, 0, 100);
      life.hygiene = clamp(life.hygiene - 12, 0, 100);
      return { ok: true, message: 'Played in the square (+14 mood, -18 loneliness, -12 hygiene).' };
    }
    p.gold += 5;
    p.morality = clamp(p.morality + 4, -100, 100);
    p.fatigue = clamp(p.fatigue + 10, 0, 100);
    return { ok: true, message: 'Completed family chores (+5g, +4 morality, -10 energy).' };
  }
  if (p.lifeStage === 'teen') {
    if (actionId === 'apprentice') {
      p.career.xp += 18;
      p.gold += 10;
      p.fatigue = clamp(p.fatigue + 14, 0, 100);
      addDeed(life, 'Apprenticed with village artisans as a teen.');
      return { ok: true, message: 'Apprenticed hard (+18 career XP, +10g, -14 energy).' };
    }
    if (actionId === 'identity') {
      life.confidence = clamp(life.confidence + 10, 0, 100);
      p.stress = clamp(p.stress - 8, 0, 100);
      addTrait(life, 'Independent');
      return { ok: true, message: 'Found deeper self-confidence (+10 confidence, -8 stress).' };
    }
    p.stress = clamp(p.stress + 6, 0, 100);
    p.reputation = clamp(p.reputation + 5, -100, 100);
    return { ok: true, message: 'Stood up to a village rivalry (+5 reputation, +6 stress).' };
  }
  if (p.lifeStage === 'elder') {
    if (actionId === 'mentor') {
      p.reputation = clamp(p.reputation + 10, -100, 100);
      p.happiness = clamp(p.happiness + 12, 0, 100);
      life.loneliness = clamp(life.loneliness - 16, 0, 100);
      addDeed(life, 'Mentored younger generations of Millbrook.');
      return { ok: true, message: 'Mentored a young villager (+10 rep, +12 mood, -16 loneliness).' };
    }
    p.happiness = clamp(p.happiness + 6, 0, 100);
    p.health = clamp(p.health + 4, 0, p.maxHealth);
    return { ok: true, message: 'Took a peaceful elder walk (+6 mood, +4 HP).' };
  }
  // Adult fallback
  p.stress = clamp(p.stress - 6, 0, 100);
  life.confidence = clamp(life.confidence + 4, 0, 100);
  return { ok: true, message: 'Took time to plan your household & future (+4 confidence, -6 stress).' };
}

// ----------------- WORK, BUSINESS STAFF & RETIREMENT -----------------

export function applyForJobWithChecks(state: GameState, careerId: CareerId): LifeActionResult {
  const life = ensureHumanLifeState(state);
  const p = state.player;
  const career = (careersJson as CareerData[]).find((c) => c.id === careerId);
  if (!career) return { ok: false, message: 'Career not found.' };
  if (p.lifeStage === 'infant' || p.lifeStage === 'child') {
    return { ok: false, message: 'Children cannot take formal jobs yet (wait until teen/adult).' };
  }
  if ((career.id === 'judge' || career.id === 'ruler' || career.id === 'guard' || career.id === 'knight') && life.lawRecord.length > 0 && p.reputation < 15) {
    return { ok: false, message: 'Application rejected: criminal record blocks civic/guard office until reputation recovers.' };
  }
  life.retired = false;
  life.pension = 0;
  life.jobSatisfaction = 68;
  life.missedShifts = 0;
  p.career.id = careerId;
  p.career.rank = 0;
  p.career.xp = 0;
  p.career.ownsBusiness = false;
  addDeed(life, `Took up work as a ${career.name}.`);
  return { ok: true, message: `Hired as ${career.name} (${career.ranks[0]})!` };
}

export function retireFromJob(state: GameState): LifeActionResult {
  const life = ensureHumanLifeState(state);
  const p = state.player;
  if (p.lifeStage !== 'elder' && p.age < 55) {
    return { ok: false, message: 'Retirement pension unlocks at age 55+ or Elder stage.' };
  }
  life.retired = true;
  life.pension = 6 + p.career.rank * 4;
  life.jobSatisfaction = 80;
  p.stress = clamp(p.stress - 15, 0, 100);
  addDeed(life, `Retired with a daily pension of ${life.pension}g.`);
  return { ok: true, message: `Retired peacefully! Daily pension: ${life.pension}g.` };
}

export function hireBusinessStaff(state: GameState): LifeActionResult {
  const life = ensureHumanLifeState(state);
  const p = state.player;
  if (!p.career.ownsBusiness) return { ok: false, message: 'Open a business first before hiring staff.' };
  if (life.hiredStaff.length >= 4) return { ok: false, message: 'Maximum of 4 hired staff for this workshop.' };
  if (p.gold < 40) return { ok: false, message: 'Hiring bonus & setup costs 40g.' };
  p.gold -= 40;
  const rng = createRng(state.seed + life.hiredStaff.length * 41 + state.day);
  const staff: HiredStaffMember = {
    id: `staff_${Date.now()}_${life.hiredStaff.length}`,
    name: pick(rng, ['Bren', 'Nora', 'Taro', 'Sera', 'Milo', 'Lina']),
    role: pick(rng, ['Apprentice', 'Clerk', 'Artisan', 'Courier']),
    wage: intRange(rng, 6, 10),
    productivity: Number((1.25 + rng() * 0.45).toFixed(2)),
  };
  life.hiredStaff.push(staff);
  p.reputation = clamp(p.reputation + 4, -100, 100);
  addDeed(life, `Hired ${staff.name} (${staff.role}) for family business.`);
  return { ok: true, message: `Hired ${staff.name} (${staff.role}) at ${staff.wage}g/day (-40g signing cost).` };
}

export function fireBusinessStaff(state: GameState, staffId: string): LifeActionResult {
  const life = ensureHumanLifeState(state);
  const idx = life.hiredStaff.findIndex((s) => s.id === staffId);
  if (idx === -1) return { ok: false, message: 'Staff member not found.' };
  const [removed] = life.hiredStaff.splice(idx, 1);
  state.player.reputation = clamp(state.player.reputation - 3, -100, 100);
  return { ok: true, message: `Let go of ${removed.name} (-3 reputation; payroll lowered).` };
}

// ----------------- RELATIONSHIPS & FAMILY -----------------

export function attemptCourtshipOrProposal(
  state: GameState,
  npc: NPCData,
  step: 'court' | 'propose',
): LifeActionResult {
  const life = ensureHumanLifeState(state);
  const p = state.player;
  if (p.age < 18 || npc.age < 18) return { ok: false, message: 'Romance and courtship are strictly for adults (18+).' };
  if (step === 'court') {
    if (npc.relationship < 30) return { ok: false, message: 'Build friendship first (Bond 30+ required to court).' };
    life.courtshipNpcId = npc.id;
    life.partnerHarmony = 68;
    npc.relationTag = 'Partner';
    life.partnerGoalStatus = `Hopes to ${npc.goal.toLowerCase()}`;
    return { ok: true, message: `You began courting ${npc.name}. Respect their goals & build Bond 55+ before proposing.` };
  }
  const check = canMarryNpc(p.age, npc.age, npc.relationship, p.properties.length, {
    playerAlreadyMarried: state.npcs.some((n) => n.alive && n.id !== npc.id && n.relationTag === 'Spouse'),
    npcAlreadyMarriedToOther: Boolean(npc.familyIds.partnerId && npc.familyIds.partnerId !== 'player'),
  });
  if (!check.allowed) return { ok: false, message: check.reason ?? 'Proposal refused.' };
  // Partner autonomy: can refuse if mood/trust low!
  if (npc.trust < 35 || npc.mood < 40) {
    life.confidence = clamp(life.confidence - 8, 0, 100);
    p.stress = clamp(p.stress + 8, 0, 100);
    return { ok: false, message: `${npc.name} gently declined for now — their mood or trust is too low (${npc.trust} trust).` };
  }
  npc.relationTag = 'Spouse';
  npc.familyIds.partnerId = 'player';
  life.courtshipNpcId = null;
  life.partnerHarmony = 82;
  life.partnerGoalStatus = `Happily building a home together`;
  addDeed(life, `Married ${npc.name} and shared a home.`);
  return { ok: true, message: `${npc.name} accepted your proposal! You are now married.` };
}

export function resolvePartnerAction(state: GameState, action: 'talk' | 'argue' | 'forgive' | 'separate'): LifeActionResult {
  const life = ensureHumanLifeState(state);
  const spouse = state.npcs.find((n) => n.alive && (n.relationTag === 'Spouse' || n.familyIds.partnerId === 'player'));
  if (!spouse) return { ok: false, message: 'You are not married right now.' };
  if (action === 'talk') {
    life.partnerHarmony = clamp(life.partnerHarmony + 10, 0, 100);
    spouse.trust = clamp(spouse.trust + 4, 0, 100);
    state.player.stress = clamp(state.player.stress - 6, 0, 100);
    return { ok: true, message: `Spent quality time with ${spouse.name} (+10 harmony, +4 trust, -6 stress).` };
  }
  if (action === 'argue') {
    life.partnerHarmony = clamp(life.partnerHarmony - 16, 0, 100);
    spouse.mood = clamp(spouse.mood - 10, 0, 100);
    state.player.stress = clamp(state.player.stress + 10, 0, 100);
    return { ok: true, message: `Had a heated disagreement with ${spouse.name} (-16 harmony, +10 stress).` };
  }
  if (action === 'forgive') {
    life.partnerHarmony = clamp(life.partnerHarmony + 18, 0, 100);
    spouse.mood = clamp(spouse.mood + 10, 0, 100);
    return { ok: true, message: `Made amends and forgave each other (+18 harmony).` };
  }
  spouse.relationTag = 'Ex-Spouse';
  spouse.familyIds.partnerId = undefined;
  life.griefDays = 10;
  life.partnerHarmony = 20;
  state.player.happiness = clamp(state.player.happiness - 16, 0, 100);
  addDeed(life, `Separated amicably from ${spouse.name}.`);
  return { ok: true, message: `You and ${spouse.name} separated (+10 grief days, -16 mood).` };
}

export function adoptChild(state: GameState): LifeActionResult {
  const life = ensureHumanLifeState(state);
  const p = state.player;
  if (p.age < 18) return { ok: false, message: 'Only adults can adopt a child.' };
  if (p.properties.length < 1) return { ok: false, message: `Own a home (${HOUSE_PRICE}g) before adopting.` };
  if (p.gold < ADOPTION_COST) return { ok: false, message: `Adoption papers & care cost ${ADOPTION_COST}g.` };
  if (p.reputation < 0) return { ok: false, message: 'Village council requires neutral or positive reputation to adopt.' };
  p.gold -= ADOPTION_COST;
  const rng = createRng(state.seed + state.day * 79 + state.familyTree.length * 13);
  const childId = `adopt_${state.day}_${state.familyTree.length}`;
  const childName = pick(rng, ['Wren', 'Milo', 'Tessa', 'Arin', 'Kira', 'Bram']) + ' ' + (p.name.split(' ').slice(-1)[0] || '');
  state.familyTree.push({
    id: childId,
    name: childName.trim(),
    race: p.race,
    relation: 'Child',
    birthYear: state.year - 4,
    age: 4,
    alive: true,
    career: 'student',
    traits: ['Resilient', 'Curious'],
    thread: 'Echo Weave',
    parentIds: ['fam_self'],
  });
  life.childrenCare[childId] = {
    care: 78,
    schooling: 20,
    fedToday: true,
    memoryLog: ['Adopted into a safe, loving home.'],
  };
  p.morality = clamp(p.morality + 12, -100, 100);
  p.happiness = clamp(p.happiness + 14, 0, 100);
  addDeed(life, `Adopted ${childName.trim()} and raised them at home.`);
  return { ok: true, message: `Welcomed ${childName.trim()} (age 4) into your family (-${ADOPTION_COST}g, +12 morality)!` };
}

export function careForChildOrParent(state: GameState, target: 'child' | 'parent', id: string, mode: 'care' | 'school'): LifeActionResult {
  const life = ensureHumanLifeState(state);
  const p = state.player;
  if (target === 'child') {
    const rec = life.childrenCare[id];
    const child = state.familyTree.find((m) => m.id === id);
    if (!rec || !child) return { ok: false, message: 'Child record not found.' };
    if (mode === 'school') {
      if (p.gold < 12) return { ok: false, message: 'Schooling fee is 12g.' };
      p.gold -= 12;
      rec.schooling = clamp(rec.schooling + 14, 0, 100);
      rec.memoryLog.push(`Sent to village lessons (Schooling ${rec.schooling}%).`);
      return { ok: true, message: `Paid for ${child.name}'s schooling (-12g, +14% schooling).` };
    }
    if (p.gold < 6) return { ok: false, message: 'Meals & clothes cost 6g.' };
    p.gold -= 6;
    rec.care = clamp(rec.care + 20, 0, 100);
    rec.fedToday = true;
    p.fatigue = clamp(p.fatigue + 6, 0, 100);
    p.happiness = clamp(p.happiness + 5, 0, 100);
    return { ok: true, message: `Fed and cared for ${child.name} (-6g, -6 energy, +20 care, +5 mood).` };
  }
  const pc = life.parentCare[id];
  const parent = state.familyTree.find((m) => m.id === id);
  if (!pc || !parent || !parent.alive) return { ok: false, message: 'Parent not available.' };
  if (p.gold < 10) return { ok: false, message: 'Herbs & food for parents cost 10g.' };
  p.gold -= 10;
  pc.health = clamp(pc.health + 14, 0, 100);
  pc.caredDays += 1;
  pc.lastCareDay = state.day;
  p.morality = clamp(p.morality + 6, -100, 100);
  p.happiness = clamp(p.happiness + 6, 0, 100);
  return { ok: true, message: `Cared for ${parent.name} (-10g, +14 health, +6 morality).` };
}

// ----------------- WAR, DRAFT & VETERAN TRAUMA -----------------

export function startPoliticalWar(state: GameState, cause?: string): WarState {
  const war: WarState = {
    active: true,
    name: 'War of the Iron Pass',
    cause: cause ?? 'Disputed grain tariffs and border raids after snapped Threads weakened royal garrisons.',
    opponent: 'Ashen Marches Coalition',
    startedDay: state.day,
    daysActive: 0,
    intensity: 2,
    priceMultiplierBread: 1.45,
    priceMultiplierIron: 1.65,
    taxSurcharge: 10,
    casualties: 0,
  };
  state.war = war;
  if (state.heartlandSim) {
    recalculateHeartlandPrices(state.heartlandSim, war);
    state.heartlandSim.news.unshift({
      id: `news_war_${state.day}`,
      day: state.day,
      year: state.year,
      category: 'economy',
      headline: `WAR DECLARED: ${war.name}`,
      cause: war.cause,
      effect: 'Bread (+45%), iron (+65%), and war taxes (+10g/week) take effect immediately.',
    });
  }
  return war;
}

export function handleWarDecision(
  state: GameState,
  choice: 'volunteer' | 'medic' | 'smith' | 'refuse' | 'flee' | 'battle' | 'camp',
): LifeActionResult {
  const life = ensureHumanLifeState(state);
  const p = state.player;
  const ws: WarServiceState = life.warService;
  const war = state.war;
  if (!war?.active && choice !== 'camp') {
    return { ok: false, message: 'There is no active war right now.' };
  }
  const rng = createRng(state.seed + state.day * 223 + ws.battlesFought * 31);

  if (choice === 'volunteer' || choice === 'medic' || choice === 'smith') {
    ws.status = 'active';
    ws.role = choice === 'volunteer' ? 'soldier' : choice;
    ws.rank = Math.max(ws.rank, 0);
    ws.log.unshift(`Enlisted as ${ws.role} on Day ${state.day}.`);
    p.reputation = clamp(p.reputation + 10, -100, 100);
    addDeed(life, `Enlisted as a war ${ws.role} during ${war!.name}.`);
    return { ok: true, message: `Joined ${war!.name} as ${ws.role} (+10 rep, daily army pay unlocked).` };
  }
  if (choice === 'refuse') {
    ws.status = 'refused';
    p.reputation = clamp(p.reputation - 12, -100, 100);
    life.courtSummons = {
      charge: 'Refusal of wartime conscription',
      fine: 45,
      jailDays: 3,
      dayIssued: state.day,
      source: 'draft',
    };
    addDeed(life, `Refused conscription during ${war!.name}.`);
    return { ok: true, message: 'Refused the draft (-12 rep, court summons issued!).' };
  }
  if (choice === 'flee') {
    ws.status = 'deserted';
    p.wantedLevel = clamp(p.wantedLevel + 3, 0, 5);
    p.stress = clamp(p.stress + 18, 0, 100);
    p.reputation = clamp(p.reputation - 22, -100, 100);
    life.lawRecord.push('Wartime desertion');
    addDeed(life, `Fled conscription during ${war!.name}.`);
    return { ok: true, message: 'Fled the draft! Wanted Level +3, -22 rep, +18 stress.' };
  }
  if (choice === 'camp') {
    p.fatigue = clamp(p.fatigue - 22, 0, 100);
    life.loneliness = clamp(life.loneliness - 10, 0, 100);
    p.stress = clamp(p.stress - 6, 0, 100);
    return { ok: true, message: 'Shared rations & stories around the camp fire (+22 energy, -10 loneliness).' };
  }
  // Battle skirmish
  if (ws.status !== 'active') return { ok: false, message: 'Enlist first before entering a campaign battle.' };
  ws.battlesFought += 1;
  war!.casualties += intRange(rng, 2, 7);
  const dmg = ws.role === 'soldier' ? intRange(rng, 10, 24) : intRange(rng, 4, 12);
  p.health = clamp(p.health - dmg, 1, p.maxHealth);
  p.xp += 28;
  p.gold += 22;
  ws.trauma = clamp(ws.trauma + (ws.role === 'soldier' ? 16 : 10), 0, 100);
  if (dmg >= 18) {
    ws.wounds += 1;
    p.injury = 'Shrapnel Gash';
  }
  if (rng() < 0.25) {
    const friends = state.npcs.filter((n) => n.alive && n.region === 'heartland' && !n.isMajor && n.age >= 18 && n.age < 55);
    if (friends.length > 0) {
      const fallen = pick(rng, friends);
      fallen.alive = false;
      ws.lostComrades.push(fallen.name);
      life.griefDays = 10;
      ws.log.unshift(`Lost comrade ${fallen.name} in battle.`);
      addDeed(life, `Fought beside ${fallen.name} who fell in ${war!.name}.`);
      return { ok: true, message: `Battle survived (-${dmg} HP, +22g, +trauma). Sadly, ${fallen.name} fell in action.` };
    }
  }
  ws.log.unshift(`Survived battle #${ws.battlesFought} (-${dmg} HP).`);
  return { ok: true, message: `Skirmish won! (+22g, +28 XP, -${dmg} HP, +trauma).` };
}

// ----------------- SOCIETY: COURTS, COUNCIL, FAITH & CHARITY -----------------

export function handleCourtHearing(state: GameState, plea: 'fine' | 'jail' | 'counsel'): LifeActionResult {
  const life = ensureHumanLifeState(state);
  const p = state.player;
  const summons = life.courtSummons;
  if (!summons) return { ok: false, message: 'No active court summons.' };

  if (plea === 'fine') {
    if (p.gold < summons.fine) return { ok: false, message: `Need ${summons.fine}g to pay the fine.` };
    p.gold -= summons.fine;
    p.wantedLevel = 0;
    life.lawRecord.push(`Paid ${summons.fine}g fine for ${summons.charge}`);
    life.courtSummons = null;
    return { ok: true, message: `Paid ${summons.fine}g court fine. Case closed.` };
  }
  if (plea === 'counsel') {
    const fee = Math.round(summons.fine * 0.5);
    if (p.gold < fee) return { ok: false, message: `Legal counsel costs ${fee}g.` };
    p.gold -= fee;
    p.wantedLevel = Math.max(0, p.wantedLevel - 1);
    life.courtSummons = null;
    if (p.reputation >= 10) {
      return { ok: true, message: `Counsel argued your good standing (-${fee}g). Charges reduced to warning!` };
    }
    life.lawRecord.push(`Reduced penalty for ${summons.charge}`);
    return { ok: true, message: `Counsel settled the case (-${fee}g). No jail time.` };
  }
  // Jail time
  p.prisonDays += summons.jailDays;
  p.wantedLevel = 0;
  p.happiness = clamp(p.happiness - 14, 0, 100);
  p.stress = clamp(p.stress + 12, 0, 100);
  life.lawRecord.push(`Served ${summons.jailDays}d in jail for ${summons.charge}`);
  life.courtSummons = null;
  return { ok: true, message: `Served ${summons.jailDays} days in lockup. Record updated, sentence complete.` };
}

export function performSocietyAction(state: GameState, action: 'charity' | 'faith' | 'festival' | 'council_run'): LifeActionResult {
  const life = ensureHumanLifeState(state);
  const p = state.player;
  ensureHeartlandSimulation(state);

  if (action === 'charity') {
    if (p.gold < 20) return { ok: false, message: 'Donate at least 20g to the granary relief fund.' };
    p.gold -= 20;
    life.charityTotal += 20;
    p.morality = clamp(p.morality + 10, -100, 100);
    p.reputation = clamp(p.reputation + 8, -100, 100);
    life.confidence = clamp(life.confidence + 5, 0, 100);
    if (state.heartlandSim) {
      state.heartlandSim.treasury += 20;
      state.heartlandSim.crimeRate = clamp(state.heartlandSim.crimeRate - 4, 5, 100);
    }
    return { ok: true, message: 'Donated 20g to Millbrook relief (+10 morality, +8 rep, -4% town crime).' };
  }
  if (action === 'faith') {
    life.faith = clamp(life.faith + 14, 0, 100);
    p.stress = clamp(p.stress - 10, 0, 100);
    life.griefDays = Math.max(0, life.griefDays - 2);
    return { ok: true, message: 'Prayed quietly at the shrine (+14 faith, -10 stress, eased grief).' };
  }
  if (action === 'festival') {
    life.festivalsAttended += 1;
    p.happiness = clamp(p.happiness + 16, 0, 100);
    life.loneliness = clamp(life.loneliness - 20, 0, 100);
    p.gold = Math.max(0, p.gold - 8);
    return { ok: true, message: 'Joined the village festival (-8g, +16 mood, -20 loneliness).' };
  }
  // Run for Council Seat
  if (life.councilMember) return { ok: false, message: 'You already hold a seat on Millbrook Council.' };
  if (p.gold < COUNCIL_CAMPAIGN_COST) return { ok: false, message: `Campaign costs ${COUNCIL_CAMPAIGN_COST}g.` };
  p.gold -= COUNCIL_CAMPAIGN_COST;
  const votes = Math.max(0, 18 + Math.round(p.reputation * 0.6) + Math.round(life.charityTotal * 0.25) + p.stats.cha * 2);
  life.councilVotes = votes;
  if (votes >= 36) {
    life.councilMember = true;
    p.reputation = clamp(p.reputation + 16, -100, 100);
    addDeed(life, `Elected to Millbrook Town Council with ${votes} citizen votes.`);
    return { ok: true, message: `Won a Town Council seat with ${votes} votes! (-${COUNCIL_CAMPAIGN_COST}g, +16 rep).` };
  }
  return { ok: false, message: `Earned ${votes}/36 votes needed. Build reputation & charity, then try again.` };
}

// ----------------- LEGACY REPORT & WILL SPLIT -----------------

export function buildLegacyReport(state: GameState): LegacyReport {
  const life = ensureHumanLifeState(state);
  const p = state.player;
  const netEstate = Math.max(0, p.gold + p.bankGold - p.taxOwed);
  const heirGold = Math.round((netEstate * life.will.heirPercent) / 100);
  const spouseGold = Math.round((netEstate * life.will.spousePercent) / 100);
  const charityGold = Math.max(0, netEstate - heirGold - spouseGold);

  const lovedOnes = state.npcs
    .filter((n) => n.relationship >= 50 || n.relationTag === 'Spouse')
    .sort((a, b) => b.relationship - a.relationship)
    .slice(0, 6)
    .map((n) => `${n.name} (${n.relationTag})`);

  const childrenOutcomes = state.familyTree
    .filter((m) => m.relation === 'Child' || m.relation === 'Heir')
    .map((c) => {
      const rec = life.childrenCare[c.id];
      return {
        name: c.name,
        age: c.age,
        path: rec?.chosenPath ?? String(c.career),
        upbringing: rec ? (rec.care >= 65 ? 'Loved & well cared for' : rec.care >= 40 ? 'Steady upbringing' : 'Grew up mostly independent') : 'Raised at home',
      };
    });

  const ws = life.warService;
  const warSummary =
    ws.status === 'civilian'
      ? 'Lived through changing times as a civilian.'
      : ws.status === 'deserted'
        ? 'Fled wartime conscription and carried that stigma.'
        : ws.status === 'refused'
          ? 'Refused the draft and faced the courts.'
          : `${ws.isVeteran ? 'Veteran' : 'Served'} (${MILITARY_RANKS[ws.rank]} · ${ws.role}), ${ws.battlesFought} battles, trauma ${ws.trauma}%.`;

  return {
    playerName: p.name,
    race: p.race,
    age: p.age,
    generation: p.generation,
    deathCause: state.deathCause ?? 'Passed peacefully beneath the cracked sky.',
    actReached: state.story.act,
    regionsVisited: p.visitedRegions.length,
    deeds: life.deeds.slice(0, 8),
    lovedOnes,
    childrenOutcomes,
    warSummary,
    goldLeft: p.gold + p.bankGold,
    debtLeft: p.taxOwed,
    propertiesCount: p.properties.length,
    charityTotal: life.charityTotal,
    willSplit: { heirGold, spouseGold, charityGold, message: life.will.message },
  };
}

export function getStageLabel(lifeStage: GameState['player']['lifeStage']): string {
  switch (lifeStage) {
    case 'infant': return 'Infant';
    case 'child': return 'Child';
    case 'teen': return 'Teen';
    case 'adult': return 'Adult';
    case 'elder': return 'Elder';
  }
}

export { getLifeStage };
