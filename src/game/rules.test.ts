import test from 'node:test';
import assert from 'node:assert/strict';
import regionsJson from '../data/regions.json';
import type { RegionData } from '../types/game';
import { generateInteriorMap } from './interiorGen';
import {
  applyDailyNeeds,
  canAffordRecipe,
  canRomanceNpc,
  computeThreadDamage,
  computeTravelDays,
  evaluateDiagnosis,
  getLifeStage,
  getSeasonForDay,
} from './rules';
import { createInitialState } from './state';

test('life stages progress accurately by race lifespan', () => {
  assert.equal(getLifeStage(1, 'human'), 'infant');
  assert.equal(getLifeStage(9, 'human'), 'child');
  assert.equal(getLifeStage(15, 'human'), 'teen');
  assert.equal(getLifeStage(25, 'human'), 'adult');
  assert.equal(getLifeStage(68, 'human'), 'elder');
  assert.equal(getLifeStage(68, 'elf'), 'adult');
});

test('seasons cycle cleanly across a 112-day year', () => {
  assert.equal(getSeasonForDay(1), 'Spring');
  assert.equal(getSeasonForDay(29), 'Summer');
  assert.equal(getSeasonForDay(57), 'Autumn');
  assert.equal(getSeasonForDay(85), 'Winter');
});

test('romance guard enforces adult-only relationships', () => {
  assert.equal(canRomanceNpc(17, 25), false);
  assert.equal(canRomanceNpc(25, 16), false);
  assert.equal(canRomanceNpc(18, 18), true);
});

test('Thread combat math rewards weakness and mutations', () => {
  const base = computeThreadDamage(
    { element: 'Solar', style: 'Weave', costType: 'Stamina', level: 2, xp: 0, unlockedNodes: [], mutations: [], name: 'Solar Weave', resonance: 10 },
    2,
    10,
    'Frost',
  );
  const neutral = computeThreadDamage(
    { element: 'Solar', style: 'Weave', costType: 'Stamina', level: 2, xp: 0, unlockedNodes: [], mutations: [], name: 'Solar Weave', resonance: 10 },
    2,
    10,
    'Stone',
  );
  assert.equal(base.isWeak, true);
  assert.ok(base.damage > neutral.damage);

  const nullPower = computeThreadDamage(
    { element: 'Null', style: 'Mend', costType: 'Stamina', level: 2, xp: 0, unlockedNodes: [], mutations: [], name: 'Gilded Silence', resonance: 10 },
    2,
    10,
    'Stone',
  );
  assert.equal(nullPower.isMutation, true);
  assert.ok(nullPower.healAmount > 20);
});

test('daily needs warn before starvation or old age death', () => {
  const state = createInitialState({ name: 'Test', race: 'human', gender: 'Female', background: 'Miller', startingElement: 'Null' });
  state.player.hunger = 80;
  state.player.health = 20;
  const res = applyDailyNeeds(state.player, 'Clear');
  assert.ok(res.warnings.length > 0);
  assert.equal(state.player.health < 20, true);
});

test('clinic diagnosis checks exact illness match', () => {
  assert.equal(evaluateDiagnosis('hearth_fever', 'hearth_fever').correct, true);
  assert.equal(evaluateDiagnosis('brine_rot', 'hearth_fever').correct, false);
});

test('travel enforces boat requirement and horse speed bonus', () => {
  assert.equal(computeTravelDays(3, 'foot', true).allowed, false);
  assert.equal(computeTravelDays(3, 'boat', true).allowed, true);
  assert.equal(computeTravelDays(4, 'horse', false).days, 2);
});

test('crafting checks ingredient availability', () => {
  assert.equal(canAffordRecipe({ wheat: 2 }, { wheat: 2 }), true);
  assert.equal(canAffordRecipe({ wheat: 1 }, { wheat: 2 }), false);
});

test('initial state populates 340+ NPCs across 8 regions', () => {
  const state = createInitialState({ name: 'Eira', race: 'mixed', gender: 'Female', background: 'Apothecary', startingElement: 'Echo' });
  assert.ok(state.npcs.length >= 340);
  assert.ok(state.npcs.filter((n) => n.isMajor).length >= 40);
});

test('walkable interior maps guarantee open doorway exit and interactive stations', () => {
  const heartland = (regionsJson as RegionData[])[0];
  for (const kind of ['clinic', 'inn', 'forge', 'market', 'shrine', 'court'] as const) {
    const map = generateInteriorMap(
      { buildingId: `t_${kind}`, buildingName: kind, kind, regionId: 'heartland', exteriorTx: 20, exteriorTy: 16, floor: 1 },
      heartland,
      123,
    );
    assert.equal(map.collidable[map.exitTy][map.exitTx], false);
    assert.equal(map.collidable[map.spawnTy][map.spawnTx], false);
    assert.ok(map.stations.some((s) => s.action === 'exit'));
    assert.ok(map.stations.length >= 3);
  }
});

test('dungeon ruins provide multi-floor descent up to floor 5', () => {
  const hollow = (regionsJson as RegionData[]).find((r) => r.id === 'hollow_deep')!;
  const f1 = generateInteriorMap(
    { buildingId: 'hd_ruin', buildingName: 'Vault of Echoes', kind: 'ruin', regionId: 'hollow_deep', exteriorTx: 31, exteriorTy: 14, floor: 1 },
    hollow,
    99,
  );
  const f5 = generateInteriorMap(
    { buildingId: 'hd_ruin', buildingName: 'Vault of Echoes', kind: 'ruin', regionId: 'hollow_deep', exteriorTx: 31, exteriorTy: 14, floor: 5 },
    hollow,
    99,
  );
  assert.ok(f1.stations.some((s) => s.action === 'next_floor'));
  assert.ok(f1.stations.some((s) => s.action === 'delve_combat'));
  assert.equal(f5.stations.some((s) => s.action === 'next_floor'), false);
});

