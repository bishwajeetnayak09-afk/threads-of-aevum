import { useState } from 'react';
import regionsJson from '../data/regions.json';
import {
  ALL_REGION_IDS,
  ensureRealmState,
  FAITHS,
  getCargoCapacity,
  getCargoUsed,
  getTradePrice,
  NOBLE_RANK_LABELS,
  NOBLE_RANK_ORDER,
  PROJECT_COSTS,
  TRADE_GOODS,
  type RealmResult,
} from '../game/realmSystems';
import type {
  FaithId,
  GameState,
  PublicProjectKind,
  RegionData,
  RegionId,
  TradeGoodId,
} from '../types/game';
import {
  Crown,
  Heart,
  Mail,
  Scale,
  Ship,
  Sparkles,
  X,
} from 'lucide-react';

interface RealmModalProps {
  state: GameState;
  onClose: () => void;
  onBuyTrade: (good: TradeGoodId, qty: number, haggle: boolean) => RealmResult;
  onSellTrade: (good: TradeGoodId, qty: number, haggle: boolean) => RealmResult;
  onDispatchCaravan: (to: RegionId, good: TradeGoodId, qty: number, guards: number) => RealmResult;
  onFinance: (action: 'loan' | 'repay' | 'warehouse' | 'hire_trader') => RealmResult;
  onCharity: (region: RegionId, action: 'gold' | 'food' | 'showoff' | 'buy_votes' | PublicProjectKind) => RealmResult;
  onFaith: (faith: FaithId, action: 'join' | 'rite' | 'tithe') => RealmResult;
  onLetterReply: (id: string, choice: 'reply' | 'decline' | 'ignore') => RealmResult;
  onRise: (path: 'popular' | 'wealth' | 'war' | 'marriage' | 'rebellion') => RealmResult;
  onRulerAction: (action: 'tax_up' | 'tax_down' | 'law_granary' | 'law_curfew' | 'law_tolerance' | 'law_charter' | 'buy_food' | 'train_army' | 'make_peace' | 'declare_war') => RealmResult;
  onOpenThroneRoom?: () => void;
}

