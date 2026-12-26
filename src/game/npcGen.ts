import regionsJson from '../data/regions.json';
import racesJson from '../data/races.json';
import careersJson from '../data/careers.json';
import storyJson from '../data/story.json';
import threadsJson from '../data/threads.json';
import type { CareerId, NPCData, RaceData, RaceId, RegionData, ThreadElement, ThreadStyle } from '../types/game';
import { createRng, intRange, pick } from './rng';

const FIRST_NAMES_BY_GENDER: Record<RaceId, { Female: string[]; Male: string[]; Nonbinary: string[] }> = {
  human: {
    Female: ['Mara', 'Lina', 'Clara', 'Tessa', 'Hanna', 'Sera', 'Mina', 'Iris'],
    Male: ['Owen', 'Ewan', 'Bram', 'Nolan', 'Gideon', 'Caleb', 'Tobin', 'Rowan'],
    Nonbinary: ['Rowan', 'Quinn', 'Ash', 'Ellis'],
  },
  elf: {
    Female: ['Elenya', 'Lyra', 'Sylvi', 'Iriel', 'Eira', 'Aerin'],
    Male: ['Thalir', 'Faelen', 'Caelum', 'Olen', 'Vaelis'],
    Nonbinary: ['Nym', 'Aerin', 'Lorin'],
  },
  dwarf: {
    Female: ['Dagna', 'Hilda', 'Brena', 'Ragna', 'Verna', 'Nori'],
    Male: ['Bori', 'Kori', 'Thraen', 'Garr', 'Ston', 'Orik'],
    Nonbinary: ['Kori', 'Nori', 'Riven'],
  },
  beastfolk: {
    Female: ['Rhea', 'Skye', 'Sable', 'Wren', 'Frey', 'Mora'],
    Male: ['Koda', 'Tarin', 'Ulf', 'Bryn', 'Tor', 'Krag'],
    Nonbinary: ['Skye', 'Wren', 'Bryn'],
  },
  tidefolk: {
    Female: ['Neris', 'Maris', 'Sola', 'Lura', 'Tala', 'Cori'],
    Male: ['Cove', 'Dorian', 'Brine', 'Kael', 'Reno', 'Vane'],
    Nonbinary: ['Cove', 'Cori', 'Tide'],
  },
  emberborn: {
    Female: ['Zara', 'Imani', 'Farah', 'Suri', 'Noor', 'Lale', 'Asha'],
    Male: ['Tariq', 'Rami', 'Malik', 'Darius', 'Kamil'],
    Nonbinary: ['Noor', 'Suri', 'Zain'],
  },
  mixed: {
    Female: ['Juno', 'Maya', 'Lumi', 'Vee', 'Opal'],
    Male: ['Soren', 'Ren', 'Kai', 'Nico', 'Zev'],
    Nonbinary: ['Ari', 'Ren', 'Tavi', 'Kai'],
  },
};

const LAST_NAMES: Record<RaceId, string[]> = {
  human: ['Aldridge', 'Miller', 'Ashford', 'Waverly', 'Bramwell', 'Hollis', 'Carter', 'Fenwick', 'Baird', 'Loomis', 'Harper', 'Thorne'],
  elf: ['Silversong', 'Leafstride', 'Mossveil', 'Dewlight', 'Starbough', 'Windwhisper', 'Moonbrook', 'Fernweaver'],
  dwarf: ['Ironmantle', 'Coppervein', 'Stonehand', 'Deepforge', 'Flintbeard', 'Anvilson', 'Goldpick', 'Coalborn'],
  beastfolk: ['Whiteclaw', 'Snowmane', 'Pinewatch', 'Stormpelt', 'Grayfang', 'Frostpaw', 'Ashrunner', 'Windhowl'],
  tidefolk: ['Tidecaller', 'Reefborn', 'Saltwind', 'Pearlfin', 'Wavecrest', 'Harborlight', 'Keelwright', 'Shellmender'],
  emberborn: ['Cinderveil', 'Glassmaker', 'Sunstride', 'Ashbloom', 'Kilnborn', 'Dunewalker', 'Opalcrest', 'Emberheart'],
  mixed: ['Crossroad', 'Hearthway', 'Loomkin', 'Bridgewater', 'Halfmoon', 'Clearthread', 'Starwell', 'Two-River'],
};