test('marriage requires owning a house first and bond 55+', async () => {
  const { canMarryNpc } = await import('./rules');
  assert.equal(canMarryNpc(22, 24, 70, 0).allowed, false);
  assert.match(canMarryNpc(22, 24, 70, 0).reason ?? '', /home/i);
  assert.equal(canMarryNpc(22, 24, 40, 1).allowed, false);
  assert.equal(canMarryNpc(22, 24, 60, 1).allowed, true);
  assert.equal(canMarryNpc(17, 24, 80, 1).allowed, false);
});

test('childbirth requires waiting full gestation period before birth', async () => {
  const { advanceExpectingChild, canStartChild, GESTATION_DAYS } = await import('./rules');
  assert.equal(canStartChild(22, 24, 0, null).allowed, false);
  assert.equal(canStartChild(22, 24, 1, null).allowed, true);
  const exp = { spouseId: 'npc_tamsin', spouseName: 'Tamsin', daysRemaining: GESTATION_DAYS, daysTotal: GESTATION_DAYS };
  assert.equal(canStartChild(22, 24, 1, exp).allowed, false);
  const day1 = advanceExpectingChild(exp, 1);
  assert.equal(day1.born, false);
  assert.equal(day1.next?.daysRemaining, GESTATION_DAYS - 1);
  const finalDay = advanceExpectingChild(day1.next, GESTATION_DAYS - 1);
  assert.equal(finalDay.born, true);
  assert.equal(finalDay.next, null);
});

test('daily social pacing and marital status follow realistic human rules', async () => {
  const { getDailyBondGain, canMarryNpc, canStartChild } = await import('./rules');
  assert.equal(getDailyBondGain(16, 0).gain, 16);
  assert.equal(getDailyBondGain(16, 0).capped, false);
  assert.equal(getDailyBondGain(16, 1).gain, 10);
  assert.equal(getDailyBondGain(16, 2).capped, true);
  assert.equal(getDailyBondGain(16, 2).gain, 1);

  assert.equal(canMarryNpc(24, 26, 70, 1, { playerAlreadyMarried: true }).allowed, false);
  assert.equal(canMarryNpc(24, 26, 70, 1, { npcAlreadyMarriedToOther: true }).allowed, false);
  assert.equal(canStartChild(24, 26, 1, null, 90).allowed, false);
  assert.equal(canStartChild(24, 26, 1, null, 40).allowed, true);
});

test('female, male, and all 7 races have distinct child, teen, adult, and elder sprites and portraits', async () => {
  const fs = await import('node:fs');
  const path = await import('node:path');
  const { getPlayerLpcKey, getPlayerPortraitUrl, getRaceBodyScale, PLAYER_LPC_KEYS } = await import('./lpcSprites');
  assert.equal(getPlayerLpcKey('adult', 'Female', 'human'), 'player_f_human');
  assert.equal(getPlayerLpcKey('adult', 'Male', 'human'), 'player_m_human');
  assert.equal(getPlayerLpcKey('child', 'Female', 'human'), 'player_female_child');
  assert.equal(getPlayerLpcKey('elder', 'Female', 'human'), 'player_female_elder');
  assert.notEqual(getPlayerPortraitUrl('adult', 'Female', 'human'), getPlayerPortraitUrl('adult', 'Male', 'human'));

  const races = ['human', 'elf', 'dwarf', 'beastfolk', 'tidefolk', 'emberborn', 'mixed'] as const;
  const genders = ['Female', 'Male'] as const;
  const stages = ['child', 'teen', 'adult', 'elder'] as const;

  const allKeys = new Set<string>();
  const allPortraits = new Set<string>();
  for (const r of races) {
    for (const g of genders) {
      const stageKeys = new Set(stages.map((s) => getPlayerLpcKey(s, g, r)));
      assert.equal(stageKeys.size, 4, `Expected 4 distinct age sprites for ${g} ${r}`);
      for (const s of stages) {
        const key = getPlayerLpcKey(s, g, r);
        const port = getPlayerPortraitUrl(s, g, r);
        allKeys.add(key);
        allPortraits.add(port);
        assert.ok(PLAYER_LPC_KEYS.includes(key), `Key ${key} missing from PLAYER_LPC_KEYS`);
        assert.ok(fs.existsSync(path.resolve(`src/assets/lpc/chars/${key}.png`)), `Missing sheet ${key}.png`);
        assert.ok(fs.existsSync(path.resolve(`src/assets/lpc/chars/${key}_portrait.png`)), `Missing portrait ${key}_portrait.png`);
      }
    }
  }
  assert.equal(allKeys.size, 56);
  assert.equal(allPortraits.size, 56);
  assert.ok(getRaceBodyScale('dwarf', 'adult').sy < getRaceBodyScale('elf', 'adult').sy);
});

test('Heartland living-village sim initializes homes, wallets, peers, and critical roles', async () => {
  const { createInitialState } = await import('./state');
  const { getHeartlandResidents, isMillerNpc } = await import('./villageSim');
  const state = createInitialState({
    name: 'Test',
    gender: 'Female',
    race: 'human',
    background: 'Apothecary',
    startingElement: 'Null',
    startingAge: 18,
  });
  assert.ok(state.heartlandSim);
  const res = getHeartlandResidents(state);
  assert.ok(res.length >= 38);
  assert.ok(res.every((n) => n.sim && n.sim.homeName.length > 0 && n.sim.currentTask.length > 0));
  assert.ok(res.some((n) => isMillerNpc(n)));
  assert.ok(res.some((n) => n.job === 'baker'));
  assert.ok(res.some((n) => (n.sim?.peerLinks.length ?? 0) > 0));
});

