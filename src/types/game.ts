export type RegionId =
  | 'heartland'
  | 'varos'
  | 'sylwood'
  | 'karn_peaks'
  | 'ashen_wastes'
  | 'pearl_coast'
  | 'frostmarch'
  | 'hollow_deep';

export type RaceId =
  | 'human'
  | 'elf'
  | 'dwarf'
  | 'beastfolk'
  | 'tidefolk'
  | 'emberborn'
  | 'mixed';

export type LifeStage = 'infant' | 'child' | 'teen' | 'adult' | 'elder';

export type Season = 'Spring' | 'Summer' | 'Autumn' | 'Winter';

export type Weather = 'Clear' | 'Overcast' | 'Rain' | 'Storm' | 'Snow' | 'Sandstorm' | 'Threadfall';

export type CareerId =
  | 'healer'
  | 'surgeon'
  | 'blacksmith'
  | 'farmer'
  | 'fisher'
  | 'hunter'
  | 'cook'
  | 'baker'
  | 'merchant'
  | 'tailor'
  | 'builder'
  | 'miner'
  | 'alchemist'
  | 'teacher'
  | 'scholar'
  | 'judge'
  | 'guard'
  | 'soldier'
  | 'knight'
  | 'sailor'
  | 'bard'
  | 'artist'
  | 'priest'
  | 'ruler'
  | 'thief';

export type ThreadElement = 'Solar' | 'Tide' | 'Briar' | 'Ash' | 'Stone' | 'Frost' | 'Echo' | 'Null';
export type ThreadStyle = 'Weave' | 'Blade' | 'Aegis' | 'Pulse' | 'Bind' | 'Mend';
export type ThreadCostType = 'Stamina' | 'Vitality' | 'Memory' | 'Gold' | 'Stress';

export type GameScreenState = 'title' | 'creator' | 'playing' | 'paused' | 'combat' | 'gameover';

export type ActiveModal =
  | null
  | 'dialogue'
  | 'map'
  | 'career'
  | 'inventory'
  | 'social'
  | 'journal'
  | 'thread'
  | 'life'
  | 'realm'
  | 'tactical_war'
  | 'throne_room'
  | 'debug'
  | 'save';

export type TransportMode = 'foot' | 'horse' | 'cart' | 'boat';

export interface RegionData {
  id: RegionId;
  name: string;
  subtitle: string;
  ruler: string;
  primaryRace: RaceId;
  mapX: number;
  mapY: number;
  seaAccess: boolean;
  palette: {
    ground: string;
    groundAlt: string;
    path: string;
    water: string;
    wall: string;
    roof: string;
    accent: string;
    foliage: string;
    ambient: string;
  };
  musicMood: 'pastoral' | 'regal' | 'sylvan' | 'forge' | 'desert' | 'maritime' | 'frost' | 'ruins';
  towns: string[];
  landmarks: Array<{ id: string; name: string; kind: 'clinic' | 'market' | 'forge' | 'shrine' | 'inn' | 'guild' | 'dock' | 'court' | 'ruin' | 'farm'; tx: number; ty: number }>;
  resources: string[];
  monsters: string[];
  laws: string[];
  foods: string[];
  festival: { name: string; season: Season; day: number; description: string };
  economy: { baseTaxRate: number; demand: string[]; supply: string[] };
  secrets: string[];
  connections: Array<{ to: RegionId; days: number; requiresBoat?: boolean }>;
  weatherWeights: Partial<Record<Weather, number>>;
}

export interface RaceData {
  id: RaceId;
  name: string;
  lifespan: number[];
  language: string;
  customs: string;
  strengths: string[];
  prejudices: Record<string, number>;
  skinTones: string[];
  hairColors: string[];
  accentColor: string;
  statBonus: { str: number; int: number; cha: number; end: number; agi: number };
}

