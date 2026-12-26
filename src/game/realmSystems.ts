import regionsJson from '../data/regions.json';
import type {
  FaithId,
  GameState,
  LoveLetter,
  NobleRank,
  PublicProjectKind,
  RealmState,
  RegionData,
  RegionId,
  RegionStanding,
  TradeGoodId,
} from '../types/game';
import { clamp, createRng, intRange, pick } from './rng';
import { ensureHumanLifeState, startPoliticalWar } from './humanLife';
import { ensureHeartlandSimulation, recalculateHeartlandPrices } from './villageSim';

export interface RealmResult {
  ok: boolean;
  message: string;
}

export const ALL_REGION_IDS: RegionId[] = [
  'heartland',
  'varos',
  'sylwood',
  'karn_peaks',
  'ashen_wastes',
  'pearl_coast',
  'frostmarch',
  'hollow_deep',
];

export interface FaithDefinition {
  id: FaithId;
  name: string;
  symbol: string;
  regions: RegionId[];
  tenet: string;
  perk: string;
  tensionWith?: FaithId;
}

export const FAITHS: FaithDefinition[] = [
  {
    id: 'golden_loom',
    name: 'Order of the Golden Loom',
    symbol: 'Spindle',
    regions: ['heartland', 'varos'],
    tenet: 'Every Thread is a sacred promise; honor duty, law, and harvest.',
    perk: '+Trust with Heartland/Varos clergy & calmer grief recovery.',
    tensionWith: 'hollow_silent',
  },
  {
    id: 'tidekeepers',
    name: 'Tidekeepers of the Pearl',
    symbol: 'Shell',
    regions: ['pearl_coast', 'sylwood'],
    tenet: 'Life moves in tides; share abundance and let go of grudges.',
    perk: 'Lower sea/trade spoilage & stronger regional harmony.',
    tensionWith: 'ember_hearth',
  },
  {
    id: 'ember_hearth',
    name: 'Ember-Hearth Circle',
    symbol: 'Flame',
    regions: ['ashen_wastes', 'karn_peaks', 'frostmarch'],
    tenet: 'Resilience is forged in fire and frost; protect kin above all.',
    perk: '+Confidence, stronger war morale, & forge respect.',
    tensionWith: 'tidekeepers',
  },
  {
    id: 'hollow_silent',
    name: 'Hollow Silentists',
    symbol: 'Void Ring',
    regions: ['hollow_deep'],
    tenet: 'When Threads snap, silence teaches acceptance without fear.',
    perk: 'Deep Thread resonance & lower war trauma stress.',
    tensionWith: 'golden_loom',
  },
];

export interface TradeGoodDef {
  id: TradeGoodId;
  name: string;
  basePrice: number;
  perishable: boolean;
  origins: RegionId[];
  highDemand: RegionId[];
}

export const TRADE_GOODS: TradeGoodDef[] = [
  { id: 'grain', name: 'Grain Sacks', basePrice: 8, perishable: true, origins: ['heartland'], highDemand: ['ashen_wastes', 'karn_peaks', 'varos'] },
  { id: 'timber', name: 'Seasoned Timber', basePrice: 12, perishable: false, origins: ['sylwood', 'heartland'], highDemand: ['karn_peaks', 'pearl_coast', 'ashen_wastes'] },
  { id: 'iron_ore', name: 'Iron Ore', basePrice: 18, perishable: false, origins: ['karn_peaks'], highDemand: ['varos', 'heartland', 'frostmarch'] },
  { id: 'spices', name: 'Ember Spices', basePrice: 28, perishable: false, origins: ['ashen_wastes'], highDemand: ['varos', 'pearl_coast', 'frostmarch'] },
  { id: 'silk', name: 'Loom Silk', basePrice: 36, perishable: false, origins: ['varos', 'sylwood'], highDemand: ['pearl_coast', 'ashen_wastes', 'frostmarch'] },
  { id: 'salt_fish', name: 'Salt Fish', basePrice: 11, perishable: true, origins: ['pearl_coast'], highDemand: ['heartland', 'karn_peaks', 'hollow_deep'] },
  { id: 'herbs', name: 'Wild Herbs', basePrice: 15, perishable: true, origins: ['sylwood', 'heartland'], highDemand: ['varos', 'ashen_wastes', 'hollow_deep'] },
  { id: 'wine', name: 'Orchard Wine', basePrice: 24, perishable: false, origins: ['varos', 'heartland'], highDemand: ['frostmarch', 'karn_peaks', 'pearl_coast'] },
];

export const PROJECT_COSTS: Record<PublicProjectKind, { label: string; cost: number; fame: number; trust: number; note: string }> = {
  well: { label: 'Clean Village Well', cost: 85, fame: 10, trust: 14, note: 'Cuts illness & lifts trust across families.' },
  school: { label: 'Public Schoolhouse', cost: 130, fame: 14, trust: 16, note: 'Educates local children & boosts scholar standing.' },
  clinic: { label: 'Relief Clinic Ward', cost: 155, fame: 16, trust: 18, note: 'Saves lives during outbreaks & builds lasting goodwill.' },
  orphanage: { label: 'Hearth Orphanage', cost: 120, fame: 12, trust: 20, note: 'Shelters lost children & earns deep community love.' },
};