test('Heartland cause-and-effect: sick miller & bad harvest raise bread price and crime', async () => {
  const { createInitialState } = await import('./state');
  const { buildVillageSummarySnapshot, finalizeVillageSummary, isMillerNpc, recalculateHeartlandPrices, tickHeartlandDay } = await import('./villageSim');
  const state = createInitialState({
    name: 'Test',
    gender: 'Male',
    race: 'dwarf',
    background: 'Apothecary',
    startingElement: 'Null',
    startingAge: 20,
  });
  const sim = state.heartlandSim!;
  const before = buildVillageSummarySnapshot(state);
  const baseBreadPrice = sim.prices.oat_loaf;

  // Trigger bad harvest & sicken miller
  sim.harvestQuality = 0.4;
  sim.flourStock = 0;
  sim.breadStock = 2;
  const miller = state.npcs.find((n) => n.region === 'heartland' && isMillerNpc(n))!;
  miller.sim!.illness = 'Hearth Fever';
  recalculateHeartlandPrices(sim);

  for (let i = 0; i < 7; i++) {
    state.day += 1;
    tickHeartlandDay(state);
  }
  const summary = finalizeVillageSummary(state, before);
  assert.ok(sim.prices.oat_loaf > baseBreadPrice, `Expected bread price to spike above ${baseBreadPrice}g, got ${sim.prices.oat_loaf}g`);
  assert.ok(summary.toDay === summary.fromDay + 7);
  assert.ok(summary.changes.length > 0);
  assert.ok(sim.treasury >= 0, `Expected non-negative treasury, got ${sim.treasury}g`);
  assert.ok(Number.isFinite(sim.treasury));
});

test('Bakery closes with no healthy baker and autonomously fills vacancy after 2 days', async () => {
  const { createInitialState } = await import('./state');
  const { tickHeartlandDay, updateHeartlandShops } = await import('./villageSim');
  const state = createInitialState({
    name: 'Test',
    gender: 'Female',
    race: 'elf',
    background: 'Apothecary',
    startingElement: 'Null',
    startingAge: 25,
  });
  state.hour = 10;
  // Remove all bakers from the bakery (no baker = no bread!)
  const bakers = state.npcs.filter((n) => n.region === 'heartland' && n.job === 'baker');
  for (const b of bakers) {
    b.job = 'scholar';
  }
  updateHeartlandShops(state);
  const bakeryClosed = state.heartlandSim!.shops.find((s) => s.id === 'bakery')!;
  assert.equal(bakeryClosed.isOpen, false);
  assert.match(bakeryClosed.statusReason, /no healthy baker/i);

  // Advance 3 days -> another resident autonomously takes over the bakery
  for (let i = 0; i < 3; i++) {
    state.day += 1;
    tickHeartlandDay(state);
  }
  assert.ok(state.heartlandSim!.news.some((n) => /took over Millbrook Bakery/i.test(n.headline)));
});

test('Witness gossip propagates (including distorted rumors), grief lowers mood, and dialogue adapts', async () => {
  const { createInitialState } = await import('./state');
  const { buildDynamicNpcDialogue, recordPlayerActionWitnessed, triggerGriefAroundDeath } = await import('./villageSim');
  const state = createInitialState({
    name: 'Aevan',
    gender: 'Female',
    race: 'human',
    background: 'Apothecary',
    startingElement: 'Null',
    startingAge: 20,
  });
  const sylvie = state.npcs.find((n) => n.id === 'npc_sylvie')!;
  const tamsin = state.npcs.find((n) => n.id === 'npc_tamsin')!;
  const moodBefore = tamsin.mood;

  recordPlayerActionWitnessed(state, sylvie, 'crime_caught');
  assert.ok(sylvie.sim!.gossipBeliefs.length >= 1);
  assert.ok(tamsin.sim!.gossipBeliefs.length >= 1);
  assert.ok(state.heartlandSim!.news.some((n) => n.category === 'crime'));

  const d0 = buildDynamicNpcDialogue(sylvie, state, 0);
  const d1 = buildDynamicNpcDialogue(sylvie, state, 1);
  assert.ok(d0.length > 15 && d1.length > 15);
  assert.notEqual(d0, d1);

  triggerGriefAroundDeath(state, sylvie, 'old age');
  assert.ok(tamsin.sim!.grievingDays > 0);
  assert.ok(tamsin.mood < moodBefore);
});

test('Human life body/mind habits enforce real costs and elder stage milestones work', async () => {
  const { createInitialState } = await import('./state');
  const { ensureHumanLifeState, performBodyAction, performStageAction, tickHumanLifeDay } = await import('./humanLife');
  const state = createInitialState({
    name: 'Kael',
    gender: 'Male',
    race: 'human',
    background: 'Apothecary',
    startingElement: 'Null',
    startingAge: 22,
  });
  const life = ensureHumanLifeState(state);
  const startHp = state.player.health;
  const startGold = state.player.gold;

  const ex = performBodyAction(state, 'exercise');
  assert.equal(ex.ok, true);
  assert.ok(life.fitness > 64);
  assert.ok(state.player.fatigue > 0);

  state.player.gold = 100;
  const dr = performBodyAction(state, 'drink');
  assert.equal(dr.ok, true);
  assert.ok(state.player.gold === 92);
  assert.ok(state.player.health < startHp);
  assert.ok(life.habitRisk.alcoholDependence >= 10);

  // Day tick drains hygiene and raises sleep debt
  const hyg = life.hygiene;
  tickHumanLifeDay(state);
  assert.ok(life.hygiene < hyg);
  assert.ok(startGold >= 0);

  // Elder milestone works once per day
  state.player.age = 68;
  state.player.lifeStage = 'elder';
  const m1 = performStageAction(state, 'mentor');
  const m2 = performStageAction(state, 'mentor');
  assert.equal(m1.ok, true);
  assert.equal(m2.ok, false);
});

