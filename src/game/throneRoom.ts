import type { GameState, ThronePetition } from '../types/game';
import { clamp, createRng, hashString, pick } from './rng';
import { ensureRealmState } from './realmSystems';
import { ALL_SIM_REGIONS } from './regionalSim';

export function buildThronePetitions(state: GameState): ThronePetition[] {
  const rng = createRng(hashString(`petitions_${state.seed}_${state.day}_${state.year}`));
  const realm = ensureRealmState(state);
  const aliveAdults = state.npcs.filter((n) => n.alive && n.age >= 22);
  const courtierPool = aliveAdults.length >= 3 ? aliveAdults : state.npcs;

  const pickCourtier = (offset: number) => {
    const majors = courtierPool.filter((n) => n.isMajor);
    if (majors.length > offset) return majors[(state.day + offset) % majors.length];
    return courtierPool[(state.day + offset * 7) % courtierPool.length] ?? state.npcs[0];
  };

  const c1 = pickCourtier(0);
  const c2 = pickCourtier(1);
  const c3 = pickCourtier(2);

  const petitions: ThronePetition[] = [];

  // Petition 1: Famine / Food reserve or Tax complaint driven by live state!
  if (realm.ruler.foodReserve < 55 || (state.heartlandSim?.breadStock ?? 20) < 12) {
    petitions.push({
      id: `pet_fam_${state.day}`,
      courtierId: c1.id,
      courtierName: c1.name,
      courtierRole: c1.title ?? c1.job,
      courtierRace: c1.race,
      category: 'famine',
      title: 'Emergency Granary Appeal',
      speech: 'Bakers report thin shelves and families skip supper. Open the royal stores or import southern grain before unrest spills into the square.',
      options: [
        { id: 'mercy', label: 'Open Royal Granaries', costHint: '-55g · +18 Food · +10 Legit' },
        { id: 'balance', label: 'Buy Half & Cap Prices', costHint: '-25g · +8 Food · +4 Trust' },
        { id: 'harsh', label: 'Hold Reserves for Troops', costHint: '+10 Army · +14 Unrest' },
      ],
    });
  } else {
    petitions.push({
      id: `pet_tax_${state.day}`,
      courtierId: c1.id,
      courtierName: c1.name,
      courtierRole: c1.title ?? c1.job,
      courtierRace: c1.race,
      category: 'tax',
      title: 'Guild Levy Dispute',
      speech: `Artisans argue the ${realm.ruler.taxRate}% crown levy squeezes honest workshops. They ask for a fair charter before the next fair.`,
      options: [
        { id: 'mercy', label: 'Grant Tax Relief', costHint: '-3% Tax · -10 Unrest · +7 Legit' },
        { id: 'balance', label: 'Broker Shared Levy', costHint: '+35g · +4 Trust' },
        { id: 'harsh', label: 'Collect Full Arrears', costHint: '+75g · +11 Unrest' },
      ],
    });
  }

  // Petition 2: War / Migration / Nobility
  if (state.war?.active) {
    petitions.push({
      id: `pet_war_${state.day}`,
      courtierId: c2.id,
      courtierName: c2.name,
      courtierRole: c2.title ?? c2.job,
      courtierRace: c2.race,
      category: 'war',
      title: 'Border Garrison Request',
      speech: `Scouts report ${state.war.opponent} riders probing the valley pass. Send relief wages, negotiate truce talks, or order a hard levee.`,
      options: [
        { id: 'mercy', label: 'Send Peace Envoys', costHint: '-40g · Soften War · +6 Legit' },
        { id: 'balance', label: 'Pay Regular Garrison', costHint: '-50g · +16 Army' },
        { id: 'harsh', label: 'Conscript Village Youth', costHint: '+20 Army · +15 Unrest' },
      ],
    });
  } else {
    petitions.push({
      id: `pet_mig_${state.day}`,
      courtierId: c2.id,
      courtierName: c2.name,
      courtierRole: c2.title ?? c2.job,
      courtierRace: c2.race,
      category: 'migration',
      title: 'Newcomers at the Gate',
      speech: 'Families migrating from hard-hit provinces ask for timber plots and citizen papers. How shall the crown answer them?',
      options: [
        { id: 'mercy', label: 'Grant Plots & Stipend', costHint: '-35g · +8 Trust · +6 Legit' },
        { id: 'balance', label: 'Offer Guild Apprenticeships', costHint: '+25g · +4 Fame' },
        { id: 'harsh', label: 'Turn Back & Close Gate', costHint: '-4 Trust · +8 Unrest' },
      ],
    });
  }

  // Petition 3: Faith / Trade / Noble jealousy
  const cats: Array<'faith' | 'trade' | 'nobility'> = ['faith', 'trade', 'nobility'];
  const cat = pick(rng, cats);
  if (cat === 'faith') {
    petitions.push({
      id: `pet_faith_${state.day}`,
      courtierId: c3.id,
      courtierName: c3.name,
      courtierRole: c3.title ?? c3.job,
      courtierRace: c3.race,
      category: 'faith',
      title: 'Temple Procession Rite',
      speech: 'Shrine elders request royal blessing for a lantern vigil open to every faith across Aevum.',
      options: [
        { id: 'mercy', label: 'Fund Shared Vigil', costHint: '-30g · Tolerance ON · +8 Legit' },
        { id: 'balance', label: 'Allow Quiet Worship', costHint: '+4 Trust · -4 Unrest' },
        { id: 'harsh', label: 'Ban Unlicensed Gatherings', costHint: '-6 Legit · +10 Unrest' },
      ],
    });
  } else if (cat === 'trade') {
    petitions.push({
      id: `pet_trade_${state.day}`,
      courtierId: c3.id,
      courtierName: c3.name,
      courtierRole: c3.title ?? c3.job,
      courtierRace: c3.race,
      category: 'trade',
      title: 'Sea Tariff Charter',
      speech: 'Caravan masters petition to cut harbor tariffs so spice and timber shipments double before winter.',
      options: [
        { id: 'mercy', label: 'Sign Merchant Charter', costHint: 'Charter ON · +40g · +5 Fame' },
        { id: 'balance', label: 'Seasonal Fair Waiver', costHint: '+20g · +4 Trust' },
        { id: 'harsh', label: 'Double Toll Surcharge', costHint: '+85g · -6 Trust' },
      ],
    });
  } else {
    petitions.push({
      id: `pet_nob_${state.day}`,
      courtierId: c3.id,
      courtierName: c3.name,
      courtierRole: c3.title ?? c3.job,
      courtierRace: c3.race,
      category: 'nobility',
      title: 'Whispered Noble Plot',
      speech: 'An informant says rival lords grumble behind velvet curtains. Reward loyal councilors, offer conciliation, or purge suspects.',
      options: [
        { id: 'mercy', label: 'Invite Rivals to Council', costHint: '-30g · -10 Unrest · +7 Legit' },
        { id: 'balance', label: 'Audit Royal Ledgers', costHint: '+30g · Clears Plot Risk' },
        { id: 'harsh', label: 'Arrest & Seize Estates', costHint: '+95g · +16 Unrest' },
      ],
    });
  }

  return petitions;
}