export interface CareerData {
  id: CareerId;
  name: string;
  category: 'Medicine' | 'Craft' | 'Trade' | 'Civic' | 'Martial' | 'Lore' | 'Shadow';
  description: string;
  primaryStat: 'str' | 'int' | 'cha' | 'end' | 'agi';
  ranks: string[];
  basePay: number;
  risk: number;
  trainingCost: number;
  businessCost: number;
  businessName: string;
  minigameTitle: string;
  minigamePrompt: string;
  sampleQuest: string;
}

export interface ItemData {
  id: string;
  name: string;
  kind: 'food' | 'resource' | 'medicine' | 'weapon' | 'armor' | 'tool' | 'gift' | 'mount' | 'boat' | 'pet' | 'relic';
  value: number;
  region?: RegionId;
  description: string;
  hunger?: number;
  health?: number;
  fatigue?: number;
  stress?: number;
  happiness?: number;
  attack?: number;
  defense?: number;
  recipe?: Record<string, number>;
  transport?: TransportMode;
}

export interface ThreadPower {
  element: ThreadElement;
  style: ThreadStyle;
  costType: ThreadCostType;
  level: number;
  xp: number;
  unlockedNodes: string[];
  mutations: string[];
  name: string;
  resonance: number;
}

export interface ThreadNodeData {
  id: string;
  name: string;
  tier: 1 | 2 | 3;
  cost: number;
  bonus: string;
  requires?: string;
}

export interface MonsterData {
  id: string;
  name: string;
  habitat: RegionId;
  isBoss?: boolean;
  level: number;
  hp: number;
  attack: number;
  defense: number;
  speed: number;
  xp: number;
  gold: number;
  behavior: 'aggressive' | 'defensive' | 'cunning' | 'status' | 'pack';
  drops: string[];
  weakness: ThreadElement;
  description: string;
}

export interface IllnessData {
  id: string;
  name: string;
  symptoms: string[];
  severity: 1 | 2 | 3;
  contagious: boolean;
  treatment: string;
  cureItem: string;
  fee: number;
  description: string;
}

export interface NPCMemory {
  day: number;
  text: string;
  delta: number;
}

export type HelpKind = 'money' | 'food' | 'healing' | 'work' | 'rescue' | 'listening';

export type GratitudePersonalityStyle = 'grateful' | 'shy' | 'suspicious' | 'proud' | 'exploitative';

export type RomanceOrientation = 'women' | 'men' | 'any';

export interface RelationshipHistoryEntry {
  day: number;
  year: number;
  action: string;
  reaction: string;
  bondDelta: number;
  trustDelta: number;
  gratitudeDelta: number;
  romanceDelta: number;
}

export interface BondingProfile {
  gratitude: number; // 0..100
  reactionStyle: GratitudePersonalityStyle;
  orientation: RomanceOrientation;
  romanticSpark: number; // 0..100 (adults only)
  romanceStage: 'none' | 'hint' | 'letter' | 'confessed' | 'partner' | 'declined' | 'friends_only';
  sharedTimeCount: number;
  helpCounts: Partial<Record<HelpKind, number>>;
  lastHelpKind: HelpKind | null;
  lastHelpDay: number;
  flatteryCount: number;
  favorReady: boolean;
  familyInformed: boolean;
  discountPercent: number; // 0..25
  rescueUsed: boolean;
  history: RelationshipHistoryEntry[];
}

export interface NPCData {
  id: string;
  name: string;
  gender: 'Female' | 'Male' | 'Nonbinary';
  race: RaceId;
  secondaryRace?: RaceId;
  age: number;
  maxAge: number;
  alive: boolean;
  isMajor: boolean;
  region: RegionId;
  homeLandmark: string;
  job: CareerId;
  title?: string;
  personality: string[];
  values: string;
  fear: string;
  goal: string;
  secret: string;
  threadElement: ThreadElement;
  threadStyle: ThreadStyle;
  skinTone: string;
  hairColor: string;
  outfitColor: string;
  toolIcon: string;
  mood: number;
  relationship: number;
  trust: number;
  debt: number;
  grudge: number;
  relationTag: 'Stranger' | 'Acquaintance' | 'Friend' | 'Mentor' | 'Rival' | 'Partner' | 'Spouse' | 'Ex-Spouse' | 'Child' | 'Parent' | 'Sibling';
  familyIds: {
    partnerId?: string;
    parentIds: string[];
    childIds: string[];
  };
  memories: NPCMemory[];
  schedule: { morning: string; afternoon: string; evening: string; night: string };
  tx: number;
  ty: number;
  portraitSeed: number;
  dialogueHook: string;
  questOffer?: {
    id: string;
    title: string;
    description: string;
    rewardGold: number;
    rewardXp: number;
    kind: 'deliver' | 'hunt' | 'heal' | 'investigate' | 'mediate';
    target?: string;
  };
  sim?: NPCSimState;
  bonding?: BondingProfile;
}

