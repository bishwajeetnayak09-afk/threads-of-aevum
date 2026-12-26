import type {
  BondingProfile,
  GameState,
  GratitudePersonalityStyle,
  HelpKind,
  LoveLetter,
  NPCData,
  PlayerState,
  RegionId,
  RelationshipHistoryEntry,
  RomanceOrientation,
} from '../types/game';
import { clamp, hashString } from './rng';
import { canRomanceNpc } from './rules';
import { ensureRealmState } from './realmSystems';
import { shortNpcName } from './villageSim';

export interface GratitudeActionResult {
  ok: boolean;
  message: string;
  reaction?: string;
}

export const HELP_LABELS: Record<HelpKind, string> = {
  money: 'Help with Money',
  food: 'Share Food',
  healing: 'Tend & Heal',
  work: 'Help with Work',
  rescue: 'Rescue from Danger',
  listening: 'Listen & Comfort',
};

export const REACTION_STYLE_LABELS: Record<GratitudePersonalityStyle, string> = {
  grateful: 'Warm & Grateful',
  shy: 'Shy & Reserved',
  suspicious: 'Guarded & Suspicious',
  proud: 'Proud & Self-Reliant',
  exploitative: 'Opportunist',
};

function inferReactionStyle(npc: NPCData, seed: number): GratitudePersonalityStyle {
  const traits = npc.personality.join(' ').toLowerCase();
  const vals = npc.values.toLowerCase();
  if (traits.includes('proud') || traits.includes('stubborn') || vals.includes('strength')) return 'proud';
  if (traits.includes('reserved') || traits.includes('anxious')) return 'shy';
  if (traits.includes('observant') || traits.includes('stoic') || npc.job === 'thief') return 'suspicious';
  if (npc.debt > 0 || (traits.includes('practical') && vals.includes('fair trade') && hashString(`${npc.id}_${seed}`) % 3 === 0)) {
    return 'exploitative';
  }
  return 'grateful';
}

function inferOrientation(npc: NPCData, seed: number): RomanceOrientation {
  const h = hashString(`orient_${npc.id}_${seed}`) % 10;
  if (npc.gender === 'Nonbinary') return h < 6 ? 'any' : h < 8 ? 'women' : 'men';
  if (h < 4) return 'women';
  if (h < 8) return 'men';
  return 'any';
}

export function ensureNpcBonding(npc: NPCData, seed: number, currentDay = 1, currentYear = 1): BondingProfile {
  if (!npc.bonding) {
    const initialHistory: RelationshipHistoryEntry[] = npc.memories.slice(0, 4).map((m) => ({
      day: m.day,
      year: currentYear,
      action: 'Past Encounter',
      reaction: m.text,
      bondDelta: m.delta,
      trustDelta: m.delta > 0 ? Math.round(m.delta * 0.4) : Math.round(m.delta * 0.5),
      gratitudeDelta: 0,
      romanceDelta: 0,
    }));
    if (initialHistory.length === 0) {
      initialHistory.push({
        day: currentDay,
        year: currentYear,
        action: 'First Acquaintance',
        reaction: `${shortNpcName(npc.name)} knows you around ${npc.homeLandmark}.`,
        bondDelta: 0,
        trustDelta: 0,
        gratitudeDelta: 0,
        romanceDelta: 0,
      });
    }
    npc.bonding = {
      gratitude: clamp(Math.round(npc.relationship * 0.35), 0, 100),
      reactionStyle: inferReactionStyle(npc, seed),
      orientation: inferOrientation(npc, seed),
      romanticSpark: 0,
      romanceStage: npc.relationTag === 'Spouse' || npc.relationTag === 'Partner' ? 'partner' : 'none',
      sharedTimeCount: npc.memories.length,
      helpCounts: {},
      lastHelpKind: null,
      lastHelpDay: -99,
      flatteryCount: 0,
      favorReady: false,
      familyInformed: false,
      discountPercent: 0,
      rescueUsed: false,
      history: initialHistory,
    };
  }
  return npc.bonding;
}