export const NOBLE_RANK_ORDER: NobleRank[] = ['citizen', 'village_head', 'council_member', 'lord', 'ruler'];
export const NOBLE_RANK_LABELS: Record<NobleRank, string> = {
  citizen: 'Citizen',
  village_head: 'Village Head',
  council_member: 'Council Member',
  lord: 'Lord / Lady',
  ruler: 'Ruler (King / Queen)',
};

function makeEmptyStanding(): RegionStanding {
  return { fame: 5, trust: 10, projects: [], donationsGold: 0, donationsFood: 0, jealousRivals: 0 };
}

export function ensureRealmState(state: GameState): RealmState {
  if (!state.realm) {
    const standings = {} as Record<RegionId, RegionStanding>;
    for (const r of ALL_REGION_IDS) {
      standings[r] = makeEmptyStanding();
    }
    standings.heartland.trust = 16;

    state.realm = {
      faith: null,
      faithDevotion: 0,
      trade: {
        inventory: {
          grain: 0,
          timber: 0,
          iron_ore: 0,
          spices: 0,
          silk: 0,
          salt_fish: 0,
          herbs: 0,
          wine: 0,
        },
        warehouseLevel: 0,
        saturation: {},
        contracts: [
          {
            id: 'ctr_init_1',
            good: 'grain',
            qty: 5,
            destination: 'varos',
            rewardGold: 95,
            penaltyGold: 35,
            daysLeft: 18,
          },
          {
            id: 'ctr_init_2',
            good: 'herbs',
            qty: 4,
            destination: 'karn_peaks',
            rewardGold: 110,
            penaltyGold: 40,
            daysLeft: 24,
          },
        ],
        activeCaravans: [],
        loanBalance: 0,
        loanDaysLeft: 0,
        bankruptcies: 0,
        totalProfit: 0,
        hiredTraders: 0,
        lastTradeNote: 'Ready to trade across the 8 regions of Aevum.',
        spoiledLastTrip: 0,
        banditLosses: 0,
      },
      standings,
      loveLetters: [],
      nobleRank: 'citizen',
      rankAcquiredYear: state.year,
      yearsOfPublicService: 0,
      popularSupport: 18,
      ruler: {
        taxRate: 12,
        laws: {
          granaryRelief: true,
          curfew: false,
          religiousTolerance: true,
          merchantCharter: false,
        },
        foodReserve: 62,
        armyReadiness: 48,
        legitimacy: 55,
        unrest: 18,
        protestActive: false,
        plotWarning: null,
        yearsRuled: 0,
      },
      thronePathLog: ['Began journey as an ordinary citizen of Heartland.'],
    };
  }
  return state.realm;
}

// ==================== TRADE & MERCHANT ====================

export function getCargoCapacity(state: GameState): number {
  const realm = ensureRealmState(state);
  const t = state.player.activeTransport;
  const base = t === 'cart' ? 75 : t === 'boat' ? 95 : t === 'horse' ? 28 : 16;
  return base + realm.trade.warehouseLevel * 40;
}

export function getCargoUsed(state: GameState): number {
  const inv = ensureRealmState(state).trade.inventory;
  return Object.values(inv).reduce((sum, n) => sum + n, 0);
}

/**
 * Dynamic price by region, season, war, famine/harvest, AND recent player overselling saturation!
 */
export function getTradePrice(state: GameState, regionId: RegionId, goodId: TradeGoodId): number {
  const realm = ensureRealmState(state);
  const def = TRADE_GOODS.find((g) => g.id === goodId)!;
  let price = def.basePrice;

  if (def.origins.includes(regionId)) price *= 0.72;
  else if (def.highDemand.includes(regionId)) price *= 1.48;

  // Season shifts
  if (state.season === 'Winter' && (goodId === 'grain' || goodId === 'wine' || goodId === 'timber')) price *= 1.25;
  if (state.season === 'Summer' && goodId === 'salt_fish') price *= 1.18;
  if (state.season === 'Autumn' && goodId === 'grain') price *= 0.82;

  // War & famine shifts
  if (state.war?.active) {
    if (goodId === 'iron_ore') price *= 1.55;
    if (goodId === 'grain' || goodId === 'herbs') price *= 1.32;
  }
  if (regionId === 'heartland' && state.heartlandSim && state.heartlandSim.harvestQuality < 0.75 && goodId === 'grain') {
    price *= 1.45;
  }

  // Merchant Charter law eases costs slightly when player rules
  if (realm.nobleRank === 'ruler' && realm.ruler.laws.merchantCharter) {
    price *= 0.94;
  }

  // Saturation: repeatedly dumping the same good in one city depresses prices!
  const sat = realm.trade.saturation[regionId]?.[goodId] ?? 0;
  const satFactor = clamp(1 - sat * 0.045, 0.52, 1.0);
  price *= satFactor;

  return Math.max(3, Math.round(price));
}