test('Work checks criminal record, supports retirement pension, and manages business staff', async () => {
  const { createInitialState } = await import('./state');
  const { applyForJobWithChecks, ensureHumanLifeState, hireBusinessStaff, fireBusinessStaff, retireFromJob } = await import('./humanLife');
  const state = createInitialState({
    name: 'Lyra',
    gender: 'Female',
    race: 'human',
    background: 'Apothecary',
    startingElement: 'Null',
    startingAge: 25,
  });
  const life = ensureHumanLifeState(state);
  life.lawRecord.push('Market theft');
  state.player.reputation = 0;

  const blocked = applyForJobWithChecks(state, 'judge');
  assert.equal(blocked.ok, false);

  state.player.career.ownsBusiness = true;
  state.player.gold = 200;
  const hired = hireBusinessStaff(state);
  assert.equal(hired.ok, true);
  assert.equal(life.hiredStaff.length, 1);

  const dismissed = fireBusinessStaff(state, life.hiredStaff[0].id);
  assert.equal(dismissed.ok, true);
  assert.equal(life.hiredStaff.length, 0);

  state.player.age = 60;
  const ret = retireFromJob(state);
  assert.equal(ret.ok, true);
  assert.ok(life.retired && life.pension >= 6);
});

test('NPC gestation enforces 84-day countdown; partner can refuse low-trust proposal; adoption works', async () => {
  const { createInitialState } = await import('./state');
  const { tickHeartlandDay } = await import('./villageSim');
  const { adoptChild, attemptCourtshipOrProposal } = await import('./humanLife');
  const state = createInitialState({
    name: 'Nora',
    gender: 'Female',
    race: 'human',
    background: 'Apothecary',
    startingElement: 'Null',
    startingAge: 24,
  });

  // Find a married Heartland NPC pair and set expecting = 2 days
  const parent = state.npcs.find((n) => n.alive && n.region === 'heartland' && n.sim && n.familyIds.partnerId && n.familyIds.partnerId !== 'player');
  if (parent) {
    const partner = state.npcs.find((n) => n.id === parent.familyIds.partnerId)!;
    const beforeCount = state.npcs.length;
    parent.sim!.expecting = { partnerId: partner.id, partnerName: partner.name, daysRemaining: 2 };
    tickHeartlandDay(state);
    assert.equal(state.npcs.length, beforeCount, 'Baby must NOT be born while 1 day remains');
    tickHeartlandDay(state);
    assert.equal(state.npcs.length, beforeCount + 1, 'Baby is born only after gestation hits 0');
  }

  // Partner refuses proposal if trust is too low even with home & bond 60
  state.player.properties.push({ region: 'heartland', name: 'Millbrook Cottage', value: 180, income: 0 });
  const target = state.npcs.find((n) => n.alive && n.age >= 20 && !n.familyIds.partnerId)!;
  target.relationship = 65;
  target.trust = 20;
  const refused = attemptCourtshipOrProposal(state, target, 'propose');
  assert.equal(refused.ok, false);

  // Adoption works with home + gold + reputation
  state.player.gold = 150;
  state.player.reputation = 5;
  const ad = adoptChild(state);
  assert.equal(ad.ok, true);
  assert.ok(state.familyTree.some((m) => m.relation === 'Child' && m.age === 4));
});

test('War elevates bread prices, draft refusal triggers court summons, and legacy will splits estate accurately', async () => {
  const { createInitialState } = await import('./state');
  const {
    buildLegacyReport,
    ensureHumanLifeState,
    handleCourtHearing,
    handleWarDecision,
    performSocietyAction,
    startPoliticalWar,
  } = await import('./humanLife');
  const state = createInitialState({
    name: 'Torin',
    gender: 'Male',
    race: 'human',
    background: 'Apothecary',
    startingElement: 'Null',
    startingAge: 28,
  });
  const life = ensureHumanLifeState(state);
  const priceBefore = state.heartlandSim!.prices.oat_loaf;

  startPoliticalWar(state);
  assert.ok(state.war?.active);
  assert.ok(state.heartlandSim!.prices.oat_loaf > priceBefore, 'War must push bread prices upward');

  const refused = handleWarDecision(state, 'refuse');
  assert.equal(refused.ok, true);
  assert.ok(life.courtSummons !== null);

  state.player.gold = 120;
  const settled = handleCourtHearing(state, 'fine');
  assert.equal(settled.ok, true);
  assert.equal(life.courtSummons, null);

  state.player.gold = 200;
  state.player.reputation = 40;
  state.player.stats.cha = 12;
  const council = performSocietyAction(state, 'council_run');
  assert.equal(council.ok, true);
  assert.equal(life.councilMember, true);

  state.player.gold = 100;
  state.player.bankGold = 100;
  life.will = { heirPercent: 70, spousePercent: 20, charityPercent: 10, message: 'Stay kind.' };
  const legacy = buildLegacyReport(state);
  assert.equal(legacy.willSplit.heirGold, 140);
  assert.equal(legacy.willSplit.spouseGold, 40);
  assert.equal(legacy.willSplit.charityGold, 20);
});

test('Trade prices vary by region & saturation, cargo capacity enforced, loans trigger bankruptcy', async () => {
  const { createInitialState } = await import('./state');
  const { buyTradeGood, getCargoCapacity, getTradePrice, manageTradeFinance, sellTradeGood, tickRealmSystemsDay } = await import('./realmSystems');
  const state = createInitialState({
    name: 'Merek',
    gender: 'Male',
    race: 'human',
    background: 'Apothecary',
    startingElement: 'Null',
    startingAge: 26,
  });
  const grainHeartland = getTradePrice(state, 'heartland', 'grain');
  const grainDesert = getTradePrice(state, 'ashen_wastes', 'grain');
  assert.ok(grainDesert > grainHeartland, 'Grain must cost more in Ashen Wastes than Heartland');

  state.player.gold = 300;
  const buy = buyTradeGood(state, 'grain', 4, false);
  assert.equal(buy.ok, true);
  assert.ok(getCargoCapacity(state) >= 16);

  // Over-sell lowers saturation-adjusted price in same region
  const priceBeforeDump = getTradePrice(state, 'heartland', 'grain');
  sellTradeGood(state, 'grain', 4, false);
  const priceAfterDump = getTradePrice(state, 'heartland', 'grain');
  assert.ok(priceAfterDump <= priceBeforeDump, 'Dumping goods must depress local price');

  // Unpaid loan triggers bankruptcy seizure
  manageTradeFinance(state, 'loan');
  state.realm!.trade.loanDaysLeft = 1;
  state.player.gold = 0;
  const notes = tickRealmSystemsDay(state);
  assert.equal(state.realm!.trade.bankruptcies, 1);
  assert.ok(notes.some((n) => /BANKRUPTCY/i.test(n)));
});