export function recordRelationshipEvent(
  state: GameState,
  npc: NPCData,
  action: string,
  reaction: string,
  deltas: { bond?: number; trust?: number; gratitude?: number; romance?: number },
): void {
  const b = ensureNpcBonding(npc, state.seed, state.day, state.year);
  b.history.unshift({
    day: state.day,
    year: state.year,
    action,
    reaction,
    bondDelta: deltas.bond ?? 0,
    trustDelta: deltas.trust ?? 0,
    gratitudeDelta: deltas.gratitude ?? 0,
    romanceDelta: deltas.romance ?? 0,
  });
  b.history = b.history.slice(0, 24);
}

export function isOrientationCompatible(npc: NPCData, playerGender: PlayerState['gender'], seed: number): boolean {
  const b = ensureNpcBonding(npc, seed);
  if (b.orientation === 'any') return true;
  if (b.orientation === 'women') return playerGender === 'Female' || playerGender === 'Nonbinary';
  return playerGender === 'Male' || playerGender === 'Nonbinary';
}

export function computeCompatibility(state: GameState, npc: NPCData): number {
  const b = ensureNpcBonding(npc, state.seed, state.day, state.year);
  if (!isOrientationCompatible(npc, state.player.gender, state.seed)) return 15;
  let score = 38;
  score += Math.min(20, state.player.stats.cha * 2);
  score += Math.min(14, b.sharedTimeCount * 3);
  score += Math.min(16, Math.round(npc.trust * 0.25));
  if (state.player.reputation >= 15 && npc.values.toLowerCase().includes('honor')) score += 10;
  if (npc.values.toLowerCase().includes('mercy') && b.gratitude >= 25) score += 10;
  if (npc.values.toLowerCase().includes('knowledge') && state.player.stats.int >= 6) score += 10;
  if (npc.grudge > 10) score -= 20;
  return clamp(score, 0, 100);
}

function findFamilyKin(state: GameState, npc: NPCData): NPCData[] {
  const surname = npc.name.split(' ').slice(-1)[0];
  const explicitIds = new Set<string>([
    ...npc.familyIds.parentIds,
    ...npc.familyIds.childIds,
    ...(npc.familyIds.partnerId && npc.familyIds.partnerId !== 'player' ? [npc.familyIds.partnerId] : []),
    ...(npc.sim?.peerLinks.filter((l) => l.kind === 'family').map((l) => l.npcId) ?? []),
  ]);
  return state.npcs.filter(
    (other) =>
      other.alive &&
      other.id !== npc.id &&
      (explicitIds.has(other.id) ||
        (surname.length >= 4 && other.region === npc.region && other.name.endsWith(` ${surname}`) && other.relationTag !== 'Spouse')),
  );
}

function propagateHelpToFamily(
  state: GameState,
  npc: NPCData,
  helpLabel: string,
  trustDelta: number,
  bondDelta: number,
): number {
  const kin = findFamilyKin(state, npc);
  if (kin.length === 0 || trustDelta <= 0) return 0;
  const b = ensureNpcBonding(npc, state.seed, state.day, state.year);
  b.familyInformed = true;
  let notified = 0;
  for (const rel of kin.slice(0, 4)) {
    const kBond = Math.max(1, Math.round(bondDelta * 0.45));
    const kTrust = Math.max(1, Math.round(trustDelta * 0.45));
    rel.relationship = clamp(rel.relationship + kBond, -100, 100);
    rel.trust = clamp(rel.trust + kTrust, 0, 100);
    rel.memories.unshift({ day: state.day, text: `Heard you helped ${shortNpcName(npc.name)} (${helpLabel})`, delta: kBond });
    rel.memories = rel.memories.slice(0, 8);
    recordRelationshipEvent(
      state,
      rel,
      `Family Word (${shortNpcName(npc.name)})`,
      `Heard how you stepped up to ${helpLabel.toLowerCase()} for ${shortNpcName(npc.name)}.`,
      { bond: kBond, trust: kTrust, gratitude: Math.round(kTrust * 0.5) },
    );
    notified += 1;
  }
  return notified;
}

