import type {
  CareerId,
  GameState,
  GossipBelief,
  NPCData,
  VillageChangeSummary,
  VillageNewsEntry,
  VillageShopState,
  VillageSimState,
  WarState,
} from '../types/game';
import { GESTATION_DAYS } from './rules';
import { clamp, createRng, hashString, intRange, pick } from './rng';

const BASE_WAGES: Partial<Record<CareerId, number>> = {
  ruler: 26,
  judge: 22,
  surgeon: 22,
  healer: 18,
  blacksmith: 18,
  alchemist: 19,
  merchant: 20,
  knight: 20,
  guard: 15,
  soldier: 14,
  baker: 16,
  cook: 14,
  farmer: 13,
  fisher: 12,
  hunter: 14,
  miner: 15,
  builder: 15,
  tailor: 14,
  teacher: 14,
  scholar: 16,
  priest: 13,
  bard: 12,
  artist: 12,
  sailor: 13,
  thief: 10,
};

const BASE_PRICES = {
  oat_loaf: 8,
  wheat: 5,
  herb_broth: 14,
  herbal_salve: 26,
  iron_sword: 65,
};

const HEARTLAND_HOMES = [
  'Millbrook Lane Cottage',
  'Northgate Timber House',
  'Riverbend Loft',
  'Meadowlark Farmhouse',
  'Willowford Row',
  'Oakbridge Steading',
  'Southfield Barnstead',
  'Old Mill Loft',
  'Clover Alley House',
  'Lantern Row Flat',
  'Bridlepath Cottage',
  'Stonewell Terrace',
];

const ILLNESS_NAMES = ['Hearth Fever', 'Loom Cough', 'Autumn Chill'];

function pushNews(
  sim: VillageSimState,
  day: number,
  year: number,
  category: VillageNewsEntry['category'],
  headline: string,
  cause?: string,
  effect?: string,
) {
  sim.news.unshift({
    id: `news_${day}_${sim.news.length}_${hashString(headline) % 9999}`,
    day,
    year,
    category,
    headline,
    cause,
    effect,
  });
  if (sim.news.length > 80) {
    sim.news.length = 80;
  }
}

export function getHeartlandResidents(state: GameState): NPCData[] {
  return state.npcs.filter((n) => n.region === 'heartland');
}

export function isMillerNpc(npc: NPCData): boolean {
  return npc.id === 'npc_garret' || (npc.title?.toLowerCase().includes('miller') ?? false);
}

const HONORIFICS = new Set(['dr.', 'sister', 'brother', 'reeve', 'master', 'lord', 'lady', 'elder', 'queen', 'king', 'arch-scholar', 'magistrate', 'captain', 'royal', 'high', 'grand']);

export function shortNpcName(fullName: string): string {
  const parts = fullName.trim().split(/\s+/);
  let idx = 0;
  while (idx < parts.length - 1 && HONORIFICS.has(parts[idx].toLowerCase())) {
    idx += 1;
  }
  return parts[idx] ?? parts[0] ?? fullName;
}

/**
 * Computes realistic dynamic shop prices driven by Heartland supply, flour, harvest, and demand.
 */
export function recalculateHeartlandPrices(sim: VillageSimState, war?: WarState | null): void {
  const harvestPenalty = sim.harvestQuality < 0.7 ? Math.round((0.75 - sim.harvestQuality) * 18) : sim.harvestQuality > 1.1 ? -1 : 0;
  const wheatDelta =
    sim.wheatStock < 8 ? 5 : sim.wheatStock < 16 ? 2 : sim.wheatStock > 55 ? -1 : 0;
  const breadMult = war?.active ? war.priceMultiplierBread : 1;
  const ironMult = war?.active ? war.priceMultiplierIron : 1;
  sim.prices.wheat = clamp(Math.round((BASE_PRICES.wheat + wheatDelta + Math.round(harvestPenalty * 0.4)) * breadMult), 3, 28);

  // Bread depends strongly on flour + bread stock + harvest + war requisitioning
  const flourPenalty = sim.flourStock <= 0 ? 10 : sim.flourStock < 6 ? 6 : sim.flourStock < 14 ? 2 : 0;
  const breadPenalty = sim.breadStock <= 0 ? 12 : sim.breadStock < 8 ? 7 : sim.breadStock < 18 ? 3 : sim.breadStock > 42 ? -2 : 0;
  sim.prices.oat_loaf = clamp(Math.round((BASE_PRICES.oat_loaf + flourPenalty + breadPenalty + harvestPenalty) * breadMult), 5, 48);

  const herbPenalty = sim.herbStock < 4 ? 10 : sim.herbStock < 10 ? 4 : sim.herbStock > 32 ? -2 : 0;
  sim.prices.herb_broth = clamp(Math.round((BASE_PRICES.herb_broth + Math.round(herbPenalty * 0.6)) * (war?.active ? 1.15 : 1)), 9, 38);
  sim.prices.herbal_salve = clamp(Math.round((BASE_PRICES.herbal_salve + herbPenalty) * (war?.active ? 1.2 : 1)), 18, 60);

  const orePenalty = sim.oreStock < 4 ? 18 : sim.oreStock < 10 ? 8 : sim.oreStock > 30 ? -5 : 0;
  sim.prices.iron_sword = clamp(Math.round((BASE_PRICES.iron_sword + orePenalty) * ironMult), 48, 150);
}

/**
 * Computes real open/closed status for every Millbrook shop from hours AND healthy workers.
 */
export function updateHeartlandShops(state: GameState): void {
  const sim = state.heartlandSim;
  if (!sim) return;
  const residents = getHeartlandResidents(state).filter((n) => n.alive && n.sim);
  const hour = Math.floor(state.hour);
  const isHealthyWorker = (n: NPCData) => Boolean(n.sim?.employed && !n.sim.illness && n.age >= 14);

  const bakers = residents.filter((n) => n.job === 'baker' && isHealthyWorker(n));
  const merchants = residents.filter((n) => n.job === 'merchant' && isHealthyWorker(n));
  const healers = residents.filter((n) => (n.job === 'healer' || n.job === 'surgeon' || n.job === 'alchemist') && isHealthyWorker(n));
  const smiths = residents.filter((n) => n.job === 'blacksmith' && isHealthyWorker(n));
  const innkeepers = residents.filter((n) => (n.job === 'cook' || n.job === 'bard' || n.id === 'npc_tamsin') && isHealthyWorker(n));

  const buildShop = (
    id: VillageShopState['id'],
    name: string,
    openHours: [number, number],
    workers: NPCData[],
    extraClosedReason?: string,
  ): VillageShopState => {
    const inHours = hour >= openHours[0] && hour < openHours[1];
    let isOpen = inHours && workers.length > 0 && !extraClosedReason;
    let statusReason = 'Open for business';
    if (!inHours) {
      isOpen = false;
      statusReason = `Closed (hours ${openHours[0]}:00–${openHours[1]}:00)`;
    } else if (workers.length === 0) {
      isOpen = false;
      statusReason = `Closed — no healthy ${id === 'bakery' ? 'baker' : id === 'clinic' ? 'healer' : id === 'smithy' ? 'smith' : 'staff'}`;
    } else if (extraClosedReason) {
      isOpen = false;
      statusReason = extraClosedReason;
    }
    return {
      id,
      name,
      openHours,
      isOpen,
      workerIds: workers.map((w) => w.id),
      statusReason,
    };
  };

  const bakeryExtra =
    sim.breadStock <= 0
      ? sim.flourStock <= 0
        ? 'Sold out — out of flour (check mill/harvest)'
        : 'Sold out — demand outpaced daily baking'
      : undefined;
  sim.shops = [
    buildShop('bakery', 'Millbrook Bakery', [6, 18], bakers, bakeryExtra),
    buildShop('market', 'Millbrook Market', [7, 19], merchants),
    buildShop('clinic', 'Millbrook Clinic', [6, 21], healers),
    buildShop('smithy', 'Hearth & Anvil Smithy', [8, 18], smiths),
    buildShop('inn', 'The Copper Kettle Inn', [10, 23], innkeepers),
  ];
}

