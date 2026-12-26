import racesJson from '../data/races.json';
import regionsJson from '../data/regions.json';
import illnessesJson from '../data/illnesses.json';
import type {
  ClinicPatient,
  GameState,
  RaceData,
  RaceId,
  RegionData,
  RegionId,
  ThreadElement,
  Weather,
} from '../types/game';
import { generateAllNpcs } from './npcGen';
import { createRng, intRange, pick } from './rng';
import { computeThreadName, getLifeStage, getSeasonForDay, SAVE_VERSION } from './rules';
import { ensureHeartlandSimulation } from './villageSim';
import { ensureHumanLifeState } from './humanLife';
import { ensureRealmState } from './realmSystems';
import { ensureAllRegionSims } from './regionalSim';
import { sanitizeUserText } from './storage';
import { ensureTutorialState } from './tutorial';

export interface CharacterCreationOptions {
  name: string;
  gender?: 'Female' | 'Male' | 'Nonbinary';
  race: RaceId;
  secondaryRace?: RaceId;
  background: string;
  startingElement: ThreadElement;
  startingAge?: number;
}

export const BACKGROUNDS: Array<{
  id: string;
  name: string;
  bonus: string;
  gold: number;
  items: Record<string, number>;
  career: 'farmer' | 'healer' | 'blacksmith' | 'bard' | 'fisher' | 'scholar';
  stat: { str?: number; int?: number; cha?: number; end?: number; agi?: number };
}> = [
  { id: 'Miller', name: 'Miller’s Household', bonus: '+30 gold, starts with Wheat & Oat Loaves', gold: 75, items: { wheat: 4, oat_loaf: 3, wild_herbs: 2 }, career: 'farmer', stat: { end: 2 } },
  { id: 'Apothecary', name: 'Village Apothecary', bonus: '+Herbal Salve, Bandages, Healer career lead', gold: 65, items: { herbal_salve: 2, bandage_roll: 2, calm_tonic: 1, wild_herbs: 3, field_kit: 1 }, career: 'healer', stat: { int: 2 } },
  { id: 'Smithy', name: 'Smith’s Apprentice', bonus: 'Iron Ore, Leather Jerkin, Blacksmith start', gold: 60, items: { iron_ore: 3, oak_timber: 2, ration: 2 }, career: 'blacksmith', stat: { str: 2 } },
  { id: 'Wandering Bard', name: 'Road Minstrel', bonus: '+Charisma, Silk Ribbon gift, Bard start', gold: 80, items: { silk_ribbon: 2, oat_loaf: 2, ration: 2 }, career: 'bard', stat: { cha: 2 } },
  { id: 'Harbor Orphan', name: 'River & Harbor Urchin', bonus: '+Agility, Fishing Rod, swift survival', gold: 50, items: { fishing_rod: 1, river_trout: 2, ration: 3 }, career: 'fisher', stat: { agi: 2 } },
  { id: 'Noble Bastard', name: 'Disowned Capital Scion', bonus: '+110 gold, Amber Locket, high stress start', gold: 125, items: { amber_locket: 1, saffron_tart: 2, bandage_roll: 1 }, career: 'scholar', stat: { cha: 1, int: 1 } },
];

export function generateClinicPatients(state: GameState, count = 4): ClinicPatient[] {
  const rng = createRng(state.seed + state.day * 31 + state.year * 97);
  const localNpcs = state.npcs.filter(
    (n) => n.alive && n.region === state.player.region && !(n.isMajor && (n.job === 'healer' || n.job === 'surgeon')),
  );
  const illnesses = illnessesJson;
  const pool = localNpcs.length >= count ? localNpcs : state.npcs.filter((n) => n.alive);
  const patients: ClinicPatient[] = [];
  for (let i = 0; i < count; i++) {
    const npc = pool[(i * 3 + state.day) % pool.length];
    const illness = pick(rng, illnesses);
    patients.push({
      id: `pat_${state.day}_${i}`,
      npcId: npc.id,
      name: npc.name,
      age: npc.age,
      race: npc.race,
      illnessId: illness.id,
      revealedSymptoms: [illness.symptoms[0]],
      diagnosed: false,
      treated: false,
      fee: illness.fee,
    });
  }
  return patients;
}