export function buyTradeGood(state: GameState, goodId: TradeGoodId, qty: number, haggle: boolean): RealmResult {
  const realm = ensureRealmState(state);
  const used = getCargoUsed(state);
  const cap = getCargoCapacity(state);
  if (qty <= 0) return { ok: false, message: 'Pick a quantity greater than 0.' };
  if (used + qty > cap) return { ok: false, message: `Not enough cargo space (${used}/${cap}). Buy a cart/boat or expand warehouse.` };

  const region = state.player.region;
  const unit = getTradePrice(state, region, goodId);
  let total = unit * qty;
  let note = '';

  if (haggle) {
    const rng = createRng(state.seed + state.day * 29 + qty * 11);
    const chance = clamp(0.35 + state.player.stats.cha * 0.035, 0.25, 0.82);
    if (rng() < chance) {
      total = Math.round(total * 0.84);
      note = ' Haggle succeeded (-16% price)!';
    } else {
      total = Math.round(total * 1.12);
      state.player.reputation = clamp(state.player.reputation - 2, -100, 100);
      note = ' Haggle backfired (+12% price, -2 rep)!';
    }
  }

  const goodName = TRADE_GOODS.find((g) => g.id === goodId)?.name ?? goodId;
  const regionName = (regionsJson as RegionData[]).find((r) => r.id === region)?.name ?? region;
  if (state.player.gold < total) return { ok: false, message: `Need ${total}g for ${qty} ${goodName}.` };
  state.player.gold -= total;
  realm.trade.inventory[goodId] = (realm.trade.inventory[goodId] ?? 0) + qty;
  realm.trade.lastTradeNote = `Bought ${qty} ${goodName} in ${regionName} for ${total}g.${note}`;
  return { ok: true, message: realm.trade.lastTradeNote };
}

export function sellTradeGood(state: GameState, goodId: TradeGoodId, qty: number, haggle: boolean): RealmResult {
  const realm = ensureRealmState(state);
  const owned = realm.trade.inventory[goodId] ?? 0;
  if (owned < qty || qty <= 0) return { ok: false, message: `You only hold ${owned} units.` };

  const region = state.player.region;
  const regionData = (regionsJson as RegionData[]).find((r) => r.id === region)!;
  const goodName = TRADE_GOODS.find((g) => g.id === goodId)?.name ?? goodId;
  const unit = getTradePrice(state, region, goodId);
  let gross = unit * qty;
  let note = '';

  if (haggle) {
    const rng = createRng(state.seed + state.day * 43 + qty * 19);
    const chance = clamp(0.35 + state.player.stats.cha * 0.035, 0.25, 0.82);
    if (rng() < chance) {
      gross = Math.round(gross * 1.18);
      note = ' Negotiated +18%!';
    } else {
      gross = Math.round(gross * 0.88);
      note = ' Buyer pushed down (-12%)!';
    }
  }

  // Regional tariff
  const tariffRate = realm.nobleRank === 'ruler' && realm.ruler.laws.merchantCharter ? regionData.economy.baseTaxRate * 0.5 : regionData.economy.baseTaxRate;
  const tariff = Math.round(gross * tariffRate);
  const net = Math.max(1, gross - tariff);

  state.player.gold += net;
  realm.trade.inventory[goodId] -= qty;
  realm.trade.totalProfit += net;

  // Increase route saturation so exploiting one route lowers future margins!
  realm.trade.saturation[region] = realm.trade.saturation[region] ?? {};
  realm.trade.saturation[region]![goodId] = (realm.trade.saturation[region]![goodId] ?? 0) + qty;

  // Check matching contract completion!
  const matchIdx = realm.trade.contracts.findIndex((c) => c.good === goodId && c.destination === region && qty >= c.qty);
  if (matchIdx >= 0) {
    const [ctr] = realm.trade.contracts.splice(matchIdx, 1);
    state.player.gold += ctr.rewardGold;
    realm.standings[region].fame = clamp(realm.standings[region].fame + 6, 0, 100);
    realm.standings[region].trust = clamp(realm.standings[region].trust + 8, 0, 100);
    note += ` Contract fulfilled (+${ctr.rewardGold}g bonus)!`;
  }

  realm.trade.lastTradeNote = `Sold ${qty} ${goodName} for ${net}g (after ${tariff}g tariff).${note}`;
  return { ok: true, message: realm.trade.lastTradeNote };
}

export function dispatchCaravan(state: GameState, to: RegionId, goodId: TradeGoodId, qty: number, guards: number): RealmResult {
  const realm = ensureRealmState(state);
  if (to === state.player.region) return { ok: false, message: 'Pick a different destination region for a caravan.' };
  const goodName = TRADE_GOODS.find((g) => g.id === goodId)?.name ?? goodId;
  const destName = (regionsJson as RegionData[]).find((r) => r.id === to)?.name ?? to;
  const owned = realm.trade.inventory[goodId] ?? 0;
  if (owned < qty || qty <= 0) return { ok: false, message: `You need ${qty} ${goodName} in stock.` };
  const guardCost = guards * 18;
  const travelFee = 22;
  const totalCost = guardCost + travelFee;
  if (state.player.gold < totalCost) return { ok: false, message: `Caravan dispatch costs ${totalCost}g (travel + ${guards} guards).` };

  state.player.gold -= totalCost;
  realm.trade.inventory[goodId] -= qty;

  const estPrice = getTradePrice(state, to, goodId);
  const expectedProfit = Math.round(estPrice * qty * 0.9);
  realm.trade.activeCaravans.push({
    id: `car_${state.day}_${realm.trade.activeCaravans.length}`,
    name: `${state.player.name.split(' ')[0]}'s Caravan → ${destName}`,
    from: state.player.region,
    to,
    good: goodId,
    qty,
    guards,
    daysLeft: 5,
    expectedProfit,
  });
  return { ok: true, message: `Caravan dispatched to ${destName} with ${qty} ${goodName} & ${guards} guards (-${totalCost}g, arrives in 5d).` };
}