/**
 * Computes an NPC's realistic live task & location from hour, weather, illness, festival, and age.
 */
export function computeNpcRoutineTask(npc: NPCData, state: GameState): { task: string; location: string } {
  const sim = npc.sim;
  if (!npc.alive) return { task: 'Passed away', location: 'Village Cemetery' };
  if (!sim) return { task: 'Going about their day', location: npc.homeLandmark };

  const hour = state.hour;
  const festival = state.heartlandSim?.festivalToday;
  const badWeather = state.weather === 'Storm' || state.weather === 'Sandstorm';

  if (sim.illness) {
    if (hour >= 10 && hour <= 15 && sim.needs.health < 55) {
      return { task: `Seeing healer (${sim.illness})`, location: 'Millbrook Clinic' };
    }
    return { task: `Resting sick at home (${sim.illness})`, location: sim.homeName };
  }

  if (sim.grievingDays > 0 && hour >= 17 && hour <= 20) {
    return { task: 'Mourning at village shrine', location: 'Heartland Shrine' };
  }

  if (hour >= 22 || hour < 6) {
    return { task: 'Sleeping', location: sim.homeName };
  }

  if (festival && hour >= 11 && hour <= 21) {
    return { task: `Celebrating ${festival}`, location: 'Millbrook Square' };
  }

  if (npc.age < 13) {
    if (hour >= 8 && hour < 13) return { task: 'Apprentice lessons', location: 'Village Hall' };
    if (hour >= 13 && hour < 17) return { task: badWeather ? 'Reading indoors' : 'Playing by fountain', location: badWeather ? sim.homeName : 'Millbrook Square' };
    if (hour >= 17 && hour < 19) return { task: 'Eating supper with family', location: sim.homeName };
    return { task: 'Getting ready for bed', location: sim.homeName };
  }

  if (npc.age >= 68 && !sim.employed) {
    if (hour >= 6 && hour < 9) return { task: 'Morning tea & hearth', location: sim.homeName };
    if (hour >= 9 && hour < 13) return { task: badWeather ? 'Watching rain indoors' : 'Quiet stroll & gossip', location: badWeather ? sim.homeName : 'Millbrook Square' };
    if (hour >= 13 && hour < 17) return { task: 'Napping & mending', location: sim.homeName };
    return { task: 'Telling stories by the fire', location: 'The Copper Kettle Inn' };
  }

  if (hour >= 6 && hour < 8) {
    return { task: 'Waking & eating breakfast', location: sim.homeName };
  }

  if (hour >= 8 && hour < 14) {
    if (!sim.employed) return { task: 'Looking for work', location: 'Millbrook Square' };
    if (badWeather && (npc.job === 'farmer' || npc.job === 'hunter' || npc.job === 'fisher')) {
      return { task: 'Sheltering from storm (repairs)', location: sim.homeName };
    }
    const jobVerb = isMillerNpc(npc)
      ? 'Milling wheat into flour'
      : npc.job === 'baker'
        ? 'Baking oat loaves'
        : npc.job === 'healer' || npc.job === 'surgeon'
          ? 'Tending clinic patients'
          : npc.job === 'blacksmith'
            ? 'Forging tools & blades'
            : npc.job === 'merchant'
              ? 'Running market stall'
              : npc.job === 'farmer'
                ? 'Working wheat fields'
                : npc.job === 'guard' || npc.job === 'soldier'
                  ? 'Patrolling village roads'
                  : npc.job === 'priest'
                    ? 'Tending shrine prayers'
                    : npc.job === 'ruler' || npc.job === 'judge'
                      ? 'Reviewing town ledger'
                      : `Working (${npc.job})`;
    return { task: jobVerb, location: npc.homeLandmark };
  }

  if (hour >= 14 && hour < 17) {
    if (sim.needs.hunger > 45 || sim.gold >= 10) {
      return { task: 'Shopping for food & goods', location: 'Millbrook Market' };
    }
    const friend = sim.peerLinks.find((l) => l.kind === 'friend' || l.kind === 'couple');
    return { task: friend ? `Visiting ${shortNpcName(friend.npcName)}` : 'Resting at home', location: 'Millbrook Square' };
  }

  if (hour >= 17 && hour < 20) {
    const friend = sim.peerLinks.find((l) => l.kind === 'friend' || l.kind === 'couple');
    if (badWeather) return { task: 'Supper indoors', location: sim.homeName };
    return friend && sim.needs.social < 72
      ? { task: `Visiting ${shortNpcName(friend.npcName)}`, location: 'The Copper Kettle Inn' }
      : { task: 'Eating supper at hearth', location: sim.homeName };
  }

  return { task: 'Winding down for sleep', location: sim.homeName };
}

/**
 * Ensures Heartland's living simulation is initialized on new games and older saves.
 */