export function createInitialState(opts: CharacterCreationOptions): GameState {
  const seed = Math.floor(Math.random() * 900000) + 100000;
  const rng = createRng(seed);
  const races = racesJson as RaceData[];
  const race = races.find((r) => r.id === opts.race) ?? races[0];
  const bg = BACKGROUNDS.find((b) => b.id === opts.background) ?? BACKGROUNDS[0];
  const age = opts.startingAge ?? 18;
  const maxAge = intRange(rng, race.lifespan[0], race.lifespan[1]);
  const npcs = generateAllNpcs(seed);

  const player: GameState['player'] = {
    name: sanitizeUserText(opts.name, 24, 'Aevan'),
    gender: opts.gender ?? 'Female',
    race: opts.race,
    secondaryRace: opts.secondaryRace,
    background: bg.name,
    inheritedTraits: ['Unwoven Birth', race.strengths[0]],
    skinTone: race.skinTones[0],
    hairColor: race.hairColors[0],
    outfitColor: race.accentColor,
    age,
    maxAge,
    birthYear: 1 - age,
    lifeStage: getLifeStage(age, opts.race),
    generation: 1,
    region: 'heartland',
    tx: 18,
    ty: 16,
    gold: bg.gold,
    bankGold: 25,
    taxOwed: 0,
    level: 1,
    xp: 0,
    health: 100,
    maxHealth: 100,
    hunger: 18,
    fatigue: 12,
    stress: 10,
    happiness: 78,
    reputation: 12,
    morality: 10,
    illness: null,
    injury: null,
    deathWarning: null,
    wantedLevel: 0,
    prisonDays: 0,
    stats: {
      str: 6 + race.statBonus.str + (bg.stat.str ?? 0),
      int: 6 + race.statBonus.int + (bg.stat.int ?? 0),
      cha: 6 + race.statBonus.cha + (bg.stat.cha ?? 0),
      end: 6 + race.statBonus.end + (bg.stat.end ?? 0),
      agi: 6 + race.statBonus.agi + (bg.stat.agi ?? 0),
    },
    career: {
      id: bg.career,
      rank: 0,
      xp: 0,
      ownsBusiness: false,
      businessIncome: 0,
      shiftsWorked: 0,
    },
    thread: {
      element: opts.startingElement,
      style: opts.startingElement === 'Null' ? 'Mend' : 'Weave',
      costType: 'Stamina',
      level: 1,
      xp: 0,
      unlockedNodes: [],
      mutations: opts.startingElement === 'Null' ? ['Gilded Silence'] : [],
      name: computeThreadName(opts.startingElement, opts.startingElement === 'Null' ? 'Mend' : 'Weave'),
      resonance: 10,
    },
    inventory: {
      wooden_staff: 1,
      linen_tunic: 1,
      ...bg.items,
    },
    equippedWeapon: 'wooden_staff',
    equippedArmor: 'linen_tunic',
    properties: [],
    pets: [],
    transports: ['foot'],
    activeTransport: 'foot',
    companionId: null,
    visitedRegions: ['heartland'],
    discoveredSecrets: [],
    defeatedBosses: [],
  };

  const state: GameState = {
    version: SAVE_VERSION,
    seed,
    day: 1,
    year: 1,
    season: getSeasonForDay(1),
    hour: 9,
    weather: 'Clear',
    player,
    story: {
      act: 1,
      actProgress: 10,
      flags: {},
      ending: null,
      threadsSnappedTotal: 14,
    },
    npcs,
    familyTree: [
      { id: 'fam_p1', name: `Elias (${bg.name.split(' ')[0]})`, race: opts.race, relation: 'Parent', birthYear: -26, age: 44, alive: true, career: bg.career, traits: ['Steady Hands'], thread: 'Briar Weave', parentIds: [] },
      { id: 'fam_p2', name: `Mina (${bg.name.split(' ')[0]})`, race: opts.secondaryRace ?? opts.race, relation: 'Parent', birthYear: -24, age: 42, alive: true, career: 'cook', traits: ['Warm Heart'], thread: 'Solar Mend', parentIds: [] },
      { id: 'fam_self', name: player.name, race: player.race, relation: 'Player', birthYear: player.birthYear, age: player.age, alive: true, career: player.career.id, traits: player.inheritedTraits, thread: player.thread.name, parentIds: ['fam_p1', 'fam_p2'] },
    ],
    quests: [
      {
        id: 'story_act1_clinic',
        title: 'The Quiet Deaths of Millbrook',
        description: 'Visit Dr. Sylvie Rowan at Hearthside Clinic or treat a patient via your Career menu.',
        sourceNpcId: 'npc_sylvie',
        region: 'heartland',
        kind: 'story',
        progress: 0,
        goal: 1,
        rewardGold: 55,
        rewardXp: 45,
        status: 'active',
      },
      {
        id: 'story_act1_reeve',
        title: 'Speak with Reeve Maren',
        description: 'Ask Reeve Maren Aldridge why the birth ledger from the night the sky cracked was locked away.',
        sourceNpcId: 'npc_maren',
        region: 'heartland',
        kind: 'story',
        progress: 0,
        goal: 1,
        rewardGold: 40,
        rewardXp: 35,
        status: 'active',
      },
      {
        id: 'side_harvest_work',
        title: 'Earn Your First Coin',
        description: 'Complete a work shift in any career or gather local resources around Heartland.',
        region: 'heartland',
        kind: 'career',
        progress: 0,
        goal: 1,
        rewardGold: 35,
        rewardXp: 25,
        status: 'active',
      },
    ],
    events: [
      {
        id: 'ev_millbrook_fever',
        title: 'Mild Hearth Fever Cluster',
        region: 'heartland',
        kind: 'plague',
        daysLeft: 12,
        description: 'Three households near the mill reported fevers. Clinic healers are sought.',
        resolved: false,
      },
      {
        id: 'ev_autumn_festival',
        title: 'Harvest Loom Day Approaching',
        region: 'heartland',
        kind: 'festival',
        daysLeft: 41,
        description: 'Lanterns and honeyed trout fill Millbrook each Autumn.',
        resolved: false,
      },
    ],
    clinicPatients: [],
    gossipFeed: [
      'Travelers say Queen Aurelia quietly doubled the royal physicians’ stipend in Varos.',
      'Elders in Heartland whisper that the sky-crack hummed faintly at midnight.',
      'Dwarven smiths in Karn Peaks are paying extra for Wheat and Clover Honey.',
      'Fishermen from Pearl Coast report glowing brass pylons beneath low tide.',
    ],
    log: [
      { day: 1, year: 1, text: `You begin life in Millbrook, Heartland, born under the cracked sky with no visible Thread.`, kind: 'story' },
      { day: 1, year: 1, text: `Move with WASD or arrows. Press E near villagers or doors to interact.`, kind: 'info' },
    ],
    combat: null,
    interior: null,
    deathCause: null,
    muted: false,
    activeSlot: 1,
    lastSavedAt: null,
  };

  state.clinicPatients = generateClinicPatients(state, 4);
  ensureHeartlandSimulation(state);
  ensureHumanLifeState(state);
  ensureRealmState(state);
  ensureAllRegionSims(state);
  ensureTutorialState(state);
  return state;
}

export function pickRegionWeather(regionId: RegionId, seed: number, day: number): Weather {
  const region = (regionsJson as RegionData[]).find((r) => r.id === regionId) ?? (regionsJson as RegionData[])[0];
  const rng = createRng(seed + day * 17);
  const entries = Object.entries(region.weatherWeights) as Array<[Weather, number]>;
  const total = entries.reduce((sum, [, w]) => sum + w, 0);
  let r = rng() * total;
  for (const [weather, weight] of entries) {
    r -= weight;
    if (r <= 0) return weather;
  }
  return 'Clear';
}

export function getRegionData(regionId: RegionId): RegionData {
  return (regionsJson as RegionData[]).find((r) => r.id === regionId) ?? (regionsJson as RegionData[])[0];
}