export function resolveThronePetition(
  state: GameState,
  petition: ThronePetition,
  choice: 'mercy' | 'balance' | 'harsh',
): { ok: boolean; message: string } {
  const realm = ensureRealmState(state);
  const r = realm.ruler;
  let msg = '';

  const bumpStanding = (fameDelta: number, trustDelta: number) => {
    const st = realm.standings[state.player.region];
    st.fame = clamp(st.fame + fameDelta, 0, 100);
    st.trust = clamp(st.trust + trustDelta, 0, 100);
  };

  if (petition.category === 'famine') {
    if (choice === 'mercy') {
      state.player.gold = Math.max(0, state.player.gold - 55);
      r.foodReserve = clamp(r.foodReserve + 18, 0, 100);
      r.legitimacy = clamp(r.legitimacy + 10, 0, 100);
      r.unrest = clamp(r.unrest - 12, 0, 100);
      bumpStanding(4, 8);
      msg = 'Royal granaries opened to cheering crowds (-55g, +18 food, +10 legitimacy).';
    } else if (choice === 'balance') {
      state.player.gold = Math.max(0, state.player.gold - 25);
      r.foodReserve = clamp(r.foodReserve + 8, 0, 100);
      bumpStanding(2, 4);
      msg = 'Half-rations bought and bread prices capped (-25g, +8 food, +4 trust).';
    } else {
      r.armyReadiness = clamp(r.armyReadiness + 10, 0, 100);
      r.unrest = clamp(r.unrest + 14, 0, 100);
      r.legitimacy = clamp(r.legitimacy - 5, 0, 100);
      msg = 'Grain held for the army; angry bakers murmur (+10 army, +14 unrest).';
    }
  } else if (petition.category === 'tax') {
    if (choice === 'mercy') {
      r.taxRate = clamp(r.taxRate - 3, 5, 30);
      r.unrest = clamp(r.unrest - 10, 0, 100);
      r.legitimacy = clamp(r.legitimacy + 7, 0, 100);
      msg = `Cut crown levy to ${r.taxRate}% (-10 unrest, +7 legitimacy).`;
    } else if (choice === 'balance') {
      state.player.gold += 35;
      bumpStanding(2, 4);
      msg = 'Brokered shared guild levy (+35g, +4 trust).';
    } else {
      state.player.gold += 75;
      r.unrest = clamp(r.unrest + 11, 0, 100);
      msg = 'Collected full tax arrears (+75g, +11 unrest).';
    }
  } else if (petition.category === 'war') {
    if (choice === 'mercy') {
      state.player.gold = Math.max(0, state.player.gold - 40);
      r.legitimacy = clamp(r.legitimacy + 6, 0, 100);
      if (state.war && state.war.intensity > 1) state.war.intensity -= 1;
      msg = 'Peace envoys rode out to cool the border (-40g, war intensity eased).';
    } else if (choice === 'balance') {
      state.player.gold = Math.max(0, state.player.gold - 50);
      r.armyReadiness = clamp(r.armyReadiness + 16, 0, 100);
      msg = 'Reinforced border garrisons with steady wages (-50g, +16 army).';
    } else {
      r.armyReadiness = clamp(r.armyReadiness + 20, 0, 100);
      r.unrest = clamp(r.unrest + 15, 0, 100);
      msg = 'Forced village conscription filled ranks (+20 army, +15 unrest).';
    }
  } else if (petition.category === 'migration') {
    if (choice === 'mercy') {
      state.player.gold = Math.max(0, state.player.gold - 35);
      r.legitimacy = clamp(r.legitimacy + 6, 0, 100);
      bumpStanding(3, 8);
      msg = 'Granted timber plots to newcomers (-35g, +8 trust, +6 legitimacy).';
    } else if (choice === 'balance') {
      state.player.gold += 25;
      bumpStanding(4, 2);
      msg = 'Newcomers joined guild apprenticeships (+25g, +4 fame).';
    } else {
      r.unrest = clamp(r.unrest + 8, 0, 100);
      bumpStanding(-2, -4);
      msg = 'Gates closed to migrants (-4 trust, +8 unrest).';
    }
  } else if (petition.category === 'faith') {
    if (choice === 'mercy') {
      state.player.gold = Math.max(0, state.player.gold - 30);
      r.laws.religiousTolerance = true;
      r.legitimacy = clamp(r.legitimacy + 8, 0, 100);
      msg = 'Funded an open lantern vigil across all faiths (-30g, Tolerance ON, +8 legitimacy).';
    } else if (choice === 'balance') {
      r.unrest = clamp(r.unrest - 4, 0, 100);
      bumpStanding(0, 4);
      msg = 'Permitted quiet shrine gatherings (+4 trust, -4 unrest).';
    } else {
      r.legitimacy = clamp(r.legitimacy - 6, 0, 100);
      r.unrest = clamp(r.unrest + 10, 0, 100);
      msg = 'Shrine vigils barred; clergy protested (-6 legitimacy, +10 unrest).';
    }
  } else if (petition.category === 'trade') {
    if (choice === 'mercy') {
      r.laws.merchantCharter = true;
      state.player.gold += 40;
      bumpStanding(5, 3);
      msg = 'Signed Merchant Charter (+40g, lower tariffs, +5 fame).';
    } else if (choice === 'balance') {
      state.player.gold += 20;
      bumpStanding(1, 4);
      msg = 'Granted a seasonal harbor waiver (+20g, +4 trust).';
    } else {
      state.player.gold += 85;
      bumpStanding(0, -6);
      msg = 'Harbor tolls doubled (+85g, -6 trust).';
    }
  } else {
    if (choice === 'mercy') {
      state.player.gold = Math.max(0, state.player.gold - 30);
      r.unrest = clamp(r.unrest - 10, 0, 100);
      r.legitimacy = clamp(r.legitimacy + 7, 0, 100);
      r.plotWarning = null;
      msg = 'Invited rival lords to share counsel (-30g, plot defused, +7 legitimacy).';
    } else if (choice === 'balance') {
      state.player.gold += 30;
      r.plotWarning = null;
      msg = 'Audited royal ledgers cleanly (+30g, conspiracy cleared).';
    } else {
      state.player.gold += 95;
      r.unrest = clamp(r.unrest + 16, 0, 100);
      r.plotWarning = 'Surviving nobles whisper of vengeance.';
      msg = 'Seized suspected estates (+95g, +16 unrest).';
    }
  }

  // Spread subtle legitimacy effect to all regional stands
  if (ALL_SIM_REGIONS.length > 0 && choice === 'mercy') {
    realm.popularSupport = clamp(realm.popularSupport + 3, 0, 100);
  }
  realm.thronePathLog.unshift(`Y${state.year} D${state.day} Audience (${petition.courtierName}): ${msg}`);
  realm.thronePathLog = realm.thronePathLog.slice(0, 20);
  return { ok: true, message: msg };
}