export function ensureHeartlandSimulation(state: GameState): void {
  if (state.heartlandSim && getHeartlandResidents(state).every((n) => n.sim)) {
    updateHeartlandShops(state);
    return;
  }

  const rng = createRng(state.seed + 2026);
  const residents = getHeartlandResidents(state);

  // Guarantee critical village roles exist so production & shops genuinely function!
  const ensureRole = (check: (n: NPCData) => boolean, pickMatch: (n: NPCData) => boolean, job: CareerId, title?: string) => {
    if (!residents.some(check)) {
      const candidate = residents.find((n) => n.alive && n.age >= 18 && n.age < 65 && !n.isMajor && pickMatch(n))
        ?? residents.find((n) => n.alive && n.age >= 18 && !n.isMajor);
      if (candidate) {
        candidate.job = job;
        if (title) candidate.title = title;
      }
    }
  };

  // Mark Garret Mill explicitly as Millbrook's Miller!
  const garret = residents.find((n) => n.id === 'npc_garret');
  if (garret) garret.title = 'Master Miller';
  ensureRole((n) => n.job === 'baker', (n) => n.job === 'cook' || n.job === 'farmer', 'baker', 'Village Baker');
  ensureRole((n) => n.job === 'farmer' && !isMillerNpc(n), (n) => n.job === 'builder' || n.job === 'hunter', 'farmer');
  ensureRole((n) => n.job === 'merchant', (n) => n.job === 'bard' || n.job === 'tailor', 'merchant');
  ensureRole((n) => n.job === 'healer' || n.job === 'surgeon', (n) => n.job === 'alchemist', 'healer');
  ensureRole((n) => n.job === 'blacksmith', (n) => n.job === 'miner', 'blacksmith');
  ensureRole((n) => n.job === 'guard' || n.job === 'soldier', (n) => n.job === 'knight', 'guard');

  // Assign homes (couples share a home!), wallets, rent, savings, needs
  const homeByPartner = new Map<string, { id: string; name: string }>();
  residents.forEach((npc, idx) => {
    let home = npc.familyIds.partnerId ? homeByPartner.get(npc.familyIds.partnerId) : undefined;
    if (!home) {
      const hName = HEARTLAND_HOMES[idx % HEARTLAND_HOMES.length];
      home = { id: `home_${idx % HEARTLAND_HOMES.length}`, name: hName };
      homeByPartner.set(npc.id, home);
    } else {
      homeByPartner.set(npc.id, home);
    }

    const isChild = npc.age < 14;
    const isElderRetired = npc.age >= 70 && !npc.isMajor;
    const employed = !isChild && !isElderRetired;
    const startGold = isChild ? intRange(rng, 2, 8) : npc.isMajor ? intRange(rng, 45, 95) : intRange(rng, 18, 52);

    npc.sim = {
      gold: startGold,
      savings: employed ? intRange(rng, 15, 70) : 0,
      rent: isChild || npc.isMajor ? 0 : intRange(rng, 1, 3),
      employed,
      homeId: home.id,
      homeName: home.name,
      needs: {
        hunger: intRange(rng, 10, 35),
        energy: intRange(rng, 60, 92),
        social: intRange(rng, 45, 85),
        health: intRange(rng, 75, 98),
        safety: intRange(rng, 72, 95),
      },
      illness: null,
      illnessDays: 0,
      unemployedDays: 0,
      currentTask: 'Settling into morning routine',
      currentLocation: home.name,
      recentEvent: employed ? `Steady work as ${npc.title ?? npc.job}` : isChild ? 'Learning village chores' : 'Enjoying quiet retirement',
      peerLinks: [],
      gossipBeliefs: [],
      grievingDays: 0,
    };
  });

  // Build authentic peer relationships: couples, friendships, rivalries, and debts!
  for (const npc of residents) {
    if (!npc.sim) continue;
    if (npc.familyIds.partnerId && npc.familyIds.partnerId !== 'player') {
      const partner = residents.find((r) => r.id === npc.familyIds.partnerId);
      if (partner) {
        npc.sim.peerLinks.push({ npcId: partner.id, npcName: partner.name, kind: 'couple', strength: intRange(rng, 65, 95) });
      }
    }
  }

  // Handcrafted memorable ties between Heartland major characters
  const linkPair = (idA: string, idB: string, kindA: 'friend' | 'rival' | 'debtor', strength: number, debtGold?: number) => {
    const a = residents.find((n) => n.id === idA);
    const b = residents.find((n) => n.id === idB);
    if (!a?.sim || !b?.sim) return;
    if (!a.sim.peerLinks.some((l) => l.npcId === b.id && l.kind === kindA)) {
      a.sim.peerLinks.push({ npcId: b.id, npcName: b.name, kind: kindA, strength, debtGold });
    }
    const kindB = kindA === 'debtor' ? 'creditor' : kindA;
    if (!b.sim.peerLinks.some((l) => l.npcId === a.id && l.kind === kindB)) {
      b.sim.peerLinks.push({ npcId: a.id, npcName: a.name, kind: kindB, strength, debtGold });
    }
  };

  linkPair('npc_sylvie', 'npc_tamsin', 'friend', 74);
  linkPair('npc_alder', 'npc_garret', 'debtor', 40, 24);
  linkPair('npc_maren', 'npc_vespera', 'rival', 52);
  linkPair('npc_alder', 'npc_sylvie', 'friend', 60);

  // Additional organic peer ties across townsfolk
  for (let i = 0; i < residents.length; i++) {
    const a = residents[i];
    if (!a.sim || a.sim.peerLinks.length >= 2) continue;
    const b = residents[(i + 3 + (i % 5)) % residents.length];
    if (b.id === a.id || !b.sim) continue;
    const roll = rng();
    if (roll < 0.55) linkPair(a.id, b.id, 'friend', intRange(rng, 40, 78));
    else if (roll < 0.8) linkPair(a.id, b.id, 'rival', intRange(rng, 25, 62));
    else linkPair(a.id, b.id, 'debtor', 35, intRange(rng, 10, 32));
  }

  const sim: VillageSimState = {
    regionId: 'heartland',
    harvestQuality: 1.0,
    wheatStock: 34,
    flourStock: 24,
    breadStock: 28,
    herbStock: 18,
    oreStock: 22,
    treasury: 140,
    crimeRate: 12,
    theftCount: 0,
    daysWithoutBaker: 0,
    daysWithoutMiller: 0,
    festivalToday: null,
    prices: { ...BASE_PRICES },
    shops: [],
    news: [
      {
        id: 'news_init_1',
        day: state.day,
        year: state.year,
        category: 'economy',
        headline: 'Millbrook granaries open with steady harvest and 28 fresh loaves.',
        cause: 'Fair spring weather and healthy farmhands.',
        effect: 'Bread holds steady at 8g.',
      },
      {
        id: 'news_init_2',
        day: state.day,
        year: state.year,
        category: 'life',
        headline: 'Master Miller Garret and Alder Bramwell discuss an unpaid 24g debt.',
        cause: 'Iron shipments delayed last month.',
        effect: 'Tension lingers between the forge and mill.',
      },
    ],
    lastSummary: null,
  };

  state.heartlandSim = sim;
  recalculateHeartlandPrices(sim);
  updateHeartlandShops(state);

  for (const npc of residents) {
    const routine = computeNpcRoutineTask(npc, state);
    if (npc.sim) {
      npc.sim.currentTask = routine.task;
      npc.sim.currentLocation = routine.location;
    }
  }
}

/**
 * Propagates rumors across Heartland social circles — gossip can genuinely BE WRONG (~28% distortion)!
 */
export function spreadGossipFromWitness(
  state: GameState,
  witness: NPCData,
  subjectId: string,
  subjectName: string,
  trueClaim: string,
  falseClaim: string,
  sentiment: number,
): void {
  const sim = state.heartlandSim;
  if (!sim || !witness.sim) return;

  const rng = createRng(state.seed + state.day * 97 + hashString(witness.id + trueClaim));
  // Witness believes truth
  const pushBelief = (target: NPCData, belief: GossipBelief) => {
    if (!target.sim) return;
    target.sim.gossipBeliefs.unshift(belief);
    if (target.sim.gossipBeliefs.length > 6) target.sim.gossipBeliefs.length = 6;
  };

  pushBelief(witness, {
    day: state.day,
    subjectId,
    subjectName,
    claim: trueClaim,
    sentiment,
    truthful: true,
    sourceName: 'Saw it directly',
  });

  // Up to 2 friends repeat it — sometimes garbled into an inaccurate rumor!
  const listeners = witness.sim.peerLinks
    .map((l) => state.npcs.find((n) => n.id === l.npcId && n.alive && n.region === 'heartland'))
    .filter((n): n is NPCData => Boolean(n?.sim))
    .slice(0, 2);

  for (const listener of listeners) {
    const distorted = rng() < 0.30;
    const claim = distorted ? falseClaim : trueClaim;
    const adjustedSentiment = distorted ? (sentiment >= 0 ? -Math.max(4, Math.round(sentiment * 0.6)) : sentiment - 5) : sentiment;
    pushBelief(listener, {
      day: state.day,
      subjectId,
      subjectName,
      claim,
      sentiment: adjustedSentiment,
      truthful: !distorted,
      sourceName: witness.name,
    });
    if (subjectId === 'player') {
      listener.relationship = clamp(listener.relationship + Math.round(adjustedSentiment * 0.25), -100, 100);
      listener.trust = clamp(listener.trust + Math.round(adjustedSentiment * 0.2), 0, 100);
    }
    const line = `${listener.name.split(' ')[0]} heard from ${witness.name.split(' ')[0]}: "${claim}"${distorted ? ' (rumor distorted!)' : ''}`;
    state.gossipFeed.unshift(line);
    state.gossipFeed = state.gossipFeed.slice(0, 16);
    pushNews(sim, state.day, state.year, 'gossip', line, distorted ? 'Retelling distorted the facts' : 'Word traveled between neighbors', `${listener.name.split(' ')[0]}'s opinion shifted`);
  }
}