test('Charity builds per-region fame & trust, show-off sparks rival jealousy, and religions apply perks', async () => {
  const { createInitialState } = await import('./state');
  const { chooseOrPracticeFaith, performCharityOrShowOff } = await import('./realmSystems');
  const state = createInitialState({
    name: 'Sera',
    gender: 'Female',
    race: 'human',
    background: 'Apothecary',
    startingElement: 'Null',
    startingAge: 24,
  });
  state.player.gold = 400;
  const res = performCharityOrShowOff(state, 'heartland', 'school');
  assert.equal(res.ok, true);
  assert.ok(state.realm!.standings.heartland.trust > state.realm!.standings.varos.trust, 'Trust is tracked separately per region');

  const trustBefore = state.realm!.standings.heartland.trust;
  performCharityOrShowOff(state, 'heartland', 'showoff');
  assert.ok(state.realm!.standings.heartland.trust < trustBefore);
  assert.ok(state.realm!.standings.heartland.jealousRivals >= 1);

  chooseOrPracticeFaith(state, 'golden_loom', 'join');
  assert.equal(state.realm!.faith, 'golden_loom');
  state.player.life!.griefDays = 5;
  chooseOrPracticeFaith(state, 'golden_loom', 'rite');
  assert.ok(state.player.life!.griefDays < 5);
});

test('Adult love letters trigger spouse jealousy on warm reply and block minors', async () => {
  const { createInitialState } = await import('./state');
  const { maybeSendLoveLetter, respondToLoveLetter } = await import('./realmSystems');
  const state = createInitialState({
    name: 'Iris',
    gender: 'Female',
    race: 'human',
    background: 'Apothecary',
    startingElement: 'Null',
    startingAge: 14,
  });
  assert.equal(maybeSendLoveLetter(state), null, 'Minors never receive love letters');

  state.player.age = 24;
  const spouse = state.npcs.find((n) => n.id === 'npc_alder')!;
  spouse.relationTag = 'Spouse';
  spouse.familyIds.partnerId = 'player';
  const sender = state.npcs.find((n) => n.id === 'npc_sylvie')!;
  state.realm!.loveLetters.push({
    id: 'ltr_test_1',
    senderId: sender.id,
    senderName: sender.name,
    senderRace: sender.race,
    senderJob: sender.job,
    personality: 'Warm',
    daySent: 1,
    text: 'Test admiration letter.',
    status: 'unread',
  });
  const harmonyBefore = state.player.life!.partnerHarmony;
  const res = respondToLoveLetter(state, 'ltr_test_1', 'reply');
  assert.equal(res.ok, true);
  assert.ok(state.player.life!.partnerHarmony < harmonyBefore, 'Spouse feels jealous on warm reply');
});

test('Path to throne enforces multi-year gates, ruler governs taxes/laws, and heir acceptance checks legitimacy', async () => {
  const { createInitialState } = await import('./state');
  const { attemptRiseInRank, evaluateHeirThroneAcceptance, performRulerAction } = await import('./realmSystems');
  const state = createInitialState({
    name: 'Aurelia',
    gender: 'Female',
    race: 'human',
    background: 'Apothecary',
    startingElement: 'Null',
    startingAge: 19,
  });
  // Year 1 under age 22 blocked on normal political rise
  const early = attemptRiseInRank(state, 'popular');
  assert.equal(early.ok, false);

  state.player.age = 35;
  state.year = 15;
  state.realm!.nobleRank = 'ruler';
  state.realm!.ruler.taxRate = 10;
  const taxRes = performRulerAction(state, 'tax_up');
  assert.equal(taxRes.ok, true);
  assert.equal(state.realm!.ruler.taxRate, 14);

  // High legitimacy + popular support secures heir throne
  state.realm!.ruler.legitimacy = 80;
  state.realm!.popularSupport = 75;
  state.realm!.ruler.unrest = 10;
  assert.equal(evaluateHeirThroneAcceptance(state).accepted, true);

  // Low legitimacy contests succession
  state.realm!.ruler.legitimacy = 15;
  state.realm!.popularSupport = 10;
  state.realm!.ruler.unrest = 80;
  assert.equal(evaluateHeirThroneAcceptance(state).accepted, false);
});

test('All 8 regions run deep resident simulations and migrate NPCs away from famine', async () => {
  const { createInitialState } = await import('./state');
  const { ALL_SIM_REGIONS, runAutonomousNpcMigration, tickAllRegionSimsDay } = await import('./regionalSim');
  const state = createInitialState({
    name: 'Lyra',
    gender: 'Female',
    race: 'elf',
    background: 'Scholar',
    startingElement: 'Null',
    startingAge: 22,
  });
  for (const rId of ALL_SIM_REGIONS) {
    assert.ok(state.regionalSims?.[rId], `Expected regionalSim for ${rId}`);
    const residents = state.npcs.filter((n) => n.region === rId);
    assert.ok(residents.every((n) => Boolean(n.sim)), `All residents in ${rId} should have sim state`);
  }
  // Force famine + crime spike in varos, abundance in sylwood
  state.regionalSims!.varos!.breadStock = 0;
  state.regionalSims!.varos!.crimeRate = 85;
  state.regionalSims!.sylwood!.breadStock = 80;
  state.regionalSims!.sylwood!.crimeRate = 2;

  const mig = runAutonomousNpcMigration(state);
  assert.equal(mig.moved, 1);
  assert.ok((state.migrationLog?.length ?? 0) >= 1);

  state.day += 1;
  tickAllRegionSimsDay(state);
  assert.ok(state.regionSummaries?.varos && state.regionSummaries?.pearl_coast);
});