export function evaluateGratitudeToLove(state: GameState, npc: NPCData): void {
  const b = ensureNpcBonding(npc, state.seed, state.day, state.year);
  if (!canRomanceNpc(state.player.age, npc.age)) {
    b.romanticSpark = 0;
    return;
  }
  if (b.romanceStage === 'partner' || b.romanceStage === 'declined' || b.romanceStage === 'friends_only') return;

  const npcCommitted = Boolean(npc.familyIds.partnerId && npc.familyIds.partnerId !== 'player');
  const playerCommitted = state.npcs.some((n) => n.alive && n.relationTag === 'Spouse' && n.id !== npc.id);
  const compatible = isOrientationCompatible(npc, state.player.gender, state.seed);
  if (!compatible || npcCommitted || playerCommitted) {
    // Stay strictly platonic / silent
    return;
  }

  const compat = computeCompatibility(state, npc);
  // Friendship & shared time gate: gratitude alone NEVER jumps straight to love!
  if (b.sharedTimeCount < 3 || npc.trust < 26 || npc.relationship < 32 || compat < 45) return;

  const sparkGain = Math.max(2, Math.round((b.gratitude * 0.08 + compat * 0.08) * (b.reactionStyle === 'suspicious' ? 0.65 : 1)));
  b.romanticSpark = clamp(b.romanticSpark + sparkGain, 0, 100);

  if (b.romanceStage === 'none' && b.romanticSpark >= 34 && b.sharedTimeCount >= 4) {
    if (b.reactionStyle === 'shy' || b.reactionStyle === 'suspicious') {
      b.romanceStage = 'hint';
      recordRelationshipEvent(state, npc, 'Quiet Feelings', `${shortNpcName(npc.name)} lingered a little longer, hinting at warmer feelings.`, {
        romance: sparkGain,
      });
    } else if (b.romanticSpark >= 46) {
      b.romanceStage = 'letter';
      const realm = ensureRealmState(state);
      if (!realm.loveLetters.some((l) => l.senderId === npc.id)) {
        const letter: LoveLetter = {
          id: `ll_grat_${npc.id}_${state.day}`,
          senderId: npc.id,
          senderName: npc.name,
          senderRace: npc.race,
          senderJob: npc.title ?? npc.job,
          personality: npc.personality[0] ?? 'Warm',
          daySent: state.day,
          text: `You stood beside me without asking for anything in return. Over these past seasons, gratitude has quietly grown into something deeper — would you walk beside me more closely?`,
          status: 'unread',
        };
        realm.loveLetters.unshift(letter);
      }
      recordRelationshipEvent(state, npc, 'Sent Love Letter', `${shortNpcName(npc.name)} wrote a sincere letter confessing growing affection.`, {
        romance: sparkGain,
      });
    }
  } else if (b.romanceStage === 'hint' && b.romanticSpark >= 56 && npc.trust >= 38) {
    b.romanceStage = 'confessed';
    recordRelationshipEvent(state, npc, 'Heartfelt Confession', `${shortNpcName(npc.name)} gathered courage and confessed deep feelings for you.`, {
      romance: sparkGain,
    });
  }
}