/**
 * Triggered when the player performs a notable village action (theft, gift, marriage, healing, etc.).
 */
export function recordPlayerActionWitnessed(
  state: GameState,
  primaryNpc: NPCData,
  action: 'steal' | 'gift' | 'marry' | 'help' | 'rival' | 'buy_house' | 'crime_caught',
): void {
  ensureHeartlandSimulation(state);
  const sim = state.heartlandSim;
  if (!sim || primaryNpc.region !== 'heartland') return;

  const pName = state.player.name;
  switch (action) {
    case 'crime_caught':
      sim.crimeRate = clamp(sim.crimeRate + 6, 0, 100);
      sim.theftCount += 1;
      spreadGossipFromWitness(
        state,
        primaryNpc,
        'player',
        pName,
        `${pName} was caught stealing from ${primaryNpc.name.split(' ')[0]}!`,
        `${pName} robbed the entire town vault last night!`,
        -18,
      );
      pushNews(
        sim,
        state.day,
        state.year,
        'crime',
        `${pName} caught pickpocketing ${primaryNpc.name}!`,
        'Witness alerted town guards.',
        'Reputation fell and rumors spread across Millbrook.',
      );
      break;
    case 'gift':
      spreadGossipFromWitness(
        state,
        primaryNpc,
        'player',
        pName,
        `${pName} gave a generous gift to ${primaryNpc.name.split(' ')[0]}.`,
        `${pName} is trying to bribe village leaders with gold!`,
        10,
      );
      break;
    case 'marry':
      pushNews(
        sim,
        state.day,
        state.year,
        'life',
        `Wedding bells! ${pName} married ${primaryNpc.name} in Millbrook.`,
        'Home secured and bonds deepened.',
        'Village morale lifted.',
      );
      spreadGossipFromWitness(
        state,
        primaryNpc,
        'player',
        pName,
        `${pName} and ${primaryNpc.name} are happily wed!`,
        `${pName} married for land and inheritance!`,
        14,
      );
      break;
    case 'buy_house':
      pushNews(
        sim,
        state.day,
        state.year,
        'economy',
        `${pName} bought the Millbrook Cottage (180g).`,
        'Invested savings into village property.',
        'Now eligible for marriage and starting a family.',
      );
      break;
    case 'rival':
      spreadGossipFromWitness(
        state,
        primaryNpc,
        'player',
        pName,
        `${pName} picked a rivalry with ${primaryNpc.name.split(' ')[0]}.`,
        `${pName} threatened to drive ${primaryNpc.name.split(' ')[0]} out of town!`,
        -10,
      );
      break;
    default:
      break;
  }
}

/**
 * Simulates ONE full living human day in Millbrook, Heartland:
 * Weather -> Harvest -> Illness/Recovery -> Production Chain -> Wages/Spending/Rent/Tax ->
 * Dynamic Prices -> Shops -> Crime/Theft -> Autonomous Marriages, Births, Job Shifts, Moves & Deaths/Grief!
 */