export interface PeerLink {
  npcId: string;
  npcName: string;
  kind: 'friend' | 'rival' | 'couple' | 'debtor' | 'creditor' | 'family';
  strength: number;
  debtGold?: number;
}

export interface GossipBelief {
  day: number;
  subjectId: string;
  subjectName: string;
  claim: string;
  sentiment: number;
  truthful: boolean;
  sourceName: string;
}

export interface NPCSimState {
  gold: number;
  savings: number;
  rent: number;
  employed: boolean;
  homeId: string;
  homeName: string;
  needs: {
    hunger: number;
    energy: number;
    social: number;
    health: number;
    safety: number;
  };
  illness: string | null;
  illnessDays: number;
  unemployedDays: number;
  currentTask: string;
  currentLocation: string;
  recentEvent: string;
  peerLinks: PeerLink[];
  gossipBeliefs: GossipBelief[];
  grievingDays: number;
  expecting?: { partnerId: string; partnerName: string; daysRemaining: number } | null;
}

export interface VillageShopState {
  id: 'bakery' | 'market' | 'clinic' | 'smithy' | 'inn';
  name: string;
  openHours: [number, number];
  isOpen: boolean;
  workerIds: string[];
  statusReason: string;
}

export interface VillageNewsEntry {
  id: string;
  day: number;
  year: number;
  category: 'economy' | 'life' | 'gossip' | 'crime' | 'health' | 'festival' | 'job';
  headline: string;
  cause?: string;
  effect?: string;
}

export interface VillageChangeSummary {
  fromDay: number;
  toDay: number;
  breadPriceBefore: number;
  breadPriceAfter: number;
  breadStockBefore: number;
  breadStockAfter: number;
  flourBefore: number;
  flourAfter: number;
  harvestBefore: number;
  harvestAfter: number;
  crimeBefore: number;
  crimeAfter: number;
  treasuryBefore: number;
  treasuryAfter: number;
  changes: string[];
}

export interface VillageSimState {
  regionId: RegionId;
  harvestQuality: number;
  wheatStock: number;
  flourStock: number;
  breadStock: number;
  herbStock: number;
  oreStock: number;
  treasury: number;
  crimeRate: number;
  theftCount: number;
  daysWithoutBaker: number;
  daysWithoutMiller: number;
  festivalToday: string | null;
  prices: {
    oat_loaf: number;
    wheat: number;
    herb_broth: number;
    herbal_salve: number;
    iron_sword: number;
  };
  shops: VillageShopState[];
  news: VillageNewsEntry[];
  lastSummary: VillageChangeSummary | null;
}

export interface FamilyMemberRecord {
  id: string;
  name: string;
  race: RaceId;
  relation: 'Parent' | 'Player' | 'Spouse' | 'Child' | 'Heir';
  birthYear: number;
  age: number;
  alive: boolean;
  career: CareerId | 'student';
  traits: string[];
  thread: string;
  parentIds: string[];
  partnerId?: string;
}

export interface QuestRecord {
  id: string;
  title: string;
  description: string;
  sourceNpcId?: string;
  region: RegionId;
  kind: 'story' | 'career' | 'side' | 'outbreak';
  progress: number;
  goal: number;
  rewardGold: number;
  rewardXp: number;
  status: 'active' | 'completed' | 'failed';
}

