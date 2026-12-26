import regionsJson from '../data/regions.json';
import type {
  CareerId,
  GameState,
  NPCData,
  RegionData,
  RegionId,
  VillageNewsEntry,
  VillageShopState,
  VillageSimState,
} from '../types/game';
import { clamp, createRng, hashString, intRange, pick } from './rng';
import { ensureHeartlandSimulation, shortNpcName } from './villageSim';

export const ALL_SIM_REGIONS: RegionId[] = [
  'heartland',
  'varos',
  'sylwood',
  'karn_peaks',
  'ashen_wastes',
  'pearl_coast',
  'frostmarch',
  'hollow_deep',
];

const REGION_HOMES: Record<RegionId, string[]> = {
  heartland: ['Millbrook Lane Cottage', 'Riverbend Loft', 'Meadowlark Farmhouse', 'Oakbridge Steading'],
  varos: ['Upper Spire Townhouse', 'Lantern Quarter Flat', 'Gilded Row Manse', 'Old Wharf Tenement'],
  sylwood: ['Starleaf Bough-Home', 'Mossveil Hollow', 'Dewdrop Canopy Loft', 'Silverroot Hall'],
  karn_peaks: ['Anvil Terrace Delve', 'Ironhearth Vault', 'Granite Row Quarters', 'Brimstone Hearth'],
  ashen_wastes: ['Sunstone Courtyard', 'Red Dune Caravanserai', 'Emberwell Dwelling', 'Ochre Arch House'],
  pearl_coast: ['Tideglass Boathouse', 'Coral Pier Cottage', 'Saltwind Terrace', 'Harborlight Loft'],
  frostmarch: ['Timberwolf Longhouse', 'Snowpine Lodge', 'Hearthfire Den', 'Icebrook Cabin'],
  hollow_deep: ['Echo Ward Refuge', 'Lantern Arch Cell', 'Warden Keep Quarters', 'Riftstone Loft'],
};

const BASE_WAGES: Partial<Record<CareerId, number>> = {
  ruler: 28,
  judge: 22,
  surgeon: 22,
  healer: 18,
  blacksmith: 18,
  merchant: 20,
  knight: 20,
  guard: 15,
  soldier: 14,
  baker: 16,
  farmer: 13,
  fisher: 13,
  miner: 16,
  scholar: 16,
  priest: 13,
};

function regionName(id: RegionId): string {
  return (regionsJson as RegionData[]).find((r) => r.id === id)?.name ?? id.replace('_', ' ');
}

function pushRegionNews(
  sim: VillageSimState,
  day: number,
  year: number,
  category: VillageNewsEntry['category'],
  headline: string,
  cause?: string,
  effect?: string,
) {
  sim.news.unshift({
    id: `rnews_${sim.regionId}_${day}_${sim.news.length}_${hashString(headline) % 999}`,
    day,
    year,
    category,
    headline,
    cause,
    effect,
  });
  if (sim.news.length > 50) sim.news.length = 50;
}

export function getRegionResidents(state: GameState, regionId: RegionId): NPCData[] {
  return state.npcs.filter((n) => n.region === regionId);
}

function computeRegionShops(regionId: RegionId, sim: VillageSimState, residents: NPCData[], hour: number): VillageShopState[] {
  const rLabel = regionName(regionId);
  const openHours = hour >= 7 && hour < 20;
  const healthyBaker = residents.find((n) => n.alive && !n.sim?.illness && (n.job === 'baker' || n.job === 'cook'));
  const healthySmith = residents.find((n) => n.alive && !n.sim?.illness && (n.job === 'blacksmith' || n.job === 'miner'));
  const healthyHealer = residents.find((n) => n.alive && !n.sim?.illness && (n.job === 'healer' || n.job === 'surgeon' || n.job === 'alchemist'));
  return [
    {
      id: 'bakery',
      name: `${rLabel} Bakery`,
      openHours: [7, 20],
      workerIds: healthyBaker ? [healthyBaker.id] : [],
      isOpen: openHours && Boolean(healthyBaker) && sim.breadStock > 0,
      statusReason: !openHours ? 'Closed for the night.' : !healthyBaker ? 'Short on healthy bakers.' : sim.breadStock <= 0 ? 'Out of bread stock.' : 'Open and trading.',
    },
    {
      id: 'smithy',
      name: `${rLabel} Forge & Works`,
      openHours: [7, 19],
      workerIds: healthySmith ? [healthySmith.id] : [],
      isOpen: openHours && Boolean(healthySmith),
      statusReason: !openHours ? 'Fires banked until dawn.' : !healthySmith ? 'Master smith away or ill.' : 'Anvils ringing.',
    },
    {
      id: 'clinic',
      name: `${rLabel} Apothecary`,
      openHours: [7, 21],
      workerIds: healthyHealer ? [healthyHealer.id] : [],
      isOpen: openHours && Boolean(healthyHealer),
      statusReason: !openHours ? 'Quiet overnight.' : !healthyHealer ? 'No healer on duty.' : 'Accepting patients.',
    },
  ];
}