export function tickHeartlandDay(state: GameState): void {
  ensureHeartlandSimulation(state);
  const sim = state.heartlandSim!;
  const rng = createRng(state.seed + state.day * 313);
  const residents = getHeartlandResidents(state).filter((n) => n.alive && n.sim);

  // 1. Festival check (Autumn D14 Harvest Loom Day, Spring D7 Blossom Fair, Winter D20 Hearth Eve)
  const dayOfSeason = ((state.day - 1) % 28) + 1;
  sim.festivalToday =
    state.season === 'Autumn' && dayOfSeason === 14
      ? 'Harvest Loom Day'
      : state.season === 'Spring' && dayOfSeason === 7
        ? 'Blossom Fair'
        : state.season === 'Winter' && dayOfSeason === 20
          ? 'Hearth Eve'
          : null;
  if (sim.festivalToday) {
    pushNews(sim, state.day, state.year, 'festival', `${sim.festivalToday} begins in Millbrook Square!`, `Seasonal tradition (${state.season} D${dayOfSeason}).`, 'Townsfolk pause regular work to gather and lift spirits.');
  }

  // 2. Harvest quality drifts naturally with season & weather
  if (state.weather === 'Storm') {
    sim.harvestQuality = clamp(Number((sim.harvestQuality - 0.14).toFixed(2)), 0.35, 1.35);
    pushNews(sim, state.day, state.year, 'economy', 'Storm battered Heartland wheat fields.', 'Heavy rain and wind flattened stalks.', `Harvest fell to ${Math.round(sim.harvestQuality * 100)}%.`);
  } else if (state.weather === 'Rain') {
    sim.harvestQuality = clamp(Number((sim.harvestQuality + 0.04).toFixed(2)), 0.35, 1.35);
  } else if (state.season === 'Winter') {
    sim.harvestQuality = clamp(Number((sim.harvestQuality - 0.02).toFixed(2)), 0.45, 1.35);
  } else if (state.weather === 'Clear' && sim.harvestQuality < 1.05) {
    sim.harvestQuality = clamp(Number((sim.harvestQuality + 0.03).toFixed(2)), 0.35, 1.35);
  }

  // 3. Illness onset, contagion, healing & recovery
  const healthyHealers = residents.filter((n) => (n.job === 'healer' || n.job === 'surgeon') && n.sim!.employed && !n.sim!.illness);
  for (const npc of residents) {
    const s = npc.sim!;
    if (s.grievingDays > 0) s.grievingDays -= 1;

    if (s.illness) {
      s.illnessDays += 1;
      s.needs.health = clamp(s.needs.health - 6, 5, 100);
      npc.mood = clamp(npc.mood - 4, 0, 100);
      // Clinic treatment uses herb stock
      const cureChance = healthyHealers.length > 0 && sim.herbStock > 0 ? 0.38 : 0.18;
      if (rng() < cureChance) {
        if (healthyHealers.length > 0 && sim.herbStock > 0) sim.herbStock = Math.max(0, sim.herbStock - 1);
        const old = s.illness;
        s.illness = null;
        s.illnessDays = 0;
        s.needs.health = clamp(s.needs.health + 22, 0, 100);
        s.recentEvent = `Recovered from ${old}`;
        pushNews(sim, state.day, state.year, 'health', `${npc.name} recovered from ${old}.`, healthyHealers.length > 0 ? 'Treated at Millbrook Clinic.' : 'Rested at home.', 'Returned to village routine.');
      } else if (s.illnessDays >= 10 && s.needs.health <= 15) {
        // Severe untreated illness can be fatal
        npc.alive = false;
        s.recentEvent = `Passed from ${s.illness}`;
        state.story.threadsSnappedTotal += 1;
        triggerGriefAroundDeath(state, npc, `untreated ${s.illness}`);
      } else if (s.illnessDays >= 6 && s.employed) {
        s.employed = false;
        s.unemployedDays = 0;
        s.recentEvent = `Lost job due to prolonged ${s.illness}`;
        pushNews(sim, state.day, state.year, 'job', `${npc.name} stepped down from ${npc.title ?? npc.job}.`, `Out sick with ${s.illness} for ${s.illnessDays} days.`, 'Position is now vacant.');
      }
    } else {
      // Chance to fall ill rises when hungry, cold/stormy, or near outbreaks
      const baseRisk = state.weather === 'Storm' || state.season === 'Winter' ? 0.022 : s.needs.hunger >= 60 ? 0.025 : 0.008;
      if (rng() < baseRisk) {
        const sick = pick(rng, ILLNESS_NAMES);
        s.illness = sick;
        s.illnessDays = 1;
        s.recentEvent = `Fell ill with ${sick}`;
        pushNews(
          sim,
          state.day,
          state.year,
          'health',
          `${npc.name} (${npc.title ?? npc.job}) fell ill with ${sick}.`,
          s.needs.hunger >= 60 ? 'Weakened by hunger.' : state.weather === 'Storm' ? 'Caught chill during storm.' : 'Seasonal contagion.',
          isMillerNpc(npc)
            ? 'Mill slows down — flour supply at risk!'
            : npc.job === 'baker'
              ? 'Bakery output drops — bread may run short!'
              : 'Staying home to recover.',
        );
      }
    }
  }

  // Re-filter alive after any illness deaths
  const aliveRes = getHeartlandResidents(state).filter((n) => n.alive && n.sim);

  // 4. REAL SUPPLY-TO-SHELF PRODUCTION CHAIN (Farmer -> Miller -> Baker -> Bread!)
  const workingFarmers = aliveRes.filter((n) => n.job === 'farmer' && !isMillerNpc(n) && n.sim!.employed && !n.sim!.illness);
  const workingMillers = aliveRes.filter((n) => isMillerNpc(n) && n.sim!.employed && !n.sim!.illness);
  const workingBakers = aliveRes.filter((n) => n.job === 'baker' && n.sim!.employed && !n.sim!.illness);
  const workingSmiths = aliveRes.filter((n) => n.job === 'blacksmith' && n.sim!.employed && !n.sim!.illness);
  const workingHealers = aliveRes.filter((n) => (n.job === 'healer' || n.job === 'surgeon') && n.sim!.employed && !n.sim!.illness);

  // Farmers harvest wheat
  if (!sim.festivalToday) {
    const wheatProduced = Math.round(workingFarmers.length * 4 * sim.harvestQuality);
    sim.wheatStock = clamp(sim.wheatStock + wheatProduced, 0, 120);

    // Miller turns wheat into flour
    if (workingMillers.length > 0 && sim.wheatStock > 0) {
      sim.daysWithoutMiller = 0;
      const toMill = Math.min(sim.wheatStock, workingMillers.length * 8);
      sim.wheatStock -= toMill;
      sim.flourStock = clamp(sim.flourStock + toMill, 0, 100);
    } else if (workingMillers.length === 0) {
      sim.daysWithoutMiller += 1;
      if (sim.daysWithoutMiller === 1 || sim.daysWithoutMiller % 3 === 0) {
        pushNews(sim, state.day, state.year, 'economy', 'Flour milling halted — no healthy miller!', 'Master Miller is sick or absent.', 'Flour stock drains and bread prices climb.');
      }
    }

    // Baker turns flour into bread!
    if (workingBakers.length > 0 && sim.flourStock > 0) {
      sim.daysWithoutBaker = 0;
      const maxLoaves = Math.min(workingBakers.length * 22, Math.floor(sim.flourStock / 0.65));
      const loaves = Math.max(0, maxLoaves);
      sim.flourStock = Math.max(0, sim.flourStock - Math.ceil(loaves * 0.65));
      sim.breadStock = clamp(sim.breadStock + loaves, 0, 90);
    } else {
      sim.daysWithoutBaker += 1;
      if (workingBakers.length === 0 && (sim.daysWithoutBaker === 1 || sim.daysWithoutBaker % 3 === 0)) {
        pushNews(sim, state.day, state.year, 'economy', 'Millbrook Bakery closed — no healthy baker!', 'No able baker at the ovens.', 'No fresh bread until someone takes the job.');
      } else if (sim.flourStock <= 0 && (sim.daysWithoutBaker === 1 || sim.daysWithoutBaker % 3 === 0)) {
        pushNews(sim, state.day, state.year, 'economy', 'Bakery ovens cold — flour ran out!', 'Miller or harvest shortfall left empty sacks.', 'Bread prices spike and villagers go hungry.');
      }
    }

    // Healers gather herbs; miners/smiths move ore
    sim.herbStock = clamp(sim.herbStock + workingHealers.length * 2, 0, 60);
    sim.oreStock = clamp(sim.oreStock + (workingSmiths.length > 0 ? 1 : 0), 0, 60);
  }

  // Recompute prices after production!
  recalculateHeartlandPrices(sim, state.war);

  // 5. MONEY MOVES: Wages, taxes, food purchases, rent, savings, & debt!
  const breadCost = sim.prices.oat_loaf;
  for (const npc of aliveRes) {
    const s = npc.sim!;
    if (s.employed && !s.illness && !sim.festivalToday) {
      const grossWage = BASE_WAGES[npc.job] ?? 12;
      const tax = Math.max(1, Math.round(grossWage * 0.08));
      s.gold += grossWage - tax;
      sim.treasury += tax;
    } else if (!s.employed) {
      s.unemployedDays += 1;
    }

    // Daily hunger & energy needs tick
    s.needs.hunger = clamp(s.needs.hunger + 22, 0, 100);
    s.needs.social = clamp(s.needs.social - 8 + (sim.festivalToday ? 28 : 0), 0, 100);
    s.needs.energy = clamp(s.needs.energy + (s.illness ? 10 : 6), 0, 100);

    // Villager buys bread if hungry
    if (s.needs.hunger >= 30) {
      if (sim.breadStock > 0 && s.gold >= breadCost) {
        sim.breadStock -= 1;
        s.gold -= breadCost;
        const bakerOrMerchant = workingBakers[0] ?? aliveRes.find((n) => n.job === 'merchant');
        if (bakerOrMerchant?.sim) bakerOrMerchant.sim.gold += Math.max(1, breadCost - 1);
        s.needs.hunger = clamp(s.needs.hunger - 38, 0, 100);
        npc.mood = clamp(npc.mood + 2, 0, 100);
      } else if (sim.breadStock > 0 && s.savings >= breadCost) {
        s.savings -= breadCost;
        sim.breadStock -= 1;
        s.needs.hunger = clamp(s.needs.hunger - 36, 0, 100);
        s.recentEvent = `Dipped into savings for expensive bread (${breadCost}g)`;
      } else {
        // Couldn't afford or no bread!
        npc.mood = clamp(npc.mood - 6, 0, 100);
        s.recentEvent = sim.breadStock <= 0 ? 'Went hungry — bakery empty' : `Couldn't afford bread (${breadCost}g)`;
      }
    }

    // Rent payment (only property upkeep share enters town treasury)
    if (s.rent > 0) {
      if (s.gold >= s.rent) {
        s.gold -= s.rent;
        sim.treasury += Math.ceil(s.rent * 0.4);
      } else {
        npc.debt += s.rent;
        npc.mood = clamp(npc.mood - 3, 0, 100);
      }
    }

    // Save surplus gold
    if (s.gold > 50) {
      const saveAmt = Math.floor((s.gold - 38) * 0.4);
      s.gold -= saveAmt;
      s.savings += saveAmt;
    }

    // Safety responds to crime rate
    s.needs.safety = clamp(Math.round(92 - sim.crimeRate * 0.65), 10, 100);
  }

  // Public town upkeep (guards, clinic herbs, granary & bridge repairs) keeps treasury realistic!
  const guardCount = aliveRes.filter((n) => (n.job === 'guard' || n.job === 'soldier') && !n.sim!.illness).length;
  const publicUpkeep = 24 + guardCount * 6 + workingHealers.length * 8 + (state.weather === 'Storm' ? 14 : 0);
  sim.treasury = Math.max(0, sim.treasury - publicUpkeep);

  // Sync bread price right after daily consumption so crime reports match live prices!
  recalculateHeartlandPrices(sim, state.war);
  const liveBreadCost = sim.prices.oat_loaf;

  // 6. CRIME & THEFT driven by bread price, hunger & desperation!
  const hungryCount = aliveRes.filter((n) => n.sim!.needs.hunger >= 55).length;
  const crimePressure = (liveBreadCost >= 16 ? 12 : liveBreadCost >= 12 ? 5 : -4) + (hungryCount >= 6 ? 8 : hungryCount >= 3 ? 4 : -2);
  sim.crimeRate = clamp(sim.crimeRate + crimePressure, 5, 100);

  const desperate = aliveRes.filter((n) => !n.isMajor && n.age >= 15 && n.sim!.needs.hunger >= 58 && n.sim!.gold < liveBreadCost);
  if (desperate.length > 0 && rng() < Math.min(0.48, sim.crimeRate / 100)) {
    const culprit = pick(rng, desperate);
    sim.theftCount += 1;
    const guards = aliveRes.filter((n) => (n.job === 'guard' || n.job === 'soldier') && !n.sim!.illness);
    const caught = guards.length > 0 && rng() < 0.6;
    if (caught) {
      culprit.sim!.needs.safety = clamp(culprit.sim!.needs.safety - 20, 0, 100);
      const courtRoll = rng();
      if (courtRoll < 0.25 && culprit.sim!.needs.hunger >= 75) {
        culprit.sim!.recentEvent = 'Spared by magistrate after food-theft hearing';
        pushNews(
          sim,
          state.day,
          state.year,
          'crime',
          `Court Ruling: ${culprit.name} given a warning for stealing bread.`,
          `Magistrate cited famine conditions (${liveBreadCost}g loaf).`,
          'Released with granary labor duty.',
        );
      } else if (courtRoll < 0.72) {
        const fineAmt = Math.min(culprit.sim!.gold, 12);
        culprit.sim!.gold -= fineAmt;
        sim.treasury += fineAmt;
        culprit.sim!.recentEvent = `Fined ${fineAmt}g in Millbrook Court`;
        pushNews(
          sim,
          state.day,
          state.year,
          'crime',
          `Court Ruling: ${culprit.name} fined ${fineAmt}g for food theft.`,
          `Bread cost ${liveBreadCost}g and ${shortNpcName(culprit.name)} was hungry.`,
          'Fine deposited into village treasury.',
        );
      } else {
        culprit.sim!.unemployedDays += 2;
        culprit.mood = clamp(culprit.mood - 12, 0, 100);
        culprit.sim!.recentEvent = 'Served 2 days in Millbrook lockup';
        pushNews(
          sim,
          state.day,
          state.year,
          'crime',
          `Court Ruling: ${culprit.name} sentenced to 2 days in jail for repeat theft.`,
          `Rising bread price (${liveBreadCost}g) sparked market raid.`,
          'Town tension rises; Reeve Maren calls for fuller granaries.',
        );
      }
    } else {
      sim.treasury = Math.max(0, sim.treasury - 8);
      culprit.sim!.needs.hunger = clamp(culprit.sim!.needs.hunger - 25, 0, 100);
      culprit.sim!.recentEvent = 'Stole food in secret to survive';
      pushNews(
        sim,
        state.day,
        state.year,
        'crime',
        `Food theft reported near Millbrook Market (suspect unknown).`,
        `Rising bread price (${liveBreadCost}g) drove desperation.`,
        'Villagers lock cellars; safety drops.',
      );
    }
  }

  // 7. AUTONOMOUS LIFE: Job reassignment (fill critical vacancies!), NPC Marriages, Births, & Rare Moves!
  if (sim.daysWithoutBaker >= 2) {
    const candidate = aliveRes.find((n) => !n.isMajor && n.age >= 16 && n.age < 65 && !n.sim!.illness && (!n.sim!.employed || n.job === 'artist' || n.job === 'bard'));
    if (candidate) {
      const oldJob = candidate.job;
      candidate.job = 'baker';
      candidate.title = 'New Baker';
      candidate.sim!.employed = true;
      candidate.sim!.unemployedDays = 0;
      sim.daysWithoutBaker = 0;
      candidate.sim!.recentEvent = 'Took over the closed bakery';
      pushNews(sim, state.day, state.year, 'job', `${candidate.name} took over Millbrook Bakery!`, `Previous baker unavailable (${oldJob} → baker).`, 'Ovens relighting tomorrow — bread supply will recover.');
    }
  }
  if (sim.daysWithoutMiller >= 2) {
    const candidate = aliveRes.find((n) => !n.isMajor && n.age >= 16 && n.age < 65 && !n.sim!.illness && (!n.sim!.employed || n.job === 'farmer'));
    if (candidate) {
      candidate.job = 'farmer';
      candidate.title = 'Deputy Miller';
      candidate.sim!.employed = true;
      sim.daysWithoutMiller = 0;
      candidate.sim!.recentEvent = 'Stepped in to run the mill';
      pushNews(sim, state.day, state.year, 'job', `${candidate.name} stepped in as Deputy Miller!`, 'Flour had run dangerously short.', 'Wheat grinding resumes.');
    }
  }

  // Occasional NPC-to-NPC marriage between single adult friends
  if (rng() < 0.06) {
    const singles = aliveRes.filter((n) => n.age >= 20 && n.age <= 52 && !n.familyIds.partnerId && n.relationTag !== 'Spouse');
    if (singles.length >= 2) {
      const a = singles[0];
      const b = singles.find((n) => n.id !== a.id && a.sim!.peerLinks.some((l) => l.npcId === n.id && l.kind === 'friend')) ?? singles[1];
      if (a && b && a.id !== b.id) {
        a.familyIds.partnerId = b.id;
        b.familyIds.partnerId = a.id;
        b.sim!.homeId = a.sim!.homeId;
        b.sim!.homeName = a.sim!.homeName;
        a.sim!.peerLinks.push({ npcId: b.id, npcName: b.name, kind: 'couple', strength: 80 });
        b.sim!.peerLinks.push({ npcId: a.id, npcName: a.name, kind: 'couple', strength: 80 });
        a.mood = clamp(a.mood + 18, 0, 100);
        b.mood = clamp(b.mood + 18, 0, 100);
        pushNews(sim, state.day, state.year, 'life', `${a.name} and ${b.name} married in Millbrook!`, 'Long friendship blossomed into love.', `Shared home at ${a.sim!.homeName}.`);
      }
    }
  }

  // Advance existing NPC pregnancies with real 84-day gestation!
  for (const parent of aliveRes) {
    const exp = parent.sim?.expecting;
    if (!exp) continue;
    exp.daysRemaining -= 1;
    if (exp.daysRemaining <= 0) {
      const partner = state.npcs.find((n) => n.id === exp.partnerId && n.alive);
      parent.sim!.expecting = null;
      if (aliveRes.length < 58 && partner) {
        const babyFirst = pick(rng, ['Pip', 'Mina', 'Theo', 'Nora', 'Luka', 'Faye']);
        const last = parent.name.split(' ').slice(-1)[0];
        const babyId = `born_heartland_${state.day}_${Math.floor(rng() * 999)}`;
        const babyGender: NPCData['gender'] = rng() < 0.5 ? 'Female' : 'Male';
        const baby: NPCData = {
          id: babyId,
          name: `${babyFirst} ${last}`,
          gender: babyGender,
          race: parent.race,
          age: 0,
          maxAge: Math.round((parent.maxAge + partner.maxAge) / 2),
          alive: true,
          isMajor: false,
          region: 'heartland',
          homeLandmark: parent.sim!.homeName,
          job: 'farmer',
          title: 'Infant',
          personality: [parent.personality[0] ?? 'Curious', partner.personality[0] ?? 'Kind'],
          values: parent.values,
          fear: 'Thunderstorms',
          goal: 'Grow up strong',
          secret: 'Born under the cracked sky.',
          threadElement: parent.threadElement,
          threadStyle: partner.threadStyle,
          skinTone: parent.skinTone,
          hairColor: partner.hairColor,
          outfitColor: parent.outfitColor,
          toolIcon: 'Charm',
          mood: 88,
          relationship: 8,
          trust: 12,
          debt: 0,
          grudge: 0,
          relationTag: 'Stranger',
          familyIds: { parentIds: [parent.id, partner.id], childIds: [] },
          memories: [],
          schedule: { morning: parent.sim!.homeName, afternoon: parent.sim!.homeName, evening: parent.sim!.homeName, night: 'Asleep' },
          tx: parent.tx,
          ty: parent.ty,
          portraitSeed: intRange(rng, 1, 99999),
          dialogueHook: 'Giggles softly in their swaddling blanket.',
          sim: {
            gold: 0,
            savings: 0,
            rent: 0,
            employed: false,
            homeId: parent.sim!.homeId,
            homeName: parent.sim!.homeName,
            needs: { hunger: 18, energy: 90, social: 90, health: 96, safety: 95 },
            illness: null,
            illnessDays: 0,
            unemployedDays: 0,
            currentTask: 'Sleeping in cradle',
            currentLocation: parent.sim!.homeName,
            recentEvent: `Born to ${parent.name} & ${partner.name}`,
            peerLinks: [
              { npcId: parent.id, npcName: parent.name, kind: 'family', strength: 95 },
              { npcId: partner.id, npcName: partner.name, kind: 'family', strength: 95 },
            ],
            gossipBeliefs: [],
            grievingDays: 0,
          },
        };
        parent.familyIds.childIds.push(babyId);
        partner.familyIds.childIds.push(babyId);
        state.npcs.push(baby);
        pushNews(sim, state.day, state.year, 'life', `A child, ${baby.name}, was born to ${parent.name} & ${partner.name}!`, 'Full 84-day gestation completed.', `Millbrook population grows to ${aliveRes.length + 1}.`);
      }
    }
  }

  // Married Heartland couples may begin expecting (never instant birth!)
  if (rng() < 0.025 && aliveRes.length < 56) {
    const coupleParent = aliveRes.find(
      (n) =>
        n.age >= 22 &&
        n.age <= 40 &&
        n.familyIds.partnerId &&
        n.familyIds.partnerId !== 'player' &&
        n.familyIds.childIds.length < 2 &&
        !n.sim!.expecting,
    );
    if (coupleParent) {
      const partner = aliveRes.find((n) => n.id === coupleParent.familyIds.partnerId);
      if (partner && !partner.sim?.expecting) {
        coupleParent.sim!.expecting = {
          partnerId: partner.id,
          partnerName: partner.name,
          daysRemaining: GESTATION_DAYS,
        };
        coupleParent.sim!.recentEvent = `Expecting a child with ${shortNpcName(partner.name)} (${GESTATION_DAYS}d)`;
        pushNews(sim, state.day, state.year, 'life', `${coupleParent.name} & ${partner.name} are expecting a child.`, 'Married household ready for a family.', `Due in ${GESTATION_DAYS} days.`);
      }
    }
  }

  // Update summary snapshot for all 8 regions so war & economy ripple outward
  const summary: Record<string, { population: number; breadPrice: number; morale: number; warImpact: number }> = {};
  for (const rId of ['heartland', 'varos', 'sylwood', 'karn_peaks', 'ashen_wastes', 'pearl_coast', 'frostmarch', 'hollow_deep']) {
    const pop = state.npcs.filter((n) => n.alive && n.region === rId).length;
    const avgMood = pop > 0 ? Math.round(state.npcs.filter((n) => n.alive && n.region === rId).reduce((acc, n) => acc + n.mood, 0) / pop) : 50;
    const warImpact = state.war?.active ? state.war.intensity : 0;
    summary[rId] = {
      population: pop,
      breadPrice: rId === 'heartland' ? sim.prices.oat_loaf : Math.round(8 * (warImpact > 0 ? 1.15 + warImpact * 0.1 : 1)),
      morale: clamp(avgMood - warImpact * 8, 5, 100),
      warImpact,
    };
  }
  state.regionSummaries = summary;

  // Autonomous NPC stall opening or bankruptcy driven by local supply & crime
  if (sim.breadStock >= 20 && sim.crimeRate <= 25 && rng() < 0.025) {
    const entrepreneur = aliveRes.find((n) => !n.isMajor && n.sim!.gold >= 40 && n.age >= 20);
    if (entrepreneur) {
      entrepreneur.sim!.gold -= 15;
      pushNews(sim, state.day, state.year, 'economy', `${entrepreneur.name} opened a roadside craft stall in Millbrook.`, 'Low crime and steady bread encouraged investment.', 'More trade goods circulate in the square.');
    }
  } else if (sim.crimeRate >= 65 && sim.breadStock <= 4 && rng() < 0.03) {
    const struggling = aliveRes.find((n) => !n.isMajor && n.sim!.gold < 8 && n.job === 'merchant');
    if (struggling) {
      struggling.sim!.employed = false;
      pushNews(sim, state.day, state.year, 'economy', `${struggling.name}'s stall went bankrupt and closed.`, 'High theft and food shortages ruined trade margins.', 'Looking for steady farm or mill work.');
    }
  }

  // Final pass: update prices, shop states, and live routine tasks
  recalculateHeartlandPrices(sim, state.war);
  updateHeartlandShops(state);
  for (const npc of getHeartlandResidents(state)) {
    if (!npc.sim) continue;
    const rt = computeNpcRoutineTask(npc, state);
    npc.sim.currentTask = rt.task;
    npc.sim.currentLocation = rt.location;
  }
}