export function RealmModal({
  state,
  onClose,
  onBuyTrade,
  onSellTrade,
  onDispatchCaravan,
  onFinance,
  onCharity,
  onFaith,
  onLetterReply,
  onRise,
  onRulerAction,
  onOpenThroneRoom,
}: RealmModalProps) {
  const realm = ensureRealmState(state);
  const regions = regionsJson as RegionData[];
  const [tab, setTab] = useState<'trade' | 'charity' | 'letters' | 'faith' | 'throne'>('trade');
  const [feedback, setFeedback] = useState<RealmResult | null>(null);
  const [haggle, setHaggle] = useState(false);
  const [caravanDest, setCaravanDest] = useState<RegionId>('varos');
  const [caravanGood, setCaravanGood] = useState<TradeGoodId>('grain');
  const [caravanGuards, setCaravanGuards] = useState(1);

  const run = (res: RealmResult) => setFeedback(res);
  const unreadCount = realm.loveLetters.filter((l) => l.status === 'unread').length;
  const cargoUsed = getCargoUsed(state);
  const cargoCap = getCargoCapacity(state);
  const regionStanding = realm.standings[state.player.region];
  const rankIdx = NOBLE_RANK_ORDER.indexOf(realm.nobleRank);
  const regionName = (id: RegionId) => regions.find((r) => r.id === id)?.name ?? id.replace('_', ' ');
  const goodName = (id: TradeGoodId) => TRADE_GOODS.find((g) => g.id === id)?.name ?? id;

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-[#060a14]/85 p-2 sm:p-5">
      <div className="flex max-h-[92vh] w-full max-w-5xl flex-col overflow-hidden rounded-lg border border-[#d9a441]/40 bg-[#131c30] shadow-2xl">
        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#d9a441]/25 px-4 py-3">
          <div className="flex items-center gap-2.5">
            <Crown className="h-5 w-5 text-[#d9a441]" />
            <div>
              <h2 className="font-display text-base sm:text-lg font-bold text-[#f7eedc]">
                Realm · {NOBLE_RANK_LABELS[realm.nobleRank]}
              </h2>
              <p className="font-mono-num text-[10px] sm:text-[11px] text-[#aeb7c9]">
                Gold {Math.round(state.player.gold)}g · Cargo {cargoUsed}/{cargoCap} · Region: {regionName(state.player.region)} · Support {realm.popularSupport}%
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1.5">
            <div className="flex items-center gap-0.5 rounded border border-[#d9a441]/25 bg-[#0e1627] p-0.5 text-[11px]">
              {[
                { id: 'trade', label: 'Trade', icon: Ship },
                { id: 'charity', label: 'Charity', icon: Heart },
                { id: 'letters', label: unreadCount > 0 ? `Letters (${unreadCount})` : 'Letters', icon: Mail },
                { id: 'faith', label: 'Faith', icon: Sparkles },
                { id: 'throne', label: 'Throne', icon: Crown },
              ].map((t) => {
                const Icon = t.icon;
                return (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => {
                      setTab(t.id as typeof tab);
                      setFeedback(null);
                    }}
                    className={`inline-flex cursor-pointer items-center gap-1 rounded px-2 py-1 ${tab === t.id ? 'bg-[#d9a441] font-semibold text-[#131926]' : 'text-[#dcd4c4]'}`}
                  >
                    <Icon className="h-3 w-3" />
                    <span className="hidden sm:inline">{t.label}</span>
                    <span className="sm:hidden">{t.label.split(' ')[0]}</span>
                  </button>
                );
              })}
            </div>
            <button type="button" aria-label="Close realm panel" onClick={onClose} className="cursor-pointer rounded p-1.5 text-[#aeb7c9] hover:bg-[#1e2c48]">
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {feedback && (
          <div className={`mx-4 mt-3 rounded border px-3 py-2 text-xs font-medium ${feedback.ok ? 'border-[#72c997]/40 bg-[#142921] text-[#c7f5db]' : 'border-[#c9534b]/50 bg-[#2d1215] text-[#ffd4d0]'}`}>
            {feedback.message}
          </div>
        )}

        <div className="aevum-scroll flex-1 overflow-y-auto p-4 space-y-4 text-xs">
          {/* TRADE TAB */}
          {tab === 'trade' && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2 rounded border border-[#d9a441]/20 bg-[#0e1627] px-3 py-2.5">
                <div className="flex flex-wrap gap-3 font-mono-num text-[11px] text-[#cfd6e3]">
                  <span>Warehouse Lv.{realm.trade.warehouseLevel}</span>
                  <span>Workers: {realm.trade.hiredTraders}/5</span>
                  <span>Loan: {realm.trade.loanBalance}g{realm.trade.loanDaysLeft > 0 ? ` (${realm.trade.loanDaysLeft}d)` : ''}</span>
                  <span>Bankruptcies: {realm.trade.bankruptcies}</span>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  <label className="inline-flex items-center gap-1.5 rounded bg-[#18233b] px-2 py-1 text-[11px] text-[#f4cf76]">
                    <input type="checkbox" checked={haggle} onChange={(e) => setHaggle(e.target.checked)} />
                    Haggle (risk)
                  </label>
                  <button type="button" onClick={() => run(onFinance('warehouse'))} className="cursor-pointer rounded bg-[#1d304f] px-2.5 py-1 text-[10px] text-[#d8e8ff]">+Warehouse</button>
                  <button type="button" onClick={() => run(onFinance('hire_trader'))} className="cursor-pointer rounded bg-[#1d304f] px-2.5 py-1 text-[10px] text-[#d8e8ff]">+Worker (75g)</button>
                  <button type="button" onClick={() => run(onFinance('loan'))} className="cursor-pointer rounded bg-[#2e2618] px-2.5 py-1 text-[10px] text-[#ffeeb8]">Loan +200g</button>
                  {realm.trade.loanBalance > 0 && (
                    <button type="button" onClick={() => run(onFinance('repay'))} className="cursor-pointer rounded bg-[#182e25] px-2.5 py-1 text-[10px] text-[#8ee0ad]">Repay</button>
                  )}
                </div>
              </div>

              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-4">
                {TRADE_GOODS.map((g) => {
                  const unit = getTradePrice(state, state.player.region, g.id);
                  const held = realm.trade.inventory[g.id] ?? 0;
                  const sat = Math.round(realm.trade.saturation[state.player.region]?.[g.id] ?? 0);
                  return (
                    <div key={g.id} className="rounded border border-[#d9a441]/20 bg-[#0e1627] p-3 space-y-2">
                      <div className="flex justify-between font-semibold text-[#f7eedc]">
                        <span>{g.name}</span>
                        <span className="font-mono-num text-[#f4cf76]">{unit}g</span>
                      </div>
                      <div className="font-mono-num text-[10px] text-[#9ea9bf]">
                        Held: {held} · {g.perishable ? 'Perishable' : 'Dry'} {sat > 0 ? `· Glut ${sat}` : ''}
                      </div>
                      <div className="grid grid-cols-2 gap-1.5">
                        <button type="button" onClick={() => run(onBuyTrade(g.id, 3, haggle))} className="cursor-pointer rounded bg-[#1d304f] py-1 text-[10px] text-[#d8e8ff] hover:bg-[#274069]">Buy 3</button>
                        <button type="button" onClick={() => run(onSellTrade(g.id, 3, haggle))} className="cursor-pointer rounded bg-[#234737] py-1 text-[10px] text-[#c7f5db] hover:bg-[#2d5c47]">Sell 3</button>
                      </div>
                    </div>
                  );
                })}
              </div>

              <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                <div className="rounded border border-[#d9a441]/20 bg-[#0e1627] p-3 space-y-2">
                  <div className="font-semibold text-[#f4cf76]">Dispatch Caravan (arrives in 5 days)</div>
                  <div className="flex flex-wrap gap-2">
                    <select aria-label="Destination region" value={caravanDest} onChange={(e) => setCaravanDest(e.target.value as RegionId)} className="rounded border border-[#d9a441]/25 bg-[#152036] px-2 py-1 text-[11px] text-[#f7eedc]">
                      {regions.filter((r) => r.id !== state.player.region).map((r) => (
                        <option key={r.id} value={r.id}>{r.name}</option>
                      ))}
                    </select>
                    <select aria-label="Trade good" value={caravanGood} onChange={(e) => setCaravanGood(e.target.value as TradeGoodId)} className="rounded border border-[#d9a441]/25 bg-[#152036] px-2 py-1 text-[11px] text-[#f7eedc]">
                      {TRADE_GOODS.map((g) => <option key={g.id} value={g.id}>{g.name}</option>)}
                    </select>
                    <select aria-label="Caravan guards" value={caravanGuards} onChange={(e) => setCaravanGuards(Number(e.target.value))} className="rounded border border-[#d9a441]/25 bg-[#152036] px-2 py-1 text-[11px] text-[#f7eedc]">
                      <option value={0}>0 Guards (risky)</option>
                      <option value={1}>1 Guard (+18g)</option>
                      <option value={2}>2 Guards (+36g)</option>
                    </select>
                    <button type="button" onClick={() => run(onDispatchCaravan(caravanDest, caravanGood, 3, caravanGuards))} className="cursor-pointer rounded bg-[#d9a441] px-3 py-1 text-[11px] font-semibold text-[#131926]">
                      Send 3 Units
                    </button>
                  </div>
                  {realm.trade.activeCaravans.map((c) => (
                    <div key={c.id} className="font-mono-num text-[10px] text-[#8ee0ad]">En route: {c.name} ({c.qty} {goodName(c.good)}, {c.daysLeft}d left)</div>
                  ))}
                </div>

                <div className="rounded border border-[#d9a441]/20 bg-[#0e1627] p-3 space-y-1.5">
                  <div className="font-semibold text-[#f4cf76]">Active Trade Contracts ({realm.trade.contracts.length})</div>
                  {realm.trade.contracts.map((c) => (
                    <div key={c.id} className="flex justify-between rounded bg-[#152036] px-2.5 py-1.5 text-[11px]">
                      <span>Deliver {c.qty} {goodName(c.good)} → {regionName(c.destination)}</span>
                      <span className="font-mono-num text-[#f4cf76]">+{c.rewardGold}g · {c.daysLeft}d</span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* CHARITY & FAME TAB */}
          {tab === 'charity' && (
            <div className="space-y-4">
              <div className="rounded border border-[#d9a441]/25 bg-[#0e1627] p-3 space-y-2">
                <div className="flex flex-wrap justify-between gap-2 font-semibold text-[#f4cf76]">
                  <span>Current Region: {regionName(state.player.region)}</span>
                  <span className="font-mono-num">Fame {regionStanding.fame} · Trust {regionStanding.trust} · Jealous Rivals {regionStanding.jealousRivals}</span>
                </div>
                <div className="flex flex-wrap gap-2">
                  <button type="button" onClick={() => run(onCharity(state.player.region, 'gold'))} className="cursor-pointer rounded bg-[#182e25] px-3 py-1.5 text-[#c7f5db]">Donate 35g (+trust/+fame)</button>
                  <button type="button" onClick={() => run(onCharity(state.player.region, 'food'))} className="cursor-pointer rounded bg-[#182e25] px-3 py-1.5 text-[#c7f5db]">Give 3 Grain (+9 trust)</button>
                  <button type="button" onClick={() => run(onCharity(state.player.region, 'showoff'))} className="cursor-pointer rounded bg-[#332219] px-3 py-1.5 text-[#ffe2cc]">Flashy Feast 45g (+fame, -trust!)</button>
                  <button type="button" onClick={() => run(onCharity(state.player.region, 'buy_votes'))} className="cursor-pointer rounded bg-[#361f24] px-3 py-1.5 text-[#ffd1cc]">Buy Votes 60g (scandal risk!)</button>
                </div>
              </div>

              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-4">
                {(Object.keys(PROJECT_COSTS) as PublicProjectKind[]).map((pid) => {
                  const pr = PROJECT_COSTS[pid];
                  const built = regionStanding.projects.includes(pid);
                  return (
                    <div key={pid} className="rounded border border-[#d9a441]/20 bg-[#0e1627] p-3 space-y-1.5">
                      <div className="font-semibold text-[#f7eedc]">{pr.label}</div>
                      <div className="text-[10px] text-[#9ea9bf]">{pr.note}</div>
                      <button
                        type="button"
                        disabled={built}
                        onClick={() => run(onCharity(state.player.region, pid))}
                        className={`w-full cursor-pointer rounded py-1.5 text-[10px] font-semibold ${built ? 'bg-[#182e25] text-[#8ee0ad]' : 'bg-[#d9a441] text-[#131926]'}`}
                      >
                        {built ? 'Built & Remembered' : `Fund (${pr.cost}g)`}
                      </button>
                    </div>
                  );
                })}
              </div>

              <div className="rounded border border-[#d9a441]/15 bg-[#0e1627] p-3">
                <div className="mb-2 font-semibold text-[#f4cf76]">Fame & Trust Across All 8 Regions</div>
                <div className="grid grid-cols-2 gap-2 sm:grid-cols-4 font-mono-num text-[10px]">
                  {ALL_REGION_IDS.map((rId) => (
                    <div key={rId} className="rounded bg-[#152036] px-2.5 py-1.5">
                      <div className="text-[#f7eedc] font-semibold capitalize">{rId.replace('_', ' ')}</div>
                      <div className="text-[#aeb7c9]">Fame {realm.standings[rId].fame} · Trust {realm.standings[rId].trust}</div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* LOVE LETTERS TAB */}
          {tab === 'letters' && (
            <div className="space-y-3">
              {realm.loveLetters.length === 0 ? (
                <div className="rounded border border-[#d9a441]/20 bg-[#0e1627] p-5 text-center text-[#9ea9bf]">
                  No love letters yet. Adults (18+) who admire your kindness, charity, or courage may write over time (Bond 36+).
                </div>
              ) : (
                realm.loveLetters.map((l) => (
                  <div key={l.id} className="rounded border border-[#e887a3]/35 bg-[#1b1726] p-4 space-y-2">
                    <div className="flex flex-wrap justify-between gap-2">
                      <span className="font-semibold text-[#f7eedc]">{l.senderName} · {l.senderJob} ({l.personality})</span>
                      <span className="font-mono-num text-[10px] text-[#d9b3c4]">Day {l.daySent} · {l.status}</span>
                    </div>
                    <p className="italic text-[#eadde6]">“{l.text}”</p>
                    {l.status === 'unread' && (
                      <div className="flex flex-wrap gap-2 pt-1">
                        <button type="button" onClick={() => run(onLetterReply(l.id, 'reply'))} className="cursor-pointer rounded bg-[#e887a3] px-3 py-1 text-[11px] font-semibold text-[#1a121d]">Reply Warmly (spouse jealousy risk)</button>
                        <button type="button" onClick={() => run(onLetterReply(l.id, 'decline'))} className="cursor-pointer rounded bg-[#1d304f] px-3 py-1 text-[11px] text-[#d8e8ff]">Decline Kindly</button>
                        <button type="button" onClick={() => run(onLetterReply(l.id, 'ignore'))} className="cursor-pointer rounded bg-[#2a2f3d] px-3 py-1 text-[11px] text-[#aeb7c9]">Ignore</button>
                      </div>
                    )}
                  </div>
                ))
              )}
            </div>
          )}

          {/* FAITH TAB */}
          {tab === 'faith' && (
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              {FAITHS.map((f) => {
                const isMember = realm.faith === f.id;
                return (
                  <div key={f.id} className={`rounded border p-4 space-y-2 ${isMember ? 'border-[#d9a441] bg-[#1e2840]' : 'border-[#d9a441]/20 bg-[#0e1627]'}`}>
                    <div className="flex justify-between font-semibold text-[#f7eedc]">
                      <span>{f.name}</span>
                      <span className="text-[10px] text-[#d9a441]">{isMember ? `Devotion ${realm.faithDevotion}%` : f.symbol}</span>
                    </div>
                    <p className="text-[11px] text-[#cfd6e3]">{f.tenet}</p>
                    <div className="text-[10px] text-[#8ee0ad]">Perk: {f.perk}</div>
                    <div className="flex gap-2 pt-1">
                      {!isMember ? (
                        <button type="button" onClick={() => run(onFaith(f.id, 'join'))} className="cursor-pointer rounded bg-[#d9a441] px-3 py-1 text-[11px] font-semibold text-[#131926]">Join Faith</button>
                      ) : (
                        <>
                          <button type="button" onClick={() => run(onFaith(f.id, 'rite'))} className="cursor-pointer rounded bg-[#1d304f] px-3 py-1 text-[11px] text-[#d8e8ff]">Observe Rite</button>
                          <button type="button" onClick={() => run(onFaith(f.id, 'tithe'))} className="cursor-pointer rounded bg-[#182e25] px-3 py-1 text-[11px] text-[#c7f5db]">Tithe (25g)</button>
                        </>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {/* THRONE TAB */}
          {tab === 'throne' && (
            <div className="space-y-4">
              <div className="rounded border border-[#d9a441]/30 bg-[#0e1627] p-4 space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="font-display text-base font-bold text-[#f4cf76]">
                    Current Title: {NOBLE_RANK_LABELS[realm.nobleRank]} ({rankIdx + 1}/5)
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="font-mono-num text-[11px] text-[#cfd6e3]">Popular Support: {realm.popularSupport}%</span>
                    {onOpenThroneRoom && (
                      <button
                        type="button"
                        onClick={onOpenThroneRoom}
                        className="cursor-pointer rounded bg-[#d9a441] px-3 py-1 text-[11px] font-semibold text-[#131926] hover:bg-[#e8b959]"
                      >
                        Enter Throne Room
                      </button>
                    )}
                  </div>
                </div>
                {realm.nobleRank !== 'ruler' ? (
                  <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3 pt-1">
                    {[
                      { id: 'popular' as const, label: 'Rise by Popular Support', note: 'Trust & support across regions' },
                      { id: 'wealth' as const, label: 'Rise by Wealth & Guilds', note: `Costs ${(rankIdx + 1) * 240}g` },
                      { id: 'war' as const, label: 'Rise by War Service', note: `Needs ${rankIdx + 1}+ battles fought` },
                      { id: 'marriage' as const, label: 'Rise by Marriage Alliance', note: 'Wed a major figure' },
                      { id: 'rebellion' as const, label: 'Launch Rebellion (150g)', note: 'High risk of treason & prison!' },
                    ].map((p) => (
                      <button key={p.id} type="button" onClick={() => run(onRise(p.id))} className="cursor-pointer rounded border border-[#d9a441]/25 bg-[#152036] p-2.5 text-left hover:border-[#d9a441]">
                        <div className="font-semibold text-[#f7eedc]">{p.label}</div>
                        <div className="text-[10px] text-[#9ea9bf]">{p.note}</div>
                      </button>
                    ))}
                    <div className="rounded border border-[#d9a441]/15 bg-[#0b1220] p-2.5 flex flex-col justify-center">
                      <div className="text-[10px] font-semibold uppercase tracking-wide text-[#d9a441]">Path to the Crown</div>
                      <div className="text-[10px] text-[#aeb7c9] leading-relaxed">
                        {NOBLE_RANK_ORDER.map((r) => NOBLE_RANK_LABELS[r]).join(' → ')}
                      </div>
                    </div>
                  </div>
                ) : (
                  <div className="space-y-3 pt-2">
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 font-mono-num text-[11px] text-[#cfd6e3]">
                      <div className="rounded bg-[#152036] p-2">Tax: {realm.ruler.taxRate}%</div>
                      <div className="rounded bg-[#152036] p-2">Food: {realm.ruler.foodReserve}%</div>
                      <div className="rounded bg-[#152036] p-2">Army: {realm.ruler.armyReadiness}%</div>
                      <div className="rounded bg-[#152036] p-2">Legitimacy: {realm.ruler.legitimacy}% · Unrest {realm.ruler.unrest}%</div>
                    </div>
                    {(realm.ruler.protestActive || realm.ruler.plotWarning) && (
                      <div className="rounded border border-[#c9534b]/60 bg-[#2d1215] px-3 py-2 text-[11px] text-[#ffd4d0]">
                        {realm.ruler.plotWarning ?? 'Protests are active in the streets! Lower taxes or feed the people.'}
                      </div>
                    )}
                    <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-2">
                      <button type="button" onClick={() => run(onRulerAction('tax_down'))} className="cursor-pointer rounded bg-[#182e25] py-1.5 text-[10px] text-[#c7f5db]">Lower Tax (-4%)</button>
                      <button type="button" onClick={() => run(onRulerAction('tax_up'))} className="cursor-pointer rounded bg-[#361f24] py-1.5 text-[10px] text-[#ffd1cc]">Raise Tax (+4%)</button>
                      <button type="button" onClick={() => run(onRulerAction('buy_food'))} className="cursor-pointer rounded bg-[#1d304f] py-1.5 text-[10px] text-[#d8e8ff]">Buy Grain (60g)</button>
                      <button type="button" onClick={() => run(onRulerAction('train_army'))} className="cursor-pointer rounded bg-[#1d304f] py-1.5 text-[10px] text-[#d8e8ff]">Train Army (75g)</button>
                      <button type="button" onClick={() => run(onRulerAction(state.war?.active ? 'make_peace' : 'declare_war'))} className="cursor-pointer rounded bg-[#2e2618] py-1.5 text-[10px] text-[#ffeeb8]">{state.war?.active ? 'Make Peace' : 'Declare War'}</button>
                    </div>
                    <div className="flex flex-wrap gap-2">
                      <button type="button" onClick={() => run(onRulerAction('law_granary'))} className={`cursor-pointer rounded border px-2.5 py-1 text-[10px] ${realm.ruler.laws.granaryRelief ? 'border-[#72c997] text-[#8ee0ad]' : 'border-[#4a5568] text-[#9ea9bf]'}`}>Granary Relief: {realm.ruler.laws.granaryRelief ? 'ON' : 'OFF'}</button>
                      <button type="button" onClick={() => run(onRulerAction('law_curfew'))} className={`cursor-pointer rounded border px-2.5 py-1 text-[10px] ${realm.ruler.laws.curfew ? 'border-[#f4cf76] text-[#ffeeb8]' : 'border-[#4a5568] text-[#9ea9bf]'}`}>Night Curfew: {realm.ruler.laws.curfew ? 'ON' : 'OFF'}</button>
                      <button type="button" onClick={() => run(onRulerAction('law_tolerance'))} className={`cursor-pointer rounded border px-2.5 py-1 text-[10px] ${realm.ruler.laws.religiousTolerance ? 'border-[#72c997] text-[#8ee0ad]' : 'border-[#4a5568] text-[#9ea9bf]'}`}>Faith Tolerance: {realm.ruler.laws.religiousTolerance ? 'ON' : 'OFF'}</button>
                      <button type="button" onClick={() => run(onRulerAction('law_charter'))} className={`cursor-pointer rounded border px-2.5 py-1 text-[10px] ${realm.ruler.laws.merchantCharter ? 'border-[#72c997] text-[#8ee0ad]' : 'border-[#4a5568] text-[#9ea9bf]'}`}>Merchant Charter: {realm.ruler.laws.merchantCharter ? 'ON' : 'OFF'}</button>
                    </div>
                  </div>
                )}
              </div>
              <div className="rounded border border-[#d9a441]/15 bg-[#0e1627] p-3 space-y-1">
                <div className="font-semibold text-[#f4cf76]">Chronicle of Ascent</div>
                {realm.thronePathLog.slice(0, 6).map((e, i) => (
                  <div key={i} className="text-[11px] text-[#cfd6e3]">• {e}</div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