function hydrateRegionNpcs(state: GameState, regionId: RegionId, residents: NPCData[]) {
  const homes = REGION_HOMES[regionId];
  const rng = createRng(hashString(`hydrate_${regionId}_${state.seed}`));
  for (let i = 0; i < residents.length; i++) {
    const npc = residents[i];
    if (npc.sim) continue;
    const homeName = homes[i % homes.length];
    npc.sim = {
      homeId: `home_${regionId}_${i % homes.length}`,
      homeName,
      gold: intRange(rng, 18, 95),
      savings: intRange(rng, 15, 220),
      rent: intRange(rng, 4, 9),
      employed: npc.age >= 14,
      unemployedDays: 0,
      illness: null,
      illnessDays: 0,
      needs: {
        hunger: intRange(rng, 15, 42),
        energy: intRange(rng, 55, 92),
        social: intRange(rng, 45, 85),
        health: intRange(rng, 72, 100),
        safety: intRange(rng, 58, 95),
      },
      currentTask: npc.age < 14 ? 'Playing & lessons' : `Working as ${npc.job}`,
      currentLocation: npc.age < 14 ? homeName : `${regionName(regionId)} Square`,
      grievingDays: 0,
      recentEvent: 'Settled into daily routine',
      gossipBeliefs: [],
      peerLinks: [],
      expecting: null,
    };
  }
  // Connect organic peer links inside each region
  for (let i = 0; i < residents.length; i++) {
    const a = residents[i];
    if (!a.sim || a.sim.peerLinks.length >= 2 || residents.length < 2) continue;
    const b = residents[(i + 1 + (i % 3)) % residents.length];
    if (!b.sim || b.id === a.id) continue;
    if (!a.sim.peerLinks.some((l) => l.npcId === b.id)) {
      const kind = rng() < 0.7 ? 'friend' : 'rival';
      a.sim.peerLinks.push({ npcId: b.id, npcName: b.name, kind, strength: intRange(rng, 35, 82) });
    }
  }
}

export function ensureRegionSim(state: GameState, regionId: RegionId): VillageSimState {
  if (regionId === 'heartland') {
    ensureHeartlandSimulation(state);
    state.regionalSims = state.regionalSims ?? {};
    state.regionalSims.heartland = state.heartlandSim!;
    return state.heartlandSim!;
  }
  state.regionalSims = state.regionalSims ?? {};
  const residents = getRegionResidents(state, regionId);
  hydrateRegionNpcs(state, regionId, residents);

  if (!state.regionalSims[regionId]) {
    const rng = createRng(hashString(`sim_${regionId}_${state.seed}`));
    const sim: VillageSimState = {
      regionId,
      harvestQuality: 0.85 + rng() * 0.35,
      wheatStock: intRange(rng, 22, 42),
      flourStock: intRange(rng, 16, 30),
      breadStock: intRange(rng, 18, 34),
      herbStock: intRange(rng, 12, 24),
      oreStock: intRange(rng, 14, 34),
      treasury: intRange(rng, 120, 320),
      crimeRate: intRange(rng, 8, 26),
      theftCount: 0,
      daysWithoutBaker: 0,
      daysWithoutMiller: 0,
      festivalToday: null,
      prices: {
        oat_loaf: intRange(rng, 7, 11),
        wheat: intRange(rng, 4, 7),
        herb_broth: intRange(rng, 12, 16),
        herbal_salve: intRange(rng, 22, 28),
        iron_sword: intRange(rng, 58, 76),
      },
      shops: [],
      news: [
        {
          id: `rinit_${regionId}_1`,
          day: state.day,
          year: state.year,
          category: 'economy',
          headline: `${regionName(regionId)} markets opened with local caravans trading normally.`,
          cause: 'Regional guilds balanced supply.',
          effect: `${residents.length} tracked residents active.`,
        },
      ],
      lastSummary: null,
    };
    sim.shops = computeRegionShops(regionId, sim, residents, state.hour);
    state.regionalSims[regionId] = sim;
  }
  return state.regionalSims[regionId]!;
}