export function triggerGriefAroundDeath(state: GameState, deceased: NPCData, cause: string): void {
  const sim = state.heartlandSim;
  if (!sim) return;
  const grievers = getHeartlandResidents(state).filter(
    (n) =>
      n.alive &&
      n.sim &&
      n.id !== deceased.id &&
      (n.familyIds.partnerId === deceased.id || n.sim.peerLinks.some((l) => l.npcId === deceased.id)),
  );
  for (const g of grievers) {
    g.sim!.grievingDays = 7;
    g.mood = clamp(g.mood - 24, 0, 100);
    g.sim!.recentEvent = `Grieving the loss of ${deceased.name}`;
    g.memories.unshift({ day: state.day, text: `Mourned ${deceased.name} (${cause})`, delta: -12 });
    g.memories = g.memories.slice(0, 8);
  }
  pushNews(
    sim,
    state.day,
    state.year,
    'life',
    `${deceased.name} (${deceased.title ?? deceased.job}) has passed away.`,
    cause,
    grievers.length > 0 ? `${grievers.length} neighbor${grievers.length === 1 ? '' : 's'} are grieving.` : 'The village pauses in silence.',
  );
}

/**
 * Generates a compact before/after summary when skipping 7 days (or multiple days).
 */
export function buildVillageSummarySnapshot(state: GameState): {
  day: number;
  breadPrice: number;
  breadStock: number;
  flourStock: number;
  harvest: number;
  crime: number;
  treasury: number;
  newsCount: number;
} {
  ensureHeartlandSimulation(state);
  const s = state.heartlandSim!;
  return {
    day: state.day,
    breadPrice: s.prices.oat_loaf,
    breadStock: s.breadStock,
    flourStock: s.flourStock,
    harvest: Math.round(s.harvestQuality * 100),
    crime: Math.round(s.crimeRate),
    treasury: Math.round(s.treasury),
    newsCount: s.news.length,
  };
}