export function manageTradeFinance(state: GameState, action: 'loan' | 'repay' | 'warehouse' | 'hire_trader'): RealmResult {
  const realm = ensureRealmState(state);
  if (action === 'loan') {
    if (realm.trade.loanBalance >= 500) return { ok: false, message: 'Guild refuses more credit (max 500g loan).' };
    state.player.gold += 200;
    realm.trade.loanBalance += 230; // 15% interest
    realm.trade.loanDaysLeft = 42;
    return { ok: true, message: 'Borrowed 200g (+230g owed in 42 days — default causes bankruptcy!).' };
  }
  if (action === 'repay') {
    if (realm.trade.loanBalance <= 0) return { ok: false, message: 'No active trade loan.' };
    const amt = Math.min(state.player.gold, realm.trade.loanBalance);
    if (amt <= 0) return { ok: false, message: 'No gold available to repay.' };
    state.player.gold -= amt;
    realm.trade.loanBalance -= amt;
    if (realm.trade.loanBalance <= 0) realm.trade.loanDaysLeft = 0;
    return { ok: true, message: `Repaid ${amt}g toward loan (${realm.trade.loanBalance}g remaining).` };
  }
  if (action === 'warehouse') {
    const cost = 110 + realm.trade.warehouseLevel * 80;
    if (state.player.gold < cost) return { ok: false, message: `Warehouse upgrade costs ${cost}g.` };
    state.player.gold -= cost;
    realm.trade.warehouseLevel += 1;
    return { ok: true, message: `Expanded warehouse to Lv.${realm.trade.warehouseLevel} (+40 cargo/storage capacity)!` };
  }
  // Hire trader worker
  if (realm.trade.hiredTraders >= 5) return { ok: false, message: 'Maximum of 5 hired merchant workers.' };
  if (state.player.gold < 75) return { ok: false, message: 'Hiring a merchant factor costs 75g.' };
  state.player.gold -= 75;
  realm.trade.hiredTraders += 1;
  return { ok: true, message: `Hired merchant worker #${realm.trade.hiredTraders} (earns passive trade income daily).` };
}

// ==================== CHARITY, FAME, TRUST & RELIGION ====================

export function performCharityOrShowOff(
  state: GameState,
  regionId: RegionId,
  action: 'gold' | 'food' | 'showoff' | 'buy_votes' | PublicProjectKind,
): RealmResult {
  const realm = ensureRealmState(state);
  const life = ensureHumanLifeState(state);
  const st = realm.standings[regionId];

  if (action === 'gold') {
    if (state.player.gold < 35) return { ok: false, message: 'Donate at least 35g.' };
    state.player.gold -= 35;
    st.donationsGold += 35;
    st.fame = clamp(st.fame + 4, 0, 100);
    st.trust = clamp(st.trust + 7, 0, 100);
    life.charityTotal += 35;
    state.player.morality = clamp(state.player.morality + 8, -100, 100);
    realm.popularSupport = clamp(realm.popularSupport + 3, 0, 100);
    if (regionId === 'heartland' && state.heartlandSim) state.heartlandSim.crimeRate = clamp(state.heartlandSim.crimeRate - 4, 5, 100);
    return { ok: true, message: `Donated 35g to ${regionId} (+7 trust, +4 fame, +8 morality).` };
  }
  if (action === 'food') {
    if ((realm.trade.inventory.grain ?? 0) < 3) return { ok: false, message: 'Need 3 Grain Sacks in cargo (buy in Trade tab).' };
    realm.trade.inventory.grain -= 3;
    st.donationsFood += 3;
    st.trust = clamp(st.trust + 9, 0, 100);
    st.fame = clamp(st.fame + 3, 0, 100);
    realm.popularSupport = clamp(realm.popularSupport + 4, 0, 100);
    if (regionId === 'heartland' && state.heartlandSim) state.heartlandSim.breadStock = clamp(state.heartlandSim.breadStock + 8, 0, 90);
    return { ok: true, message: `Distributed 3 Grain Sacks in ${regionId} (+9 trust, +4 popular support).` };
  }
  if (action === 'showoff') {
    if (state.player.gold < 45) return { ok: false, message: 'Lavish display costs 45g.' };
    state.player.gold -= 45;
    st.fame = clamp(st.fame + 9, 0, 100);
    st.trust = clamp(st.trust - 5, 0, 100);
    st.jealousRivals += 1;
    return { ok: true, message: `Threw a flashy spectacle in ${regionId} (+9 fame, BUT -5 trust & rivals grow jealous!).` };
  }
  if (action === 'buy_votes') {
    if (state.player.gold < 60) return { ok: false, message: 'Bribe chest costs 60g.' };
    state.player.gold -= 60;
    const rng = createRng(state.seed + state.day * 71);
    if (rng() < 0.45) {
      st.trust = clamp(st.trust - 12, 0, 100);
      state.player.reputation = clamp(state.player.reputation - 10, -100, 100);
      life.lawRecord.push(`Suspected bribery in ${regionId}`);
      return { ok: true, message: 'Vote buying exposed! (-12 trust, -10 rep, scandal logged!).' };
    }
    realm.popularSupport = clamp(realm.popularSupport + 6, 0, 100);
    st.trust = clamp(st.trust - 4, 0, 100);
    return { ok: true, message: 'Bought quiet votes (+6 support, -4 trust if whispers spread).' };
  }

  // Public project
  const proj = PROJECT_COSTS[action];
  if (st.projects.includes(action)) return { ok: false, message: `${proj.label} is already funded in ${regionId}.` };
  if (state.player.gold < proj.cost) return { ok: false, message: `${proj.label} costs ${proj.cost}g.` };
  state.player.gold -= proj.cost;
  st.projects.push(action);
  st.fame = clamp(st.fame + proj.fame, 0, 100);
  st.trust = clamp(st.trust + proj.trust, 0, 100);
  if (st.fame >= 45) st.jealousRivals += 1;
  life.charityTotal += proj.cost;
  realm.popularSupport = clamp(realm.popularSupport + 6, 0, 100);
  life.deeds.unshift(`Funded a ${proj.label} in ${regionId}.`);
  return { ok: true, message: `Funded ${proj.label} in ${regionId} (+${proj.fame} fame, +${proj.trust} trust)!` };
}