const PERSONALITIES = ['Kind', 'Practical', 'Curious', 'Witty', 'Stoic', 'Anxious', 'Proud', 'Generous', 'Reserved', 'Optimistic', 'Stubborn', 'Observant'];
const VALUES = ['Family honor', 'Fair trade', 'Quiet comfort', 'Knowledge', 'Mercy', 'Strength', 'Freedom', 'Loyalty', 'Craft mastery', 'Faith'];
const FEARS = ['Losing a loved one to a Thread-snap', 'Winter famine', 'Unpaid debts', 'Loneliness', 'War reaching home', 'Dark ruins', 'Being forgotten'];
const GOALS = ['Expand the family workshop', 'Save enough for a coastal voyage', 'Train an apprentice', 'Pay off a debt', 'Marry for love', 'Uncover old songs', 'Keep neighbors fed'];
const SECRETS = [
  'Keeps a hidden ledger of favors owed by town elders.',
  'Once heard a snapped Thread whisper their own name.',
  'Secretly sends gold to a cousin in Varos.',
  'Has been hoarding grain in case the sky fractures wider.',
  'Refused a noble’s bribe last season.',
  'Found a strange brass shard by the river ford.',
  'Quietly pines for a rival shopkeeper.',
  'Knows who painted graffiti on the magistrate’s door.',
];

const OUTFIT_COLORS = ['#4a5d4a', '#7a4a3a', '#3d5270', '#8c6d3f', '#5d456b', '#4e6f73', '#805545', '#52575e'];
const TOOL_BY_JOB: Record<string, string> = {
  healer: 'Salve', surgeon: 'Scalpel', blacksmith: 'Hammer', farmer: 'Hoe', fisher: 'Rod',
  hunter: 'Bow', cook: 'Ladle', baker: 'Peel', merchant: 'Scale', tailor: 'Needle',
  builder: 'Trowel', miner: 'Pick', alchemist: 'Vial', teacher: 'Chalk', scholar: 'Tome',
  judge: 'Gavel', guard: 'Halberd', soldier: 'Spear', knight: 'Blade', sailor: 'Rope',
  bard: 'Lute', artist: 'Brush', priest: 'Bell', ruler: 'Signet', thief: 'Lockpick',
};