export function finalizeVillageSummary(
  state: GameState,
  before: ReturnType<typeof buildVillageSummarySnapshot>,
): VillageChangeSummary {
  const s = state.heartlandSim!;
  const recentNews = s.news.filter((n) => n.day > before.day).slice(0, 10);
  const summary: VillageChangeSummary = {
    fromDay: before.day,
    toDay: state.day,
    breadPriceBefore: before.breadPrice,
    breadPriceAfter: s.prices.oat_loaf,
    breadStockBefore: before.breadStock,
    breadStockAfter: s.breadStock,
    flourBefore: before.flourStock,
    flourAfter: s.flourStock,
    harvestBefore: before.harvest,
    harvestAfter: Math.round(s.harvestQuality * 100),
    crimeBefore: before.crime,
    crimeAfter: Math.round(s.crimeRate),
    treasuryBefore: before.treasury,
    treasuryAfter: Math.round(s.treasury),
    changes: recentNews.map((n) => `${n.headline}${n.effect ? ` → ${n.effect}` : ''}`),
  };
  s.lastSummary = summary;
  return summary;
}

/**
 * Live dynamic price lookup used by Market UI and buying logic.
 */
export function getDynamicItemPrice(state: GameState, itemId: string, baseValue: number): number {
  if (state.player.region !== 'heartland' || !state.heartlandSim) return baseValue;
  const map = state.heartlandSim.prices as Record<string, number | undefined>;
  return map[itemId] ?? baseValue;
}