export function helpNpc(
  state: GameState,
  npcId: string,
  helpKind: HelpKind,
  level: 'modest' | 'sacrifice' = 'modest',
  ulteriorMotive = false,
): GratitudeActionResult {
  const npc = state.npcs.find((n) => n.id === npcId && n.alive);
  if (!npc) return { ok: false, message: 'Resident not found.' };
  const b = ensureNpcBonding(npc, state.seed, state.day, state.year);

  const isSacrifice = level === 'sacrifice';
  // 1. Validate and deduct genuine player cost
  if (helpKind === 'money') {
    const cost = isSacrifice ? Math.max(45, Math.round(state.player.gold * 0.4)) : 15;
    if (state.player.gold < cost) return { ok: false, message: `Need ${cost}g to help with money.` };
    state.player.gold -= cost;
    if (npc.sim) npc.sim.gold += cost;
    if (npc.debt > 0) npc.debt = Math.max(0, npc.debt - cost);
  } else if (helpKind === 'food') {
    const foodCount = isSacrifice ? 3 : 1;
    const foodIds = ['oat_loaf', 'honey_trout', 'herb_broth', 'ration', 'saffron_tart', 'berry_cake', 'meat_pie', 'ember_stew', 'kelp_chowder', 'venison_stew'];
    const foodId = foodIds.find((id) => (state.player.inventory[id] ?? 0) >= foodCount);
    const fallbackGold = isSacrifice ? 24 : 8;
    if (foodId) {
      state.player.inventory[foodId] = Math.max(0, (state.player.inventory[foodId] ?? 0) - foodCount);
    } else if (state.player.gold >= fallbackGold) {
      state.player.gold -= fallbackGold;
    } else {
      return { ok: false, message: `Need food in your pack or ${fallbackGold}g to share a meal.` };
    }
    if (isSacrifice) state.player.hunger = clamp(state.player.hunger + 10, 0, 100);
    if (npc.sim) npc.sim.needs.hunger = clamp(npc.sim.needs.hunger - (isSacrifice ? 38 : 22), 0, 100);
  } else if (helpKind === 'healing') {
    const healId = ['herbal_salve', 'herb_broth', 'bandage_roll', 'calm_tonic'].find((id) => (state.player.inventory[id] ?? 0) >= 1);
    if (isSacrifice) {
      if (state.player.health <= 25 || state.player.fatigue >= 85) return { ok: false, message: 'Too injured or exhausted for a taxing healing sacrifice.' };
      state.player.health = clamp(state.player.health - 12, 10, 100);
      state.player.fatigue = clamp(state.player.fatigue + 14, 0, 100);
    } else if (healId) {
      state.player.inventory[healId] = Math.max(0, (state.player.inventory[healId] ?? 0) - 1);
    } else if (state.player.gold >= 14) {
      state.player.gold -= 14;
    } else {
      return { ok: false, message: 'Need herbal medicine or 14g for clinic supplies.' };
    }
    if (npc.sim) {
      npc.sim.illness = null;
      npc.sim.illnessDays = 0;
      npc.sim.needs.health = clamp(npc.sim.needs.health + (isSacrifice ? 32 : 20), 0, 100);
    }
  } else if (helpKind === 'work') {
    const fatCost = isSacrifice ? 28 : 14;
    if (state.player.fatigue + fatCost > 100) return { ok: false, message: 'Too exhausted to work extra hours right now.' };
    state.player.fatigue = clamp(state.player.fatigue + fatCost, 0, 100);
    if (isSacrifice) state.hour = Math.min(22, state.hour + 2);
    if (npc.sim) {
      npc.sim.gold += isSacrifice ? 18 : 10;
      npc.sim.needs.energy = clamp(npc.sim.needs.energy + 12, 0, 100);
    }
  } else if (helpKind === 'rescue') {
    const hpCost = isSacrifice ? 22 : 12;
    const fatCost = isSacrifice ? 24 : 14;
    if (state.player.health <= hpCost + 5) return { ok: false, message: 'Too wounded to step into danger for a rescue.' };
    state.player.health = clamp(state.player.health - hpCost, 1, 100);
    state.player.fatigue = clamp(state.player.fatigue + fatCost, 0, 100);
    if (npc.sim) {
      npc.sim.needs.safety = clamp(npc.sim.needs.safety + 34, 0, 100);
    }
  } else {
    // listening
    const fatCost = isSacrifice ? 14 : 6;
    if (state.player.fatigue + fatCost > 100) return { ok: false, message: 'Too tired to listen patiently right now.' };
    state.player.fatigue = clamp(state.player.fatigue + fatCost, 0, 100);
    if (isSacrifice) state.hour = Math.min(22, state.hour + 1);
    if (npc.sim && npc.sim.grievingDays > 0) npc.sim.grievingDays = Math.max(0, npc.sim.grievingDays - 2);
    npc.mood = clamp(npc.mood + (isSacrifice ? 14 : 8), 0, 100);
  }

  // 2. Repeating same gift matters less; bigger sacrifices matter more!
  const priorSame = b.helpCounts[helpKind] ?? 0;
  const repeatPenalty = Math.max(0.22, 1 / (1 + priorSame * 0.6));
  const consecutivePenalty = b.lastHelpKind === helpKind && state.day - b.lastHelpDay <= 2 ? 0.68 : 1;
  const sacrificeMult = isSacrifice ? 1.85 : 1.0;
  const effectiveMult = sacrificeMult * repeatPenalty * consecutivePenalty;

  const prevHelpDay = b.lastHelpDay;
  b.helpCounts[helpKind] = priorSame + 1;
  b.lastHelpKind = helpKind;
  b.lastHelpDay = state.day;
  b.sharedTimeCount += 1;

  // Check if player is helping purely to win affection (explicit flag or rapid same-day gift/money spam toward eligible adult!)
  if (ulteriorMotive || (state.day === prevHelpDay && (helpKind === 'money' || helpKind === 'food') && priorSame >= 2 && canRomanceNpc(state.player.age, npc.age) && npc.trust < 42)) {
    b.flatteryCount += 1;
  }

  // 3. Personality reaction!
  let bondDelta = Math.round(10 * effectiveMult);
  let trustDelta = Math.round(6 * effectiveMult);
  let gratDelta = Math.round(14 * effectiveMult);
  let romDelta = 0;
  let reaction = '';

  // Ulterior motive detected -> lose trust!
  if (ulteriorMotive || b.flatteryCount >= 2) {
    trustDelta = -10;
    bondDelta = -3;
    gratDelta = 0;
    romDelta = -8;
    b.romanticSpark = clamp(b.romanticSpark - 8, 0, 100);
    reaction = `${shortNpcName(npc.name)} narrows their eyes: "You aren't helping because you care — you're trying to buy my affection." (-10 Trust!)`;
  } else if (b.reactionStyle === 'proud' && helpKind === 'money' && npc.trust < 25 && !isSacrifice) {
    // Too proud to accept charity! Refund gold!
    state.player.gold += 15;
    if (npc.sim) npc.sim.gold = Math.max(0, npc.sim.gold - 15);
    bondDelta = -2;
    trustDelta = 1;
    gratDelta = 0;
    reaction = `${shortNpcName(npc.name)} pushes your coin back: "Keep your charity. I earn my own bread." (Too proud to accept!)`;
  } else if (b.reactionStyle === 'exploitative' && (helpKind === 'money' || helpKind === 'food')) {
    trustDelta = priorSame >= 1 ? -2 : 1;
    bondDelta = 2;
    gratDelta = 2;
    reaction = `${shortNpcName(npc.name)} pockets it smoothly with a hollow grin: "Why stop there? Surely you can spare more tomorrow." (Taking advantage!)`;
  } else if (b.reactionStyle === 'suspicious') {
    trustDelta = npc.trust < 22 ? Math.max(1, Math.round(trustDelta * 0.4)) : trustDelta;
    gratDelta = Math.round(gratDelta * 0.85);
    reaction = npc.trust < 22
      ? `${shortNpcName(npc.name)} accepts warily: "What angle are you playing at? ...Though I suppose it helps."`
      : `${shortNpcName(npc.name)} nods quietly: "I doubted you at first, but your deeds hold up."`;
  } else if (b.reactionStyle === 'shy') {
    if (helpKind === 'listening') {
      bondDelta += 4;
      trustDelta += 4;
    }
    reaction = `${shortNpcName(npc.name)} looks down shyly: "You really didn't have to... thank you quietly from the heart."`;
  } else {
    // Grateful
    bondDelta += 2;
    gratDelta += 4;
    reaction = isSacrifice
      ? `${shortNpcName(npc.name)} clasps your hands, deeply moved: "You gave up so much for me! I will never forget this sacrifice."`
      : `${shortNpcName(npc.name)} smiles warmly: "Bless you — kindness like this keeps our village alive."`;
  }

  npc.relationship = clamp(npc.relationship + bondDelta, -100, 100);
  npc.trust = clamp(npc.trust + trustDelta, 0, 100);
  b.gratitude = clamp(b.gratitude + gratDelta, 0, 100);

  if (b.gratitude >= 25) b.discountPercent = clamp(Math.floor(b.gratitude / 4), 10, 25);
  if (b.gratitude >= 30) b.favorReady = true;

  if (priorSame >= 2 && trustDelta > 0) {
    reaction += ' (Repeated gifts carry less weight than varied deeds or true sacrifice.)';
  }

  const label = `${HELP_LABELS[helpKind]}${isSacrifice ? ' (Sacrifice)' : ''}`;
  const famNotified = propagateHelpToFamily(state, npc, label, trustDelta, bondDelta);
  if (famNotified > 0) {
    reaction += ` (${famNotified} family member${famNotified > 1 ? 's' : ''} heard of your kindness!)`;
  }

  npc.memories.unshift({ day: state.day, text: `${label}`, delta: bondDelta });
  npc.memories = npc.memories.slice(0, 8);
  recordRelationshipEvent(state, npc, label, reaction, {
    bond: bondDelta,
    trust: trustDelta,
    gratitude: gratDelta,
    romance: romDelta,
  });

  // Check gradual growth from gratitude to love (adults only!)
  evaluateGratitudeToLove(state, npc);

  if (npc.relationship >= 30 && npc.relationTag === 'Acquaintance') npc.relationTag = 'Friend';
  return { ok: true, message: reaction, reaction };
}