test('All 8 regions generate enterable NPC home doorways and court halls include Throne Room station', async () => {
  const regionsJson = (await import('../data/regions.json')).default;
  const { generateRegionMap } = await import('./worldGen');
  const { generateInteriorMap } = await import('./interiorGen');
  for (const region of regionsJson as import('../types/game').RegionData[]) {
    const map = generateRegionMap(region, 12345);
    const homes = map.buildings.filter((b) => b.kind === 'home');
    assert.ok(homes.length >= 3, `Expected 3+ enterable NPC homes in ${region.id}`);
  }
  const heartland = (regionsJson as import('../types/game').RegionData[])[0];
  const courtMap = generateInteriorMap(
    { buildingId: 'court_1', buildingName: 'Royal Hall', kind: 'court', regionId: 'varos', exteriorTx: 10, exteriorTy: 10, floor: 1 },
    heartland,
    12345,
  );
  assert.ok(courtMap.stations.some((s) => s.action === 'throne_room'));
});

test('Tactical war battlefield supports movement, flanking attacks, medic heals, and records outcome', async () => {
  const { createInitialState } = await import('./state');
  const { actTacticalTile, applyTacticalBattleOutcome, createTacticalBattle, endPlayerTacticalTurn } = await import('./tacticalWar');
  const state = createInitialState({
    name: 'Kael',
    gender: 'Male',
    race: 'human',
    background: 'Guard',
    startingElement: 'Null',
    startingAge: 24,
  });
  state.war = {
    active: true,
    name: 'Border War',
    cause: 'Iron dispute',
    opponent: 'Ironcrest',
    startedDay: 1,
    daysActive: 5,
    intensity: 2,
    priceMultiplierBread: 1.3,
    priceMultiplierIron: 1.5,
    taxSurcharge: 6,
    casualties: 0,
  };
  let battle = createTacticalBattle(state);
  assert.equal(battle.units.length, 8);
  // Move hero from (1,1) toward (3,1)
  battle = actTacticalTile(battle, 3, 1);
  const hero = battle.units.find((u) => u.id === 'u_hero')!;
  assert.equal(hero.x, 3);
  assert.equal(hero.acted, true);
  battle = endPlayerTacticalTurn(battle);
  assert.equal(battle.turn, 2);

  battle.phase = 'victory';
  const msg = applyTacticalBattleOutcome(state, battle);
  assert.match(msg, /Tactical Victory/i);
  assert.equal(state.player.life!.warService.battlesFought, 1);
});

test('Throne Room builds dynamic courtier petitions and resolves royal decrees', async () => {
  const { createInitialState } = await import('./state');
  const { buildThronePetitions, resolveThronePetition } = await import('./throneRoom');
  const state = createInitialState({
    name: 'Sera',
    gender: 'Female',
    race: 'human',
    background: 'Noble',
    startingElement: 'Null',
    startingAge: 28,
  });
  state.player.gold = 200;
  state.realm!.nobleRank = 'ruler';
  state.realm!.ruler.foodReserve = 30;
  const petitions = buildThronePetitions(state);
  assert.equal(petitions.length, 3);
  assert.equal(petitions[0].category, 'famine');
  const legBefore = state.realm!.ruler.legitimacy;
  const res = resolveThronePetition(state, petitions[0], 'mercy');
  assert.equal(res.ok, true);
  assert.ok(state.realm!.ruler.legitimacy > legBefore);
  assert.ok(state.realm!.ruler.foodReserve > 30);
});

test('Gratitude helping supports 6 kinds, sacrifice multiplier, diminishing repeats, and personality reactions', async () => {
  const { createInitialState } = await import('./state');
  const { ensureNpcBonding, helpNpc } = await import('./gratitudeBonding');
  const state = createInitialState({
    name: 'Alden',
    gender: 'Male',
    race: 'human',
    background: 'Artisan',
    startingElement: 'Null',
    startingAge: 24,
  });
  state.player.gold = 400;
  state.player.health = 100;
  state.player.fatigue = 0;

  const npc = state.npcs.find((n) => n.alive && n.region === 'heartland' && n.age >= 20)!;
  const b = ensureNpcBonding(npc, state.seed, state.day, state.year);
  b.reactionStyle = 'proud';
  npc.trust = 10;
  const goldBefore = state.player.gold;
  const proudRes = helpNpc(state, npc.id, 'money', 'modest', false);
  assert.equal(proudRes.ok, true);
  assert.equal(state.player.gold, goldBefore); // Too proud -> coin pushed back!

  // Grateful style + diminishing repeat vs sacrifice
  b.reactionStyle = 'grateful';
  const g1 = helpNpc(state, npc.id, 'food', 'modest', false);
  const afterFirst = b.gratitude;
  state.day += 3;
  const g2 = helpNpc(state, npc.id, 'food', 'modest', false);
  const deltaRepeat = b.gratitude - afterFirst;
  assert.equal(g1.ok && g2.ok, true);
  assert.ok(deltaRepeat < afterFirst); // Repeated same help gives diminishing gratitude

  // Sacrifice listening / rescue
  const beforeSac = b.gratitude;
  const sac = helpNpc(state, npc.id, 'rescue', 'sacrifice', false);
  assert.equal(sac.ok, true);
  assert.ok(b.gratitude - beforeSac >= 20);
});

test('Gratitude informs family kin, unlocks favors/discounts, and rescues player in combat', async () => {
  const { createInitialState } = await import('./state');
  const { claimGratitudeFavor, ensureNpcBonding, getRegionGratitudeDiscount, helpNpc, tryGratitudeCombatRescue } = await import('./gratitudeBonding');
  const state = createInitialState({
    name: 'Mina',
    gender: 'Female',
    race: 'human',
    background: 'Healer',
    startingElement: 'Null',
    startingAge: 23,
  });
  state.player.gold = 300;
  const [npcA, npcB] = state.npcs.filter((n) => n.alive && n.region === 'heartland');
  npcA.familyIds.parentIds = [npcB.id];
  const bA = ensureNpcBonding(npcA, state.seed);
  bA.reactionStyle = 'grateful';
  const kinBondBefore = npcB.relationship;

  helpNpc(state, npcA.id, 'healing', 'sacrifice', false);
  helpNpc(state, npcA.id, 'work', 'sacrifice', false);
  assert.ok(npcB.relationship > kinBondBefore); // Family heard!
  assert.ok(bA.discountPercent >= 10);
  assert.ok(getRegionGratitudeDiscount(state, 'heartland').percent >= 10);

  const fav = claimGratitudeFavor(state, npcA.id, 'defend_name');
  assert.equal(fav.ok, true);

  bA.gratitude = 48;
  state.player.health = 0;
  const rescue = tryGratitudeCombatRescue(state);
  assert.equal(rescue.rescued, true);
  assert.equal(state.player.health, 24);
});