/**
 * Builds rich, varied, locally computed dialogue reflecting mood, trust, time, illness,
 * recent player memories, WRONG gossip rumors, and live village economy events!
 */
export function buildDynamicNpcDialogue(npc: NPCData, state: GameState, interactionOffset = 0): string {
  const sim = npc.sim;
  const hour = Math.floor(state.hour);
  const greeting =
    hour < 12 ? 'Morning.' : hour < 17 ? 'Good afternoon.' : hour < 21 ? 'Evening.' : "Late to be out, isn't it?";

  if (!sim || npc.region !== 'heartland') {
    return npc.dialogueHook;
  }

  // Priority 1: Illness or Grief
  if (sim.illness) {
    return `${greeting} *coughs softly* I'm laid low with ${sim.illness} — staying off my feet until the clinic herbs kick in.`;
  }
  if (sim.grievingDays > 0) {
    return `${greeting} Forgive me if I'm quiet. ${sim.recentEvent}. Millbrook feels smaller tonight.`;
  }

  // Priority 2: Wrong or true gossip about the player!
  const rumorAboutPlayer = sim.gossipBeliefs.find((b) => b.subjectId === 'player' && state.day - b.day <= 14);
  if (rumorAboutPlayer && interactionOffset % 2 === 0) {
    if (!rumorAboutPlayer.truthful) {
      return `${greeting} Look... ${rumorAboutPlayer.sourceName.split(' ')[0]} told me: "${rumorAboutPlayer.claim}" I hope that's just loose tavern talk.`;
    }
    if (rumorAboutPlayer.sentiment < 0) {
      return `${greeting} Folks haven't forgotten what happened — "${rumorAboutPlayer.claim}" Keep your nose clean around here.`;
    }
    return `${greeting} Word travels fast! ${rumorAboutPlayer.sourceName.split(' ')[0]} mentioned: "${rumorAboutPlayer.claim}"`;
  }

  // Priority 3: Player's own latest memory with this NPC
  const lastMem = npc.memories[0];
  const villageSim = state.heartlandSim;

  // Pool of contextual reactive lines (rotates so it never repeats endlessly!)
  const pool: string[] = [];
  if (villageSim) {
    if (villageSim.breadStock <= 0) {
      pool.push(`${greeting} No bread on the bakery shelves today — ovens went cold. Folks are getting restless.`);
    } else if (villageSim.prices.oat_loaf >= 14) {
      pool.push(`${greeting} Can you believe oat loaves hit ${villageSim.prices.oat_loaf}g? With flour down to ${villageSim.flourStock}, everyone's pinching silver.`);
    }
    if (villageSim.crimeRate >= 35) {
      pool.push(`${greeting} Keep an eye on your purse. With prices up, thieves have been bold around the market.`);
    }
    if (villageSim.festivalToday) {
      pool.push(`${greeting} Happy ${villageSim.festivalToday}! Feels good to drop our tools and gather under the lanterns.`);
    }
  }

  if (lastMem && state.day - lastMem.day <= 5) {
    if (lastMem.delta > 0) {
      pool.push(`${greeting} Still glad about ${lastMem.text.toLowerCase()}. Good neighbors are rare when the sky's cracked.`);
    } else if (lastMem.delta < 0) {
      pool.push(`${greeting} I still remember when you "${lastMem.text.toLowerCase()}". Let's keep it civil.`);
    }
  }

  if (npc.relationTag === 'Spouse') {
    pool.push(`${greeting} Welcome back, love. I kept the hearth warm — how did today go?`);
  } else if (npc.trust >= 35 || npc.relationship >= 35) {
    pool.push(`${greeting} Always glad to see a friendly face. Right now I'm ${sim.currentTask.toLowerCase()}.`);
  } else if (npc.relationship < 0) {
    pool.push(`${greeting} Make it quick — I've got ${sim.currentTask.toLowerCase()} to finish.`);
  } else {
    pool.push(`${greeting} Busy day — ${sim.currentTask.toLowerCase()} at ${sim.currentLocation}.`);
  }

  const moodTag = npc.mood < 40 ? ' Things feel heavy lately.' : npc.mood > 78 ? ' Feeling hopeful today.' : '';
  const picked = pool[(state.day + npc.portraitSeed + interactionOffset) % pool.length];
  return `${picked}${moodTag}`;
}