export function chooseOrPracticeFaith(state: GameState, faithId: FaithId, action: 'join' | 'rite' | 'tithe'): RealmResult {
  const realm = ensureRealmState(state);
  const life = ensureHumanLifeState(state);
  const faith = FAITHS.find((f) => f.id === faithId)!;

  if (action === 'join') {
    realm.faith = faithId;
    realm.faithDevotion = 25;
    life.faith = clamp(life.faith + 15, 0, 100);
    return { ok: true, message: `Joined ${faith.name}. (${faith.perk})` };
  }
  if (action === 'rite') {
    if (realm.faith !== faithId) return { ok: false, message: `Join ${faith.name} first.` };
    realm.faithDevotion = clamp(realm.faithDevotion + 15, 0, 100);
    life.faith = clamp(life.faith + 12, 0, 100);
    state.player.stress = clamp(state.player.stress - 12, 0, 100);
    if (faithId === 'golden_loom') life.griefDays = Math.max(0, life.griefDays - 3);
    if (faithId === 'hollow_silent') life.warService.trauma = Math.max(0, life.warService.trauma - 8);
    if (faithId === 'ember_hearth') life.confidence = clamp(life.confidence + 8, 0, 100);
    return { ok: true, message: `Observed ${faith.name} rites (+15 devotion, -12 stress, faith perk applied).` };
  }
  // Tithe
  if (state.player.gold < 25) return { ok: false, message: 'Tithe offering is 25g.' };
  state.player.gold -= 25;
  realm.faithDevotion = clamp(realm.faithDevotion + 20, 0, 100);
  realm.standings[state.player.region].trust = clamp(realm.standings[state.player.region].trust + 6, 0, 100);
  life.charityTotal += 25;
  return { ok: true, message: `Offered 25g tithe to ${faith.name} (+20 devotion, +6 local trust).` };
}

// ==================== LOVE LETTERS (ADULTS ONLY, NON-EXPLICIT) ====================

export function maybeSendLoveLetter(state: GameState): LoveLetter | null {
  const realm = ensureRealmState(state);
  if (state.player.age < 18) return null; // strictly adults only!
  if (realm.loveLetters.filter((l) => l.status === 'unread').length >= 3) return null;

  const rng = createRng(state.seed + state.day * 151);
  const admirers = state.npcs.filter(
    (n) =>
      n.alive &&
      n.age >= 18 &&
      n.relationship >= 36 &&
      n.relationTag !== 'Spouse' &&
      n.relationTag !== 'Child' &&
      n.relationTag !== 'Parent' &&
      !realm.loveLetters.some((l) => l.senderId === n.id && state.day - l.daySent < 14),
  );
  if (admirers.length === 0 || rng() > 0.14) return null;

  const sender = pick(rng, admirers);
  const trait = sender.personality[0] ?? 'Warm';
  const regionStanding = realm.standings[state.player.region];
  const deedLine =
    regionStanding.donationsGold > 0 || regionStanding.projects.length > 0
      ? `I watched how generously you helped our people in ${state.player.region}.`
      : state.player.life?.warService.isVeteran
        ? `Your courage during the war left me thinking of you long after the drums stopped.`
        : `Even on ordinary days in the square, your kindness stood out to me.`;

  const closing =
    trait === 'Shy' || trait === 'Gentle'
      ? 'No rush at all—I only wished to write what I could not say aloud.'
      : trait === 'Bold' || trait === 'Proud'
        ? 'If you feel the same spark, meet me beneath the lantern oak when you can.'
        : 'I hope this note finds you rested, and perhaps smiling.';

  const letter: LoveLetter = {
    id: `ltr_${state.day}_${sender.id}`,
    senderId: sender.id,
    senderName: sender.name,
    senderRace: sender.race,
    senderJob: sender.job,
    personality: trait,
    daySent: state.day,
    text: `Dear ${state.player.name}, ${deedLine} ${closing}`,
    status: 'unread',
  };
  realm.loveLetters.unshift(letter);
  return letter;
}