export interface WorldEvent {
  id: string;
  title: string;
  region: RegionId;
  kind: 'plague' | 'famine' | 'war' | 'festival' | 'threadstorm' | 'court';
  daysLeft: number;
  description: string;
  resolved: boolean;
}

export interface ClinicPatient {
  id: string;
  npcId: string;
  name: string;
  age: number;
  race: RaceId;
  illnessId: string;
  revealedSymptoms: string[];
  diagnosed: boolean;
  treated: boolean;
  fee: number;
}

export interface CombatState {
  enemy: MonsterData;
  enemyHp: number;
  enemyMaxHp: number;
  enemyStatuses: Array<{ kind: 'Burn' | 'Frost' | 'Bind' | 'Weak' | 'Broken'; turns: number }>;
  playerStatuses: Array<{ kind: 'Guard' | 'Rally' | 'Bleed' | 'Chilled'; turns: number }>;
  companionId?: string;
  companionName?: string;
  companionHp: number;
  turn: number;
  log: string[];
  isPlayerTurn: boolean;
  outcome?: 'victory' | 'defeat' | 'fled' | 'spared';
  source: 'wild' | 'quest' | 'boss' | 'guard' | 'debug';
}

export interface PlayerStats {
  str: number;
  int: number;
  cha: number;
  end: number;
  agi: number;
}

export interface ExpectingChildState {
  spouseId: string;
  spouseName: string;
  daysRemaining: number;
  daysTotal: number;
}

export interface HiredStaffMember {
  id: string;
  name: string;
  role: string;
  wage: number;
  productivity: number;
}

export interface WarServiceState {
  status: 'civilian' | 'active' | 'refused' | 'deserted' | 'veteran';
  role: 'none' | 'soldier' | 'medic' | 'smith';
  rank: number; // 0 Recruit .. 4 Commander
  daysServed: number;
  battlesFought: number;
  wounds: number;
  trauma: number; // 0..100 lasting stress/nightmares
  isVeteran: boolean;
  lostComrades: string[];
  log: string[];
}

export interface CourtSummonsState {
  charge: string;
  fine: number;
  jailDays: number;
  dayIssued: number;
  source: 'crime' | 'draft' | 'debt';
}

export interface ChildCareRecord {
  care: number; // 0..100
  schooling: number; // 0..100
  fedToday: boolean;
  memoryLog: string[];
  chosenPath?: string;
}

export interface ParentCareRecord {
  health: number; // 0..100
  caredDays: number;
  lastCareDay: number;
}

export interface PlayerLifeData {
  // Body & Mind
  hygiene: number; // 0..100
  fitness: number; // 0..100
  sleepDebt: number; // 0..100
  griefDays: number;
  confidence: number; // 0..100
  loneliness: number; // 0..100
  personalityTraits: string[];
  habits: {
    exercise: number;
    study: number;
    drinking: number;
    gambling: number;
  };
  habitRisk: {
    alcoholDependence: number; // 0..100
    gamblingUrge: number; // 0..100
  };
  upbringingScore: number;
  deeds: string[];
  lastStageActionDay: number;
  // Work & Money
  jobSatisfaction: number; // 0..100
  missedShifts: number;
  retired: boolean;
  pension: number;
  hiredStaff: HiredStaffMember[];
  // Relationships & Family
  courtshipNpcId: string | null;
  partnerGoalStatus: string;
  partnerHarmony: number; // 0..100
  childrenCare: Record<string, ChildCareRecord>;
  parentCare: Record<string, ParentCareRecord>;
  will: {
    heirPercent: number;
    spousePercent: number;
    charityPercent: number;
    message: string;
  };
  // War & Military
  warService: WarServiceState;
  // Society
  councilMember: boolean;
  councilVotes: number;
  charityTotal: number;
  faith: number; // 0..100
  festivalsAttended: number;
  courtSummons: CourtSummonsState | null;
  lawRecord: string[];
}

export interface WarState {
  active: boolean;
  name: string;
  cause: string;
  opponent: string;
  startedDay: number;
  daysActive: number;
  intensity: number; // 1..3
  priceMultiplierBread: number;
  priceMultiplierIron: number;
  taxSurcharge: number;
  casualties: number;
  resolvedOutcome?: 'victory' | 'truce' | 'defeat';
}