export function claimGratitudeFavor(
  state: GameState,
  npcId: string,
  favorKind: 'return_favor' | 'defend_name' | 'share_info',
): GratitudeActionResult {
  const npc = state.npcs.find((n) => n.id === npcId && n.alive);
  if (!npc) return { ok: false, message: 'Resident not found.' };
  const b = ensureNpcBonding(npc, state.seed, state.day, state.year);
  if (!b.favorReady || b.gratitude < 30) {
    return { ok: false, message: `${shortNpcName(npc.name)} doesn't feel deeply indebted enough for a favor yet (Need Gratitude 30+).` };
  }

  b.gratitude = clamp(b.gratitude - 16, 0, 100);
  b.favorReady = b.gratitude >= 30;

  if (favorKind === 'return_favor') {
    const gift = 20 + Math.round(npc.trust * 0.25);
    state.player.gold += gift;
    state.player.happiness = clamp(state.player.happiness + 8, 0, 100);
    const msg = `${shortNpcName(npc.name)} repaid your past help with ${gift}g and warm bread!`;
    recordRelationshipEvent(state, npc, 'Returned Favor', msg, { gratitude: -16, trust: 2 });
    return { ok: true, message: msg };
  }

  if (favorKind === 'defend_name') {
    state.player.reputation = clamp(state.player.reputation + 8, -100, 100);
    if (state.player.wantedLevel > 0) state.player.wantedLevel = Math.max(0, state.player.wantedLevel - 1);
    const msg = `${shortNpcName(npc.name)} publicly defended your good name against rumors (+8 Rep)!`;
    state.gossipFeed.unshift(`${npc.name} spoke up warmly in the square defending ${state.player.name}.`);
    state.gossipFeed = state.gossipFeed.slice(0, 12);
    recordRelationshipEvent(state, npc, 'Defended Your Name', msg, { gratitude: -16, trust: 4 });
    return { ok: true, message: msg };
  }

  // share_info
  const tip = `${npc.name}: "${npc.secret}"`;
  if (!state.player.discoveredSecrets.includes(tip)) {
    state.player.discoveredSecrets.push(tip);
  }
  const sim = state.regionalSims?.[npc.region] ?? state.heartlandSim;
  const marketTip = sim ? `Bread in ${npc.region.replace('_', ' ')} trades at ${sim.prices.oat_loaf}g; crime ${Math.round(sim.crimeRate)}%.` : '';
  const msg = `${shortNpcName(npc.name)} shared quiet intel: "${npc.secret}" ${marketTip}`;
  recordRelationshipEvent(state, npc, 'Shared Information', msg, { gratitude: -16, trust: 3 });
  return { ok: true, message: msg };
}