export function respondToLoveLetter(state: GameState, letterId: string, choice: 'reply' | 'decline' | 'ignore'): RealmResult {
  const realm = ensureRealmState(state);
  const life = ensureHumanLifeState(state);
  const letter = realm.loveLetters.find((l) => l.id === letterId);
  if (!letter || letter.status !== 'unread') return { ok: false, message: 'Letter already handled.' };

  const sender = state.npcs.find((n) => n.id === letter.senderId);
  const spouse = state.npcs.find((n) => n.alive && (n.relationTag === 'Spouse' || n.familyIds.partnerId === 'player'));

  if (choice === 'reply') {
    letter.status = 'replied';
    if (sender) {
      sender.relationship = clamp(sender.relationship + 12, 0, 100);
      sender.trust = clamp(sender.trust + 8, 0, 100);
    }
    state.player.happiness = clamp(state.player.happiness + 8, 0, 100);
    if (spouse && spouse.id !== letter.senderId) {
      life.partnerHarmony = clamp(life.partnerHarmony - 22, 0, 100);
      spouse.mood = clamp(spouse.mood - 15, 0, 100);
      return { ok: true, message: `Replied warmly to ${letter.senderName}. Warning: your spouse ${spouse.name} feels hurt and jealous (-22 harmony)!` };
    }
    return { ok: true, message: `Replied warmly to ${letter.senderName} (+12 bond, +8 trust, +8 mood).` };
  }
  if (choice === 'decline') {
    letter.status = 'declined';
    if (sender) sender.trust = clamp(sender.trust + 3, 0, 100);
    state.player.morality = clamp(state.player.morality + 4, -100, 100);
    if (spouse) life.partnerHarmony = clamp(life.partnerHarmony + 5, 0, 100);
    return { ok: true, message: `Declined ${letter.senderName} kindly (+3 sender trust, +4 morality${spouse ? ', spouse reassured' : ''}).` };
  }
  letter.status = 'ignored';
  if (sender) sender.relationship = clamp(sender.relationship - 6, 0, 100);
  return { ok: true, message: `Left ${letter.senderName}'s letter unanswered (-6 bond).` };
}

// ==================== PATH TO KING OR QUEEN & RULER GOVERNANCE ====================

export function attemptRiseInRank(
  state: GameState,
  path: 'popular' | 'wealth' | 'war' | 'marriage' | 'rebellion',
): RealmResult {
  const realm = ensureRealmState(state);
  const life = ensureHumanLifeState(state);
  const currentIdx = NOBLE_RANK_ORDER.indexOf(realm.nobleRank);
  if (currentIdx >= NOBLE_RANK_ORDER.length - 1) {
    return { ok: false, message: 'You already sit upon the throne of Aevum!' };
  }
  const nextRank = NOBLE_RANK_ORDER[currentIdx + 1];
  const yearsHeld = state.year - realm.rankAcquiredYear;

  // Deliberately multi-year rise (except desperate rebellion!)
  if (path !== 'rebellion' && yearsHeld < 1 && state.player.age < 22) {
    return { ok: false, message: 'Rising in politics takes years of service and reputation. Keep building trust across seasons.' };
  }

  const avgFame = Math.round(ALL_REGION_IDS.reduce((s, r) => s + realm.standings[r].fame, 0) / ALL_REGION_IDS.length);
  const avgTrust = Math.round(ALL_REGION_IDS.reduce((s, r) => s + realm.standings[r].trust, 0) / ALL_REGION_IDS.length);
  const spouse = state.npcs.find((n) => n.alive && (n.relationTag === 'Spouse' || n.familyIds.partnerId === 'player'));

  if (path === 'popular') {
    const reqSupport = (currentIdx + 1) * 20;
    const reqTrust = (currentIdx + 1) * 14;
    if (realm.popularSupport < reqSupport || avgTrust < reqTrust) {
      return { ok: false, message: `Need ${reqSupport}% Popular Support (now ${realm.popularSupport}%) & ${reqTrust} avg Trust (now ${avgTrust}).` };
    }
  } else if (path === 'wealth') {
    const cost = (currentIdx + 1) * 240;
    if (state.player.gold < cost) return { ok: false, message: `Patronage path to ${NOBLE_RANK_LABELS[nextRank]} requires ${cost}g.` };
    state.player.gold -= cost;
    realm.ruler.legitimacy = clamp(realm.ruler.legitimacy - 6, 0, 100);
  } else if (path === 'war') {
    if (life.warService.battlesFought < currentIdx + 1) {
      return { ok: false, message: `Need ${currentIdx + 1} war battles fought (now ${life.warService.battlesFought}).` };
    }
  } else if (path === 'marriage') {
    if (!spouse || !spouse.isMajor) {
      return { ok: false, message: 'Marriage alliance requires being wed to a major noble/influential figure.' };
    }
  } else {
    // Rebellion! High risk, immediate path!
    if (state.player.gold < 150) return { ok: false, message: 'Raising rebels costs at least 150g.' };
    state.player.gold -= 150;
    const rng = createRng(state.seed + state.day * 307);
    const chance = clamp(0.22 + realm.popularSupport * 0.005 + avgFame * 0.003, 0.2, 0.72);
    if (rng() > chance) {
      state.player.health = Math.max(10, state.player.health - 30);
      state.player.wantedLevel = 5;
      life.courtSummons = { charge: 'High Treason & Rebellion', fine: 220, jailDays: 7, dayIssued: state.day, source: 'crime' };
      return { ok: false, message: 'Rebellion crushed! (-30 HP, Wanted 5, High Treason summons issued!)' };
    }
    realm.nobleRank = 'ruler';
    realm.rankAcquiredYear = state.year;
    realm.ruler.legitimacy = 42;
    realm.ruler.unrest = 48;
    realm.thronePathLog.unshift(`Seized the throne by rebellion in Year ${state.year}!`);
    life.deeds.unshift('Seized the crown through rebellion.');
    return { ok: true, message: 'Your rebellion triumphed! You rule—but legitimacy is fragile (42%).' };
  }

  realm.nobleRank = nextRank;
  realm.rankAcquiredYear = state.year;
  realm.thronePathLog.unshift(`Rose to ${NOBLE_RANK_LABELS[nextRank]} via ${path} in Year ${state.year}.`);
  life.deeds.unshift(`Ascended to ${NOBLE_RANK_LABELS[nextRank]} (${path}).`);
  return { ok: true, message: `Ascended to ${NOBLE_RANK_LABELS[nextRank]} via ${path}!` };
}