export interface PlayerState {
  name: string;
  gender: 'Female' | 'Male' | 'Nonbinary';
  race: RaceId;
  secondaryRace?: RaceId;
  background: string;
  inheritedTraits: string[];
  skinTone: string;
  hairColor: string;
  outfitColor: string;
  age: number;
  maxAge: number;
  birthYear: number;
  lifeStage: LifeStage;
  generation: number;
  region: RegionId;
  tx: number;
  ty: number;
  gold: number;
  bankGold: number;
  taxOwed: number;
  level: number;
  xp: number;
  health: number;
  maxHealth: number;
  hunger: number;
  fatigue: number;
  stress: number;
  happiness: number;
  reputation: number;
  morality: number;
  illness: string | null;
  injury: string | null;
  deathWarning: string | null;
  wantedLevel: number;
  prisonDays: number;
  stats: PlayerStats;
  career: {
    id: CareerId;
    rank: number;
    xp: number;
    ownsBusiness: boolean;
    businessIncome: number;
    shiftsWorked: number;
  };
  thread: ThreadPower;
  inventory: Record<string, number>;
  equippedWeapon: string | null;
  equippedArmor: string | null;
  properties: Array<{ region: RegionId; name: string; value: number; income: number }>;
  expectingChild?: ExpectingChildState | null;
  pets: Array<{ id: string; name: string; species: string; bond: number }>;
  transports: TransportMode[];
  activeTransport: TransportMode;
  companionId: string | null;
  visitedRegions: RegionId[];
  discoveredSecrets: string[];
  defeatedBosses: string[];
  life?: PlayerLifeData;
}

export interface StoryState {
  act: 1 | 2 | 3 | 4 | 5;
  actProgress: number;
  flags: Record<string, boolean>;
  ending: null | 'mend' | 'rule' | 'destroy' | 'quiet';
  threadsSnappedTotal: number;
}

export interface GameLogEntry {
  day: number;
  year: number;
  text: string;
  kind: 'info' | 'warn' | 'story' | 'good' | 'combat';
}

export interface ActiveInterior {
  buildingId: string;
  buildingName: string;
  kind: 'clinic' | 'market' | 'forge' | 'shrine' | 'inn' | 'guild' | 'dock' | 'court' | 'ruin' | 'farm' | 'home';
  regionId: RegionId;
  exteriorTx: number;
  exteriorTy: number;
  floor: number;
  residentIds?: string[];
  ownerName?: string;
}

export type TutorialStepId = 'move' | 'talk' | 'bag' | 'explore' | 'kindness';

export interface TutorialState {
  active: boolean;
  dismissed: boolean;
  completedSteps: TutorialStepId[];
  rewardClaimed: boolean;
  startTx: number;
  startTy: number;
}

export interface GameState {
  version: number;
  seed: number;
  day: number;
  year: number;
  season: Season;
  hour: number;
  weather: Weather;
  player: PlayerState;
  story: StoryState;
  npcs: NPCData[];
  familyTree: FamilyMemberRecord[];
  quests: QuestRecord[];
  events: WorldEvent[];
  clinicPatients: ClinicPatient[];
  gossipFeed: string[];
  log: GameLogEntry[];
  combat: CombatState | null;
  interior: ActiveInterior | null;
  deathCause: string | null;
  muted: boolean;
  activeSlot: number;
  lastSavedAt: number | null;
  heartlandSim?: VillageSimState;
  regionalSims?: Partial<Record<RegionId, VillageSimState>>;
  war?: WarState | null;
  regionSummaries?: Record<string, { population: number; breadPrice: number; morale: number; warImpact: number }>;
  realm?: RealmState;
  migrationLog?: string[];
  tutorial?: TutorialState;
}

export type FaithId = 'golden_loom' | 'tidekeepers' | 'ember_hearth' | 'hollow_silent';

export type TradeGoodId = 'grain' | 'timber' | 'iron_ore' | 'spices' | 'silk' | 'salt_fish' | 'herbs' | 'wine';