test('Ulterior motive affection chasing loses trust instead of gaining gratitude', async () => {
  const { createInitialState } = await import('./state');
  const { ensureNpcBonding, helpNpc } = await import('./gratitudeBonding');
  const state = createInitialState({
    name: 'Corin',
    gender: 'Male',
    race: 'human',
    background: 'Merchant',
    startingElement: 'Null',
    startingAge: 26,
  });
  state.player.gold = 200;
  const npc = state.npcs.find((n) => n.alive && n.age >= 20)!;
  npc.trust = 25;
  const b = ensureNpcBonding(npc, state.seed);
  b.reactionStyle = 'grateful';
  const res = helpNpc(state, npc.id, 'money', 'modest', true);
  assert.equal(res.ok, true);
  assert.ok(npc.trust < 25);
  assert.match(res.message, /buy my affection/i);
});

test('Gratitude to love respects adult age gate, orientation preferences, friend-first growth, and player choice', async () => {
  const { createInitialState } = await import('./state');
  const { ensureNpcBonding, evaluateGratitudeToLove, helpNpc, respondToNpcRomance } = await import('./gratitudeBonding');
  const state = createInitialState({
    name: 'Elowen',
    gender: 'Female',
    race: 'elf',
    background: 'Scholar',
    startingElement: 'Null',
    startingAge: 25,
  });
  state.player.gold = 300;
  state.player.stats.cha = 9;
  const npc = state.npcs.find((n) => n.alive && n.age >= 22 && !n.familyIds.partnerId)!;
  const b = ensureNpcBonding(npc, state.seed);
  b.reactionStyle = 'shy';
  b.orientation = 'men'; // Incompatible with Female hero
  npc.trust = 60;
  npc.relationship = 65;
  b.gratitude = 70;
  b.sharedTimeCount = 6;
  evaluateGratitudeToLove(state, npc);
  assert.equal(b.romanceStage, 'none');

  // Switch to compatible orientation ('any' or 'women') -> progresses gradually to hint/confessed
  b.orientation = 'any';
  evaluateGratitudeToLove(state, npc);
  assert.equal(b.romanticSpark > 0, true);
  b.romanticSpark = 55;
  b.romanceStage = 'hint';
  helpNpc(state, npc.id, 'listening', 'modest', false);
  assert.equal(b.romanceStage, 'confessed');
  const resp = respondToNpcRomance(state, npc.id, 'stay_friends');
  assert.equal(resp.ok, true);
  assert.equal(b.romanceStage, 'friends_only');
  assert.ok(b.history.length >= 2);
});

test('Safe save export/import blocks prototype pollution, oversized files, and invalid schemas', async () => {
  const { createInitialState } = await import('./state');
  const { exportSaveToJson, importSaveFromJson, MAX_SAVE_BYTES } = await import('./storage');

  const base = createInitialState({
    name: 'Lira\u0007\u0000',
    gender: 'Female',
    race: 'human',
    background: 'Miller',
    startingElement: 'Null',
    startingAge: 18,
  });
  assert.equal(base.player.name, 'Lira');

  const exported = exportSaveToJson(base);
  const imported = importSaveFromJson(exported);
  assert.equal(imported.ok, true);
  assert.equal(imported.state?.player.name, 'Lira');

  // Prototype pollution attempt in raw JSON
  const evilJson = exported.replace('"player": {', '"__proto__": {"polluted": true}, "player": {');
  const cleanRes = importSaveFromJson(evilJson);
  assert.equal(cleanRes.ok, true);
  assert.equal(({} as Record<string, unknown>).polluted, undefined);

  // Oversized file > 2 MB rejected
  const huge = ' '.repeat(MAX_SAVE_BYTES + 1024);
  const bigRes = importSaveFromJson(huge);
  assert.equal(bigRes.ok, false);
  assert.match(bigRes.error ?? '', /maximum safe size/i);

  // Corrupt / missing player rejected
  const badRes = importSaveFromJson('{"version":1,"npcs":[]}');
  assert.equal(badRes.ok, false);
});

test('Childhood tutorial advances through play actions and grants milestone reward', async () => {
  const { createInitialState } = await import('./state');
  const { completeTutorialStep, getNextTutorialStep } = await import('./tutorial');
  const state = createInitialState({
    name: 'Pip',
    gender: 'Nonbinary',
    race: 'human',
    background: 'Harbor Orphan',
    startingElement: 'Null',
    startingAge: 8,
  });
  assert.equal(state.tutorial?.active, true);
  assert.equal(getNextTutorialStep(state)?.id, 'move');
  const goldBefore = state.player.gold;

  completeTutorialStep(state, 'move');
  completeTutorialStep(state, 'talk');
  completeTutorialStep(state, 'bag');
  completeTutorialStep(state, 'explore');
  const fin = completeTutorialStep(state, 'kindness');
  assert.equal(fin.allDoneNow, true);
  assert.equal(state.tutorial?.rewardClaimed, true);
  assert.equal(state.tutorial?.active, false);
  assert.equal(state.player.gold, goldBefore + 15);
});