export function performRulerAction(
  state: GameState,
  action: 'tax_up' | 'tax_down' | 'law_granary' | 'law_curfew' | 'law_tolerance' | 'law_charter' | 'buy_food' | 'train_army' | 'make_peace' | 'declare_war',
): RealmResult {
  const realm = ensureRealmState(state);
  if (realm.nobleRank !== 'ruler') return { ok: false, message: 'Only the reigning Ruler can issue royal decrees.' };
  const r = realm.ruler;

  switch (action) {
    case 'tax_up':
      r.taxRate = clamp(r.taxRate + 4, 5, 30);
      r.unrest = clamp(r.unrest + 10, 0, 100);
      r.legitimacy = clamp(r.legitimacy - 5, 0, 100);
      return { ok: true, message: `Taxes raised to ${r.taxRate}% (+royal income, +10 unrest, -5 legitimacy).` };
    case 'tax_down':
      r.taxRate = clamp(r.taxRate - 4, 5, 30);
      r.unrest = clamp(r.unrest - 10, 0, 100);
      r.legitimacy = clamp(r.legitimacy + 6, 0, 100);
      return { ok: true, message: `Taxes lowered to ${r.taxRate}% (-10 unrest, +6 legitimacy).` };
    case 'law_granary':
      r.laws.granaryRelief = !r.laws.granaryRelief;
      r.unrest = clamp(r.unrest + (r.laws.granaryRelief ? -8 : 8), 0, 100);
      return { ok: true, message: `Granary Relief Law ${r.laws.granaryRelief ? 'enacted' : 'repealed'}.` };
    case 'law_curfew':
      r.laws.curfew = !r.laws.curfew;
      r.unrest = clamp(r.unrest + (r.laws.curfew ? 6 : -6), 0, 100);
      return { ok: true, message: `Night Curfew ${r.laws.curfew ? 'enacted (cuts plots, raises unrest)' : 'repealed'}.` };
    case 'law_tolerance':
      r.laws.religiousTolerance = !r.laws.religiousTolerance;
      r.legitimacy = clamp(r.legitimacy + (r.laws.religiousTolerance ? 5 : -5), 0, 100);
      return { ok: true, message: `Religious Tolerance Edict ${r.laws.religiousTolerance ? 'enacted' : 'repealed'}.` };
    case 'law_charter':
      r.laws.merchantCharter = !r.laws.merchantCharter;
      return { ok: true, message: `Merchant Charter ${r.laws.merchantCharter ? 'enacted (lowers trade tariffs)' : 'repealed'}.` };
    case 'buy_food':
      if (state.player.gold < 60) return { ok: false, message: 'Royal grain purchase costs 60g.' };
      state.player.gold -= 60;
      r.foodReserve = clamp(r.foodReserve + 22, 0, 100);
      r.unrest = clamp(r.unrest - 6, 0, 100);
      return { ok: true, message: 'Bought grain for royal reserves (-60g, +22% food, -6 unrest).' };
    case 'train_army':
      if (state.player.gold < 75) return { ok: false, message: 'Army muster costs 75g.' };
      state.player.gold -= 75;
      r.armyReadiness = clamp(r.armyReadiness + 18, 0, 100);
      return { ok: true, message: 'Mustered royal troops (-75g, +18% army readiness).' };
    case 'make_peace':
      if (!state.war?.active) return { ok: false, message: 'Realm is already at peace.' };
      state.war.active = false;
      state.war.resolvedOutcome = 'truce';
      state.war.priceMultiplierBread = 1;
      state.war.priceMultiplierIron = 1;
      state.war.taxSurcharge = 0;
      r.unrest = clamp(r.unrest - 12, 0, 100);
      if (state.heartlandSim) recalculateHeartlandPrices(state.heartlandSim, state.war);
      return { ok: true, message: 'Signed peace treaty! Markets ease and unrest drops.' };
    case 'declare_war':
      startPoliticalWar(state, 'Royal decree issued by the crown.');
      r.unrest = clamp(r.unrest + 14, 0, 100);
      return { ok: true, message: 'War declared by royal decree! Bread/iron prices rise.' };
  }
}

// ==================== DAILY TICK FOR ALL REALM SYSTEMS ====================