export interface TradeContract {
  id: string;
  good: TradeGoodId;
  qty: number;
  destination: RegionId;
  rewardGold: number;
  penaltyGold: number;
  daysLeft: number;
}

export interface CaravanRecord {
  id: string;
  name: string;
  from: RegionId;
  to: RegionId;
  good: TradeGoodId;
  qty: number;
  guards: number;
  daysLeft: number;
  expectedProfit: number;
}

export interface TradeState {
  inventory: Record<TradeGoodId, number>;
  warehouseLevel: number;
  saturation: Partial<Record<RegionId, Partial<Record<TradeGoodId, number>>>>;
  contracts: TradeContract[];
  activeCaravans: CaravanRecord[];
  loanBalance: number;
  loanDaysLeft: number;
  bankruptcies: number;
  totalProfit: number;
  hiredTraders: number;
  lastTradeNote: string;
  spoiledLastTrip: number;
  banditLosses: number;
}

export type PublicProjectKind = 'school' | 'clinic' | 'well' | 'orphanage';

export interface RegionStanding {
  fame: number; // 0..100
  trust: number; // 0..100
  projects: PublicProjectKind[];
  donationsGold: number;
  donationsFood: number;
  jealousRivals: number;
}

export interface LoveLetter {
  id: string;
  senderId: string;
  senderName: string;
  senderRace: RaceId;
  senderJob: string;
  personality: string;
  daySent: number;
  text: string;
  status: 'unread' | 'replied' | 'declined' | 'ignored';
}

export type NobleRank = 'citizen' | 'village_head' | 'council_member' | 'lord' | 'ruler';

export interface RulerState {
  taxRate: number; // 5..30
  laws: {
    granaryRelief: boolean;
    curfew: boolean;
    religiousTolerance: boolean;
    merchantCharter: boolean;
  };
  foodReserve: number; // 0..100
  armyReadiness: number; // 0..100
  legitimacy: number; // 0..100
  unrest: number; // 0..100
  protestActive: boolean;
  plotWarning: string | null;
  yearsRuled: number;
}

export interface RealmState {
  faith: FaithId | null;
  faithDevotion: number; // 0..100
  trade: TradeState;
  standings: Record<RegionId, RegionStanding>;
  loveLetters: LoveLetter[];
  nobleRank: NobleRank;
  rankAcquiredYear: number;
  yearsOfPublicService: number;
  popularSupport: number; // 0..100
  ruler: RulerState;
  thronePathLog: string[];
  heirAccepted?: boolean;
}

export interface SaveSlotMeta {
  slot: number;
  empty: boolean;
  version?: number;
  savedAt?: number;
  playerName?: string;
  age?: number;
  region?: RegionId;
  act?: number;
  year?: number;
  gold?: number;
  generation?: number;
}

export interface TacticalUnit {
  id: string;
  name: string;
  side: 'player' | 'enemy';
  role: 'hero' | 'vanguard' | 'archer' | 'medic' | 'raider' | 'shield' | 'marksman' | 'warlord';
  x: number; // 0..5
  y: number; // 0..3
  hp: number;
  maxHp: number;
  atk: number;
  range: number;
  move: number;
  acted: boolean;
  morale: number;
}

export interface TacticalBattleState {
  cols: number;
  rows: number;
  terrain: Array<'open' | 'hill' | 'forest' | 'trench'>;
  turn: number;
  phase: 'player' | 'enemy' | 'victory' | 'defeat';
  units: TacticalUnit[];
  selectedUnitId: string | null;
  log: string[];
  enemyFaction: string;
  intensity: number;
}

export interface ThronePetition {
  id: string;
  courtierId: string;
  courtierName: string;
  courtierRole: string;
  courtierRace: RaceId;
  category: 'famine' | 'war' | 'tax' | 'migration' | 'faith' | 'trade' | 'nobility';
  title: string;
  speech: string;
  options: Array<{
    id: 'mercy' | 'balance' | 'harsh';
    label: string;
    costHint: string;
  }>;
}