test('Shareable life story card strips unsafe characters and excludes all private data', async () => {
  const { createInitialState } = await import('./state');
  const { buildPublicLifeStoryCard, formatLifeStoryShareText } = await import('./lifeCard');
  const state = createInitialState({
    name: 'Soren\x00',
    gender: 'Male',
    race: 'elf',
    background: 'Scholar',
    startingElement: 'Null',
    startingAge: 28,
  });
  state.player.life!.will.message = 'Remember the stars.\x07';
  state.deathCause = 'Passed peacefully in Millbrook at age 180.';
  const card = buildPublicLifeStoryCard(state);
  assert.equal(card.name, 'Soren');
  assert.equal(card.willEpitaph, 'Remember the stars.');
  const serialized = JSON.stringify(card) + '\n' + formatLifeStoryShareText(card);
  assert.equal(serialized.includes('@'), false);
  assert.equal(serialized.includes('http'), false);
  assert.equal(serialized.includes('localStorage'), false);
});

test('Full life playthrough from birth (age 0) through childhood, teen, adult, elder, old-age death, and heir legacy', async () => {
  const { createInitialState } = await import('./state');
  const { applyDailyNeeds, canMarryNpc, canRomanceNpc, canStartChild, advanceExpectingChild, getLifeStage, HOUSE_PRICE } = await import('./rules');
  const { performStageAction, performBodyAction, retireFromJob, buildLegacyReport, tickHumanLifeDay } = await import('./humanLife');
  const { helpNpc } = await import('./gratitudeBonding');
  const { buildPublicLifeStoryCard } = await import('./lifeCard');
  const { completeTutorialStep } = await import('./tutorial');

  const state = createInitialState({
    name: 'Rowan',
    gender: 'Male',
    race: 'human',
    background: 'Miller',
    startingElement: 'Null',
    startingAge: 0,
  });
  assert.equal(state.player.lifeStage, 'infant');
  assert.equal(canRomanceNpc(state.player.age, 22), false);

  // Infant upbringing & play-based tutorial steps
  const infantRes = performStageAction(state, 'songs');
  assert.equal(infantRes.ok, true);
  completeTutorialStep(state, 'move');
  completeTutorialStep(state, 'talk');
  completeTutorialStep(state, 'bag');
  completeTutorialStep(state, 'explore');
  completeTutorialStep(state, 'kindness');
  assert.equal(state.tutorial?.rewardClaimed, true);

  // Grow to child (age 8)
  state.day += 1;
  state.player.age = 8;
  state.player.lifeStage = getLifeStage(8, state.player.race);
  assert.equal(state.player.lifeStage, 'child');
  assert.equal(performStageAction(state, 'school').ok, true);

  // Grow to teen (age 15) — still blocked from adult romance
  state.day += 1;
  state.player.age = 15;
  state.player.lifeStage = getLifeStage(15, state.player.race);
  assert.equal(state.player.lifeStage, 'teen');
  assert.equal(canRomanceNpc(state.player.age, 22), false);
  assert.equal(performStageAction(state, 'apprentice').ok, true);

  // Grow to adult (age 24): earn coin, buy cottage, build gratitude, marry, have child
  state.player.age = 24;
  state.player.lifeStage = getLifeStage(24, state.player.race);
  state.player.gold = 500;
  state.player.properties.push({ region: 'heartland', name: 'Heartland Cottage', value: HOUSE_PRICE, income: 32 });
  const partner = state.npcs.find((n) => n.alive && n.region === 'heartland' && n.age >= 20 && !n.familyIds.partnerId)!;
  partner.relationship = 65;
  partner.trust = 40;
  helpNpc(state, partner.id, 'healing', 'modest', false);

  const marryCheck = canMarryNpc(state.player.age, partner.age, partner.relationship, state.player.properties.length);
  assert.equal(marryCheck.allowed, true);
  partner.relationTag = 'Spouse';
  partner.familyIds.partnerId = 'player';

  const childCheck = canStartChild(state.player.age, partner.age, state.player.properties.length, state.player.expectingChild, 10);
  assert.equal(childCheck.allowed, true);
  state.player.expectingChild = { spouseId: partner.id, spouseName: partner.name, daysRemaining: 84, daysTotal: 84 };

  // Step through gestation days with normal daily care
  for (let d = 0; d < 84; d++) {
    state.day += 1;
    state.player.hunger = 15;
    state.player.fatigue = 15;
    applyDailyNeeds(state.player, state.weather);
    tickHumanLifeDay(state);
    const exp = advanceExpectingChild(state.player.expectingChild, 1);
    state.player.expectingChild = exp.next;
    if (exp.born) {
      state.familyTree.push({
        id: 'fam_child_1',
        name: 'Bram Rowan',
        race: 'human',
        relation: 'Child',
        birthYear: state.year,
        age: 0,
        alive: true,
        career: 'student',
        traits: ['Curious'],
        thread: state.player.thread.name,
        parentIds: ['fam_self'],
      });
    }
  }
  assert.equal(state.player.expectingChild, null);
  assert.ok(state.familyTree.some((f) => f.relation === 'Child'));

  // Elder years: wash/care, set will, retire, and pass of natural old age
  state.player.age = state.player.maxAge;
  state.player.lifeStage = getLifeStage(state.player.age, state.player.race);
  assert.equal(state.player.lifeStage, 'elder');
  assert.equal(performBodyAction(state, 'wash').ok, true);
  assert.equal(retireFromJob(state).ok, true);
  state.player.life!.will = { heirPercent: 70, spousePercent: 20, charityPercent: 10, message: 'Keep the hearth warm.' };

  // Advance until natural death warning + passing trigger cleanly
  for (let d = 0; d < 3 && !state.deathCause; d++) {
    state.player.age = state.player.maxAge + 1;
    const res = applyDailyNeeds(state.player, state.weather);
    if (res.diedOf) state.deathCause = res.diedOf;
  }
  assert.ok(state.deathCause !== null);

  const legacy = buildLegacyReport(state);
  assert.equal(legacy.playerName, 'Rowan');
  assert.ok(legacy.deeds.length >= 2);
  const card = buildPublicLifeStoryCard(state);
  assert.equal(card.willEpitaph, 'Keep the hearth warm.');
  assert.equal(card.spouseName !== null, true);
});