export function tickRealmSystemsDay(state: GameState): string[] {
  const realm = ensureRealmState(state);
  const notes: string[] = [];
  const rng = createRng(state.seed + state.day * 431);

  // 1. Decay market saturation slowly so routes recover over time
  for (const rId of ALL_REGION_IDS) {
    const map = realm.trade.saturation[rId];
    if (!map) continue;
    for (const g of Object.keys(map) as TradeGoodId[]) {
      map[g] = Math.max(0, (map[g] ?? 0) - 0.5);
    }
  }

  // 2. Passive income from hired trade workers
  if (realm.trade.hiredTraders > 0) {
    const gain = realm.trade.hiredTraders * intRange(rng, 5, 11);
    state.player.gold += gain;
    realm.trade.totalProfit += gain;
  }

  // 3. Advance active caravans (bandits, spoilage, profit!)
  const remainingCaravans = [];
  for (const c of realm.trade.activeCaravans) {
    c.daysLeft -= 1;
    if (c.daysLeft <= 0) {
      const def = TRADE_GOODS.find((g) => g.id === c.good)!;
      const banditChance = Math.max(0.04, 0.32 - c.guards * 0.1);
      const spoilLoss = def.perishable && realm.faith !== 'tidekeepers' ? Math.round(c.expectedProfit * 0.12) : 0;
      const banditLoss = rng() < banditChance ? Math.round(c.expectedProfit * 0.38) : 0;
      const payout = Math.max(10, c.expectedProfit - spoilLoss - banditLoss);
      state.player.gold += payout;
      realm.trade.totalProfit += payout;
      realm.trade.spoiledLastTrip = spoilLoss;
      realm.trade.banditLosses = banditLoss;
      notes.push(`Caravan to ${c.to} arrived (+${payout}g${banditLoss > 0 ? `, -${banditLoss}g bandits` : ''}${spoilLoss > 0 ? `, -${spoilLoss}g spoiled` : ''}).`);
    } else {
      remainingCaravans.push(c);
    }
  }
  realm.trade.activeCaravans = remainingCaravans;

  // 4. Advance contracts & loans (bankruptcy check!)
  realm.trade.contracts = realm.trade.contracts.filter((ctr) => {
    ctr.daysLeft -= 1;
    if (ctr.daysLeft <= 0) {
      state.player.gold = Math.max(0, state.player.gold - ctr.penaltyGold);
      notes.push(`Trade contract defaulted (-${ctr.penaltyGold}g penalty).`);
      return false;
    }
    return true;
  });

  if (realm.trade.loanBalance > 0) {
    realm.trade.loanDaysLeft -= 1;
    if (realm.trade.loanDaysLeft <= 0) {
      if (state.player.gold >= realm.trade.loanBalance) {
        state.player.gold -= realm.trade.loanBalance;
        realm.trade.loanBalance = 0;
        notes.push('Trade loan auto-settled in full.');
      } else {
        realm.trade.bankruptcies += 1;
        state.player.gold = 0;
        realm.trade.loanBalance = 0;
        realm.trade.hiredTraders = 0;
        state.player.reputation = clamp(state.player.reputation - 20, -100, 100);
        notes.push('BANKRUPTCY: Guild seized assets over unpaid trade loan (-20 rep).');
      }
    }
  }

  // 5. Adult love letter generation
  const ltr = maybeSendLoveLetter(state);
  if (ltr) notes.push(`New love letter arrived from ${ltr.senderName}! Open Realm → Letters.`);

  // 6. Ruler daily management, unrest, protests, plots & overthrow!
  if (realm.nobleRank === 'ruler') {
    const r = realm.ruler;
    const taxIncome = Math.round(r.taxRate * 4 * (0.6 + r.legitimacy / 140));
    state.player.gold += taxIncome;
    r.foodReserve = clamp(r.foodReserve - (r.laws.granaryRelief ? 4 : 2), 0, 100);
    if (r.taxRate >= 22 || r.foodReserve <= 15) {
      r.unrest = clamp(r.unrest + 5, 0, 100);
      r.legitimacy = clamp(r.legitimacy - 3, 0, 100);
    } else if (r.foodReserve >= 50 && r.taxRate <= 14) {
      r.unrest = clamp(r.unrest - 2, 0, 100);
    }
    r.protestActive = r.unrest >= 55;
    if (r.unrest >= 75 && !r.laws.curfew) {
      r.plotWarning = 'Whispers of a noble conspiracy inside Varos!';
    } else {
      r.plotWarning = null;
    }
    if (r.unrest >= 95 && r.armyReadiness < 50) {
      realm.nobleRank = 'citizen';
      r.legitimacy = 20;
      r.unrest = 30;
      notes.push('OVERTHROWN! Unrest swept you off the throne.');
      ensureHeartlandSimulation(state);
    }
  }

  return notes;
}

export function evaluateHeirThroneAcceptance(state: GameState): { accepted: boolean; note: string } {
  const realm = ensureRealmState(state);
  if (realm.nobleRank !== 'ruler') return { accepted: false, note: 'Previous character was not reigning ruler.' };
  const score = realm.ruler.legitimacy * 0.6 + realm.popularSupport * 0.4 - realm.ruler.unrest * 0.35;
  if (score >= 38) {
    return { accepted: true, note: `The people accepted your heir to the throne (acceptance ${Math.round(score)}).` };
  }
  realm.nobleRank = 'lord';
  return { accepted: false, note: `Succession contested! Heir starts as Lord/Lady until legitimacy rises (score ${Math.round(score)}/38).` };
}