export function respondToNpcRomance(
  state: GameState,
  npcId: string,
  choice: 'accept' | 'decline' | 'stay_friends',
): GratitudeActionResult {
  const npc = state.npcs.find((n) => n.id === npcId && n.alive);
  if (!npc) return { ok: false, message: 'Resident not found.' };
  const b = ensureNpcBonding(npc, state.seed, state.day, state.year);
  if (!canRomanceNpc(state.player.age, npc.age)) {
    return { ok: false, message: 'Romance is strictly for adults (18+).' };
  }

  if (choice === 'accept') {
    b.romanceStage = 'partner';
    npc.relationTag = 'Partner';
    npc.relationship = clamp(npc.relationship + 16, -100, 100);
    npc.trust = clamp(npc.trust + 10, 0, 100);
    const msg = `You accepted ${shortNpcName(npc.name)}'s feelings. You are now devoted partners (+16 Bond, +10 Trust).`;
    recordRelationshipEvent(state, npc, 'Accepted Love', msg, { bond: 16, trust: 10, romance: 15 });
    return { ok: true, message: msg };
  }

  if (choice === 'decline') {
    b.romanceStage = 'declined';
    b.romanticSpark = Math.max(0, b.romanticSpark - 25);
    npc.relationship = clamp(npc.relationship - 4, -100, 100);
    const msg = `You gently declined ${shortNpcName(npc.name)}. They hurt briefly, but respect your honesty.`;
    recordRelationshipEvent(state, npc, 'Declined Kindly', msg, { bond: -4, trust: 2, romance: -25 });
    return { ok: true, message: msg };
  }

  b.romanceStage = 'friends_only';
  b.romanticSpark = 15;
  npc.relationTag = 'Friend';
  npc.relationship = clamp(npc.relationship + 4, -100, 100);
  npc.trust = clamp(npc.trust + 6, 0, 100);
  const msg = `You chose to stay trusted friends with ${shortNpcName(npc.name)} (+4 Bond, +6 Trust).`;
  recordRelationshipEvent(state, npc, 'Chose Friendship', msg, { bond: 4, trust: 6, romance: -20 });
  return { ok: true, message: msg };
}