export function ensureAllRegionSims(state: GameState): void {
  for (const rId of ALL_SIM_REGIONS) {
    ensureRegionSim(state, rId);
  }
}

function updateRegionRoutineTasks(state: GameState, residents: NPCData[], regionId: RegionId) {
  const hour = state.hour;
  const rLabel = regionName(regionId);
  for (const n of residents) {
    if (!n.sim || !n.alive) continue;
    if (n.sim.illness) {
      n.sim.currentTask = `Resting (${n.sim.illness})`;
      n.sim.currentLocation = n.sim.homeName;
    } else if (hour >= 21 || hour < 6) {
      n.sim.currentTask = 'Sleeping at home';
      n.sim.currentLocation = n.sim.homeName;
    } else if (hour >= 6 && hour < 8) {
      n.sim.currentTask = 'Breakfast & morning chores';
      n.sim.currentLocation = n.sim.homeName;
    } else if (hour >= 8 && hour < 17) {
      n.sim.currentTask = n.sim.employed ? `Working (${n.job})` : 'Seeking work in square';
      n.sim.currentLocation = `${rLabel} Market`;
    } else {
      n.sim.currentTask = 'Visiting neighbors & hearth';
      n.sim.currentLocation = `${rLabel} Inn`;
    }
  }
}

/**
 * Autonomous NPC Migration across the 8 regions of Aevum.
 * Residents leave famine, high crime, war, or unemployment and resettle in safer, thriving regions.
 */
export function runAutonomousNpcMigration(state: GameState): { moved: number; events: string[] } {
  ensureAllRegionSims(state);
  const rng = createRng(hashString(`mig_${state.seed}_${state.day}_${state.year}`));
  const events: string[] = [];
  let moved = 0;

  // Rank regions by livability score
  const scores = ALL_SIM_REGIONS.map((rId) => {
    const sim = state.regionalSims![rId]!;
    const warDrag = state.war?.active ? state.war.intensity * 9 : 0;
    const score =
      sim.breadStock * 1.4 -
      sim.crimeRate * 0.9 -
      warDrag +
      (state.realm?.standings[rId]?.projects.length ?? 0) * 8;
    return { rId, sim, score };
  }).sort((a, b) => a.score - b.score);

  const worst = scores[0];
  const best = scores[scores.length - 1];
  if (!worst || !best || worst.rId === best.rId) return { moved: 0, events };

  // Migrate when hardship gap exists (famine, war, high crime, or unemployed resident)
  const hardship = worst.sim.breadStock <= 10 || worst.sim.crimeRate >= 35 || Boolean(state.war?.active) || best.score - worst.score >= 16;
  if (!hardship) return { moved: 0, events };

  const candidates = state.npcs.filter(
    (n) =>
      n.alive &&
      !n.isMajor &&
      n.region === worst.rId &&
      n.age >= 18 &&
      n.age <= 58 &&
      n.familyIds.partnerId !== 'player' &&
      n.sim &&
      (!n.sim.employed || n.sim.needs.safety < 58 || n.mood < 58 || rng() < 0.35),
  );
  if (candidates.length === 0) return { moved: 0, events };

  const migrant = pick(rng, candidates);
  const originName = regionName(worst.rId);
  const destName = regionName(best.rId);
  const destHomes = REGION_HOMES[best.rId];
  const newHome = pick(rng, destHomes);

  const reason = state.war?.active
    ? 'fleeing war tensions'
    : worst.sim.breadStock <= 10
      ? 'seeking affordable bread'
      : worst.sim.crimeRate >= 35
        ? 'escaping rising crime'
        : 'seeking steadier work';

  migrant.region = best.rId;
  migrant.sim!.homeName = newHome;
  migrant.sim!.homeId = `home_${best.rId}_${destHomes.indexOf(newHome)}`;
  migrant.sim!.employed = true;
  migrant.sim!.needs.safety = clamp(migrant.sim!.needs.safety + 18, 0, 100);
  migrant.mood = clamp(migrant.mood + 10, 0, 100);
  migrant.sim!.recentEvent = `Migrated from ${originName} (${reason})`;
  migrant.memories.unshift({ day: state.day, text: `Migrated from ${originName} to ${destName}`, delta: 6 });
  migrant.memories = migrant.memories.slice(0, 8);

  const headline = `${migrant.name} (${migrant.job}) migrated from ${originName} to ${destName}.`;
  pushRegionNews(worst.sim, state.day, state.year, 'life', `${migrant.name} departed ${originName} for ${destName}.`, reason, `${destName} offers safer work & grain.`);
  pushRegionNews(best.sim, state.day, state.year, 'life', `${migrant.name} arrived in ${destName} from ${originName}.`, reason, `Settled in ${newHome}.`);

  state.migrationLog = state.migrationLog ?? [];
  state.migrationLog.unshift(`Y${state.year} D${state.day}: ${headline} (${reason}).`);
  state.migrationLog = state.migrationLog.slice(0, 40);

  moved = 1;
  events.push(headline);
  return { moved, events };
}