export function generateAllNpcs(seed: number): NPCData[] {
  const rng = createRng(seed + 777);
  const regions = regionsJson as RegionData[];
  const races = racesJson as RaceData[];
  const raceMap = new Map(races.map((r) => [r.id, r]));
  const careerIds = (careersJson as Array<{ id: CareerId }>).map((c) => c.id);
  const elements = (threadsJson.elements as Array<{ id: ThreadElement }>).map((e) => e.id);
  const styles = (threadsJson.styles as Array<{ id: ThreadStyle }>).map((s) => s.id);

  const npcs: NPCData[] = [];

  // 1. Add all 40 handcrafted major NPCs
  for (const m of storyJson.majorNpcs) {
    const region = regions.find((r) => r.id === m.region) ?? regions[0];
    const race = raceMap.get(m.race as RaceId) ?? races[0];
    const lm = region.landmarks.find((l) => l.id === m.homeLandmark) ?? region.landmarks[0];
    npcs.push({
      id: m.id,
      name: m.name,
      gender: m.gender as NPCData['gender'],
      race: m.race as RaceId,
      age: m.age,
      maxAge: intRange(rng, race.lifespan[0], race.lifespan[1]),
      alive: true,
      isMajor: true,
      region: region.id,
      homeLandmark: lm.name,
      job: m.job as CareerId,
      title: m.title,
      personality: m.personality,
      values: m.values,
      fear: m.fear,
      goal: m.goal,
      secret: m.secret,
      threadElement: m.threadElement as ThreadElement,
      threadStyle: m.threadStyle as ThreadStyle,
      skinTone: pick(rng, race.skinTones),
      hairColor: pick(rng, race.hairColors),
      outfitColor: race.accentColor,
      toolIcon: TOOL_BY_JOB[m.job] ?? 'Charm',
      mood: intRange(rng, 55, 85),
      relationship: m.id === 'npc_sylvie' || m.id === 'npc_tamsin' ? 28 : m.id === 'npc_maren' ? 20 : 8,
      trust: m.id === 'npc_sylvie' ? 30 : 12,
      debt: 0,
      grudge: 0,
      relationTag: m.id === 'npc_sylvie' ? 'Mentor' : m.id === 'npc_tamsin' ? 'Friend' : 'Acquaintance',
      familyIds: { parentIds: [], childIds: [] },
      memories: [],
      schedule: {
        morning: lm.name,
        afternoon: `${region.towns[0]} Square`,
        evening: region.landmarks.find((l) => l.kind === 'inn')?.name ?? lm.name,
        night: lm.name,
      },
      tx: Math.max(8, Math.min(36, lm.tx + intRange(rng, -2, 2))),
      ty: Math.max(8, Math.min(26, lm.ty + intRange(rng, 1, 3))),
      portraitSeed: intRange(rng, 1, 99999),
      dialogueHook: m.dialogueHook,
      questOffer: {
        id: `q_${m.id}`,
        title: m.job === 'healer' || m.job === 'surgeon' ? `Clinic Aid for ${m.name.split(' ')[0]}` : `Errand for ${m.name.split(' ')[0]}`,
        description: `${m.name} asks for your help resolving a pressing matter in ${region.name}.`,
        rewardGold: 45 + intRange(rng, 10, 45),
        rewardXp: 40 + intRange(rng, 10, 30),
        kind: m.job === 'healer' || m.job === 'surgeon' ? 'heal' : m.job === 'hunter' || m.job === 'guard' || m.job === 'soldier' ? 'hunt' : 'investigate',
      },
    });
  }

  // 2. Generate 304 additional residents across all 8 regions (38 per region -> 344 total NPCs!)
  const perRegion = 38;
  for (const region of regions) {
    const regionPool: NPCData[] = [];
    for (let i = 0; i < perRegion; i++) {
      const usePrimary = rng() < 0.72;
      const raceId: RaceId = usePrimary ? region.primaryRace : pick(rng, races).id;
      const race = raceMap.get(raceId) ?? races[0];
      const gender: NPCData['gender'] = rng() < 0.48 ? 'Female' : rng() < 0.94 ? 'Male' : 'Nonbinary';
      const first = pick(rng, FIRST_NAMES_BY_GENDER[raceId][gender]);
      const last = pick(rng, LAST_NAMES[raceId]);
      const maxAge = intRange(rng, race.lifespan[0], race.lifespan[1]);
      const age = intRange(rng, 8, Math.min(maxAge - 8, 72));
      const job = pick(rng, careerIds);
      const lm = pick(rng, region.landmarks);
      const town = pick(rng, region.towns);
      const npc: NPCData = {
        id: `gen_${region.id}_${i}`,
        name: `${first} ${last}`,
        gender,
        race: raceId,
        secondaryRace: raceId === 'mixed' ? pick(rng, races.filter((r) => r.id !== 'mixed')).id : undefined,
        age,
        maxAge,
        alive: true,
        isMajor: false,
        region: region.id,
        homeLandmark: `${town} · ${lm.name}`,
        job,
        personality: [pick(rng, PERSONALITIES), pick(rng, PERSONALITIES)],
        values: pick(rng, VALUES),
        fear: pick(rng, FEARS),
        goal: pick(rng, GOALS),
        secret: pick(rng, SECRETS),
        threadElement: pick(rng, elements.filter((e) => e !== 'Null')),
        threadStyle: pick(rng, styles),
        skinTone: pick(rng, race.skinTones),
        hairColor: pick(rng, race.hairColors),
        outfitColor: pick(rng, OUTFIT_COLORS),
        toolIcon: TOOL_BY_JOB[job] ?? 'Pack',
        mood: intRange(rng, 40, 88),
        relationship: intRange(rng, -5, 16),
        trust: intRange(rng, 0, 15),
        debt: 0,
        grudge: 0,
        relationTag: 'Stranger',
        familyIds: { parentIds: [], childIds: [] },
        memories: [],
        schedule: {
          morning: lm.name,
          afternoon: `${town} Market`,
          evening: 'Home Hearth',
          night: 'Asleep',
        },
        tx: Math.max(9, Math.min(35, lm.tx + intRange(rng, -4, 4))),
        ty: Math.max(9, Math.min(26, lm.ty + intRange(rng, -2, 4))),
        portraitSeed: intRange(rng, 1, 99999),
        dialogueHook: `Busy day in ${town}. Keeping my ${job} tools sharp while folks whisper about the cracked sky.`,
      };
      regionPool.push(npc);
      npcs.push(npc);
    }

    // Wire a few realistic local marriages so families exist organically
    for (let j = 0; j + 1 < regionPool.length; j += 6) {
      const a = regionPool[j];
      const b = regionPool[j + 1];
      if (a.age >= 20 && b.age >= 20) {
        a.familyIds.partnerId = b.id;
        b.familyIds.partnerId = a.id;
      }
    }
  }

  return npcs;
}