export function getRegionGratitudeDiscount(state: GameState, regionId: RegionId): { percent: number; sponsorName: string | null } {
  let best = 0;
  let sponsor: string | null = null;
  for (const n of state.npcs) {
    if (!n.alive || n.region !== regionId || !n.bonding) continue;
    if (n.bonding.discountPercent > best) {
      best = n.bonding.discountPercent;
      sponsor = n.name;
    }
  }
  return { percent: best, sponsorName: sponsor };
}

export function tryGratitudeCombatRescue(state: GameState): { rescued: boolean; rescuerName?: string } {
  const rescuer = state.npcs.find(
    (n) =>
      n.alive &&
      n.bonding &&
      !n.bonding.rescueUsed &&
      n.bonding.gratitude >= 40 &&
      (n.id === state.player.companionId || n.region === state.player.region),
  );
  if (!rescuer || !rescuer.bonding) return { rescued: false };
  rescuer.bonding.rescueUsed = true;
  rescuer.bonding.gratitude = clamp(rescuer.bonding.gratitude - 25, 0, 100);
  state.player.health = 24;
  state.deathCause = null;
  recordRelationshipEvent(
    state,
    rescuer,
    'Rescued You in Combat',
    `${shortNpcName(rescuer.name)} remembered your past help, pulled you clear from fatal danger, and bandaged your wounds!`,
    { bond: 14, trust: 10, gratitude: -25 },
  );
  return { rescued: true, rescuerName: rescuer.name };
}