export function tickAllRegionSimsDay(state: GameState): void {
  ensureAllRegionSims(state);
  const warMult = state.war?.active ? state.war.priceMultiplierBread : 1;
  const rng = createRng(hashString(`tick_regions_${state.seed}_${state.day}`));

  for (const rId of ALL_SIM_REGIONS) {
    if (rId === 'heartland') continue; // Heartland already ticks via tickHeartlandDay
    const sim = state.regionalSims![rId]!;
    const residents = getRegionResidents(state, rId);
    const alive = residents.filter((n) => n.alive);

    // Harvest drift + production chain
    const seasonShift = state.season === 'Autumn' ? 0.14 : state.season === 'Winter' ? -0.14 : state.season === 'Spring' ? 0.05 : 0.02;
    sim.harvestQuality = clamp(sim.harvestQuality + (rng() - 0.5) * 0.14 + seasonShift * 0.1, 0.38, 1.4);
    const farmers = alive.filter((n) => !n.sim?.illness && (n.job === 'farmer' || n.job === 'fisher' || n.job === 'hunter')).length;
    const bakers = alive.filter((n) => !n.sim?.illness && (n.job === 'baker' || n.job === 'cook')).length;
    const wheatDelta = Math.round(Math.max(1, farmers) * 1.4 * sim.harvestQuality);
    sim.wheatStock = clamp(sim.wheatStock + wheatDelta - Math.round(alive.length * 0.16), 0, 120);
    const flourDelta = Math.min(sim.wheatStock, Math.max(2, Math.round(sim.wheatStock * 0.18)));
    sim.flourStock = clamp(sim.flourStock + flourDelta - Math.max(1, bakers * 2), 0, 100);
    const baked = Math.min(sim.flourStock + 1, Math.max(1, bakers * 3));
    sim.breadStock = clamp(sim.breadStock + baked - Math.round(alive.length * 0.19), 0, 110);

    // Prices react to scarcity & war
    const breadScarcity = sim.breadStock < 8 ? 5 : sim.breadStock < 16 ? 2 : sim.breadStock > 42 ? -1 : 0;
    const projectDiscount = state.realm?.standings[rId]?.projects.includes('well') ? 1 : 0;
    sim.prices.oat_loaf = clamp(Math.round((8 + breadScarcity - projectDiscount) * warMult), 4, 30);
    sim.prices.iron_sword = clamp(Math.round(64 * (state.war?.active ? state.war.priceMultiplierIron : 1)), 42, 120);

    // Residents earn wages, eat, pay rent/tax, fall ill/heal
    for (const n of alive) {
      if (!n.sim) continue;
      if (n.sim.illness) {
        n.sim.illnessDays -= 1;
        n.sim.needs.health = clamp(n.sim.needs.health - 3, 20, 100);
        if (n.sim.illnessDays <= 0) {
          n.sim.illness = null;
          n.sim.needs.health = clamp(n.sim.needs.health + 14, 0, 100);
        }
      } else if (rng() < 0.008) {
        n.sim.illness = pick(rng, ['Hearth Fever', 'Chills', 'Dust Cough']);
        n.sim.illnessDays = intRange(rng, 2, 5);
      }

      if (n.sim.employed && !n.sim.illness) {
        const pay = BASE_WAGES[n.job] ?? 13;
        const tax = Math.max(1, Math.round(pay * 0.1));
        n.sim.gold += pay - tax;
        sim.treasury += tax;
        if (n.sim.gold > 80) {
          n.sim.savings += 8;
          n.sim.gold -= 8;
        }
      }
      // Food purchase & hunger
      if (sim.breadStock > 0 && n.sim.gold >= sim.prices.oat_loaf) {
        n.sim.gold -= Math.min(sim.prices.oat_loaf, 6);
        n.sim.needs.hunger = clamp(n.sim.needs.hunger - 14, 0, 100);
      } else {
        n.sim.needs.hunger = clamp(n.sim.needs.hunger + 12, 0, 100);
        n.mood = clamp(n.mood - 3, 10, 100);
      }
      // Occasional true/false rumor propagation
      if (rng() < 0.015 && alive.length >= 2) {
        const src = pick(rng, alive);
        if (src.id !== n.id) {
          const truthful = rng() > 0.28;
          const claim = truthful
            ? `${regionName(rId)} bread sits at ${sim.prices.oat_loaf}g today.`
            : `Word says ${shortNpcName(src.name)} hoarded grain at the docks.`;
          n.sim.gossipBeliefs.unshift({
            day: state.day,
            subjectId: src.id,
            subjectName: shortNpcName(src.name),
            claim,
            sentiment: truthful ? 1 : -4,
            truthful,
            sourceName: shortNpcName(src.name),
          });
          n.sim.gossipBeliefs = n.sim.gossipBeliefs.slice(0, 4);
        }
      }
    }

    // Crime reacts to hunger & treasury upkeep
    const hungryRatio = alive.length ? alive.filter((n) => (n.sim?.needs.hunger ?? 0) >= 55).length / alive.length : 0;
    sim.crimeRate = clamp(Math.round(sim.crimeRate + (hungryRatio > 0.25 ? 4 : -1) + (state.war?.active ? 2 : 0)), 4, 92);
    sim.treasury = Math.max(0, sim.treasury - Math.max(4, Math.round(alive.length * 0.45)));
    sim.shops = computeRegionShops(rId, sim, alive, state.hour);

    // Autonomous business news
    if (sim.breadStock >= 26 && sim.crimeRate <= 24 && rng() < 0.03 && alive.length > 0) {
      const m = pick(rng, alive);
      pushRegionNews(sim, state.day, state.year, 'economy', `${m.name} expanded a market stall in ${regionName(rId)}.`, 'Strong food supply and calm streets.', 'Trade morale improves.');
    } else if (sim.crimeRate >= 55 && rng() < 0.04 && alive.length > 0) {
      const m = pick(rng, alive);
      pushRegionNews(sim, state.day, state.year, 'crime', `Guards cited theft outside ${regionName(rId)} market involving ${shortNpcName(m.name)}'s wares.`, 'Food scarcity drove unrest.', 'Patrols tightened.');
    }

    updateRegionRoutineTasks(state, alive, rId);
  }

  // Trigger autonomous cross-region migration occasionally
  if (state.day % 3 === 0 || (state.war?.active && state.day % 2 === 0)) {
    runAutonomousNpcMigration(state);
  }

  // Keep summaries in sync with real live sims!
  const summary: Record<string, { population: number; breadPrice: number; morale: number; warImpact: number }> = {};
  for (const rId of ALL_SIM_REGIONS) {
    const sim = state.regionalSims![rId]!;
    const alive = state.npcs.filter((n) => n.alive && n.region === rId);
    const avgMood = alive.length > 0 ? Math.round(alive.reduce((a, n) => a + n.mood, 0) / alive.length) : 55;
    summary[rId] = {
      population: alive.length,
      breadPrice: sim.prices.oat_loaf,
      morale: clamp(avgMood - (state.war?.active ? state.war.intensity * 6 : 0), 5, 100),
      warImpact: state.war?.active ? state.war.intensity : 0,
    };
  }
  state.regionSummaries = summary;
}

export function buildAllRegionDialogue(npc: NPCData, state: GameState): string | null {
  if (!npc.sim || npc.region === 'heartland') return null;
  const sim = state.regionalSims?.[npc.region];
  const rLabel = regionName(npc.region);
  if (npc.sim.illness) {
    return `I'm resting indoors with ${npc.sim.illness} today... ${rLabel} folk watch out for one another.`;
  }
  if (npc.sim.gossipBeliefs.length > 0 && state.day % 2 === 0) {
    const rumor = npc.sim.gossipBeliefs[0];
    return `Heard from ${rumor.sourceName}: "${rumor.claim}"`;
  }
  if (sim && sim.breadStock <= 10) {
    return `Loaves are ${sim.prices.oat_loaf}g in ${rLabel} right now — folks are talking about leaving for greener valleys.`;
  }
  return `Life in ${rLabel} moves steady. I'm ${npc.sim.currentTask.toLowerCase()} around ${npc.sim.currentLocation}.`;
}
