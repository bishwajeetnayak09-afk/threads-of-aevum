import { useState } from 'react';
import regionsJson from '../data/regions.json';
import { getHeartlandResidents, shortNpcName } from '../game/villageSim';
import { ALL_SIM_REGIONS, getRegionResidents } from '../game/regionalSim';
import type { GameState, RegionData, RegionId } from '../types/game';
import { Bug, X, Clock, Coins, Heart, MapPin, Swords, Sparkles, Users, Newspaper } from 'lucide-react';

interface DebugModalProps {
  state: GameState;
  onClose: () => void;
  onTimeSkip: (days: number) => void;
  onAddGold: (amount: number) => void;
  onChangeAge: (delta: number) => void;
  onTeleport: (regionId: RegionId) => void;
  onFullHeal: () => void;
  onUnlockAct5: () => void;
  onTriggerBoss: () => void;
  onTriggerOutbreak: () => void;
  onSickenMiller?: () => void;
  onBadHarvest?: () => void;
  onClearShortage?: () => void;
  onTriggerWar?: () => void;
  onTriggerSummons?: () => void;
}

export function DebugModal({
  state,
  onClose,
  onTimeSkip,
  onAddGold,
  onChangeAge,
  onTeleport,
  onFullHeal,
  onUnlockAct5,
  onTriggerBoss,
  onTriggerOutbreak,
  onSickenMiller,
  onBadHarvest,
  onClearShortage,
  onTriggerWar,
  onTriggerSummons,
}: DebugModalProps) {
  const [tab, setTab] = useState<'tools' | 'npcs' | 'report'>('tools');
  const [npcQuery, setNpcQuery] = useState('');
  const [inspectRegion, setInspectRegion] = useState<RegionId>(state.player.region);
  const regions = regionsJson as RegionData[];
  const baseNpcs = inspectRegion === 'heartland' ? getHeartlandResidents(state) : getRegionResidents(state, inspectRegion);
  const heartlandNpcs = baseNpcs.filter((n) =>
    !npcQuery.trim() || `${n.name} ${n.job} ${n.title ?? ''} ${n.sim?.currentTask ?? ''}`.toLowerCase().includes(npcQuery.toLowerCase()),
  );
  const sim = inspectRegion === 'heartland' ? state.heartlandSim : state.regionalSims?.[inspectRegion];
  const summary = state.heartlandSim?.lastSummary;

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-[#060a14]/80 p-3 sm:p-4">
      <div className="flex max-h-[90vh] w-full max-w-4xl flex-col overflow-hidden rounded-lg border border-[#d9a441]/40 bg-[#131c30] shadow-2xl">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#d9a441]/20 px-5 py-3">
          <div className="flex items-center gap-2">
            <Bug className="h-4 w-4 text-[#d9a441]" />
            <h2 className="font-display text-lg font-bold text-[#f7eedc]">Debug & Village Sim Inspector</h2>
          </div>
          <div className="flex items-center gap-2">
            <div className="flex items-center gap-0.5 rounded border border-[#d9a441]/25 bg-[#0e1627] p-0.5 text-xs">
              <button type="button" onClick={() => setTab('tools')} className={`cursor-pointer rounded px-2.5 py-1 ${tab === 'tools' ? 'bg-[#d9a441] font-semibold text-[#131926]' : 'text-[#dcd4c4]'}`}>
                Tools
              </button>
              <button type="button" onClick={() => setTab('npcs')} className={`inline-flex cursor-pointer items-center gap-1 rounded px-2.5 py-1 ${tab === 'npcs' ? 'bg-[#d9a441] font-semibold text-[#131926]' : 'text-[#dcd4c4]'}`}>
                <Users className="h-3 w-3" /> NPCs ({heartlandNpcs.length})
              </button>
              <button type="button" onClick={() => setTab('report')} className={`inline-flex cursor-pointer items-center gap-1 rounded px-2.5 py-1 ${tab === 'report' ? 'bg-[#d9a441] font-semibold text-[#131926]' : 'text-[#dcd4c4]'}`}>
                <Newspaper className="h-3 w-3" /> 7-Day Report
              </button>
            </div>
            <button type="button" aria-label="Close debug tools" onClick={onClose} className="cursor-pointer rounded p-1 text-[#aeb7c9] hover:bg-[#1e2c48]">
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        <div className="aevum-scroll flex-1 overflow-y-auto p-5 text-xs">
          {tab === 'tools' && (
            <div className="space-y-4">
              <div>
                <div className="mb-1.5 flex items-center gap-1.5 font-semibold text-[#c7d0e0]">
                  <Clock className="h-3.5 w-3.5 text-[#d9a441]" /> Time Skip
                </div>
                <div className="flex flex-wrap gap-2">
                  <button type="button" onClick={() => onTimeSkip(1)} className="cursor-pointer rounded border border-[#d9a441]/30 bg-[#1a2640] px-3 py-1.5 text-[#f2e8d4] hover:bg-[#243456]">+1 Day</button>
                  <button
                    type="button"
                    onClick={() => {
                      onTimeSkip(7);
                      setTab('report');
                    }}
                    className="cursor-pointer rounded border border-[#f4cf76]/70 bg-[#d9a441] px-3 py-1.5 font-semibold text-[#131926] hover:bg-[#ebb956]"
                  >
                    +7 Days (Show Changes)
                  </button>
                  <button type="button" onClick={() => onTimeSkip(28)} className="cursor-pointer rounded border border-[#d9a441]/30 bg-[#1a2640] px-3 py-1.5 text-[#f2e8d4] hover:bg-[#243456]">+1 Season</button>
                  <button type="button" onClick={() => onTimeSkip(112)} className="cursor-pointer rounded border border-[#d9a441]/30 bg-[#1a2640] px-3 py-1.5 text-[#f2e8d4] hover:bg-[#243456]">+1 Year</button>
                </div>
              </div>

              <div className="rounded-md border border-[#d9a441]/25 bg-[#0e1627] p-3">
                <div className="mb-2 font-semibold text-[#f4cf76]">Millbrook Cause-and-Effect Scenarios</div>
                <div className="flex flex-wrap gap-2">
                  {onSickenMiller && (
                    <button type="button" onClick={onSickenMiller} className="cursor-pointer rounded border border-[#c9534b]/45 bg-[#361f24] px-3 py-1.5 text-[#ffd1cc]">
                      Sicken Miller (Halt Flour)
                    </button>
                  )}
                  {onBadHarvest && (
                    <button type="button" onClick={onBadHarvest} className="cursor-pointer rounded border border-[#e08743]/45 bg-[#332219] px-3 py-1.5 text-[#ffe2cc]">
                      Bad Harvest (Bread Spike)
                    </button>
                  )}
                  {onClearShortage && (
                    <button type="button" onClick={onClearShortage} className="cursor-pointer rounded border border-[#72c997]/45 bg-[#182e25] px-3 py-1.5 text-[#8ee0ad]">
                      Restore Village Supply
                    </button>
                  )}
                  {onTriggerWar && (
                    <button type="button" onClick={onTriggerWar} className="cursor-pointer rounded border border-[#c9534b]/60 bg-[#3d171c] px-3 py-1.5 text-[#ffd4d0]">
                      Trigger War
                    </button>
                  )}
                  {onTriggerSummons && (
                    <button type="button" onClick={onTriggerSummons} className="cursor-pointer rounded border border-[#f4cf76]/50 bg-[#2d2514] px-3 py-1.5 text-[#ffeeb8]">
                      Court Summons
                    </button>
                  )}
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <div className="mb-1.5 flex items-center gap-1.5 font-semibold text-[#c7d0e0]">
                    <Coins className="h-3.5 w-3.5 text-[#f4cf76]" /> Money
                  </div>
                  <button type="button" onClick={() => onAddGold(500)} className="w-full cursor-pointer rounded bg-[#d9a441] py-1.5 font-semibold text-[#131926] hover:bg-[#e8b959]">
                    +500 Gold
                  </button>
                </div>
                <div>
                  <div className="mb-1.5 flex items-center gap-1.5 font-semibold text-[#c7d0e0]">
                    <Heart className="h-3.5 w-3.5 text-[#72c997]" /> Vitality
                  </div>
                  <button type="button" onClick={onFullHeal} className="w-full cursor-pointer rounded border border-[#72c997]/40 bg-[#182e25] py-1.5 text-[#8ee0ad] hover:bg-[#214233]">
                    Full Restore
                  </button>
                </div>
              </div>

              <div>
                <div className="mb-1.5 font-semibold text-[#c7d0e0]">Change Age (Current: {state.player.age})</div>
                <div className="flex flex-wrap gap-2">
                  <button type="button" onClick={() => onChangeAge(-5)} className="cursor-pointer rounded border border-[#d9a441]/30 bg-[#1a2640] px-3 py-1.5 text-[#f2e8d4]">-5 yrs</button>
                  <button type="button" onClick={() => onChangeAge(1)} className="cursor-pointer rounded border border-[#d9a441]/30 bg-[#1a2640] px-3 py-1.5 text-[#f2e8d4]">+1 yr</button>
                  <button type="button" onClick={() => onChangeAge(10)} className="cursor-pointer rounded border border-[#d9a441]/30 bg-[#1a2640] px-3 py-1.5 text-[#f2e8d4]">+10 yrs</button>
                  <button type="button" onClick={() => onChangeAge(45)} className="cursor-pointer rounded border border-[#d9a441]/30 bg-[#1a2640] px-3 py-1.5 text-[#f2e8d4]">+45 yrs</button>
                </div>
              </div>

              <div>
                <div className="mb-1.5 flex items-center gap-1.5 font-semibold text-[#c7d0e0]">
                  <MapPin className="h-3.5 w-3.5 text-[#8cc8e6]" /> Teleport
                </div>
                <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-4">
                  {regions.map((r) => (
                    <button
                      key={r.id}
                      type="button"
                      onClick={() => {
                        onTeleport(r.id);
                        onClose();
                      }}
                      className="cursor-pointer rounded border border-[#d9a441]/25 bg-[#0e1627] px-2 py-1.5 text-[11px] text-[#dcd4c4] hover:border-[#d9a441]"
                    >
                      {r.name}
                    </button>
                  ))}
                </div>
              </div>

              <div className="flex flex-wrap gap-2 border-t border-[#d9a441]/20 pt-3">
                <button type="button" onClick={onTriggerBoss} className="inline-flex cursor-pointer items-center gap-1 rounded border border-[#c9534b]/40 bg-[#361f24] px-3 py-1.5 text-[#ffd1cc]">
                  <Swords className="h-3.5 w-3.5" /> Spawn Boss
                </button>
                <button type="button" onClick={onTriggerOutbreak} className="cursor-pointer rounded border border-[#e08743]/40 bg-[#332219] px-3 py-1.5 text-[#ffe2cc]">
                  Trigger Outbreak
                </button>
                <button type="button" onClick={onUnlockAct5} className="inline-flex cursor-pointer items-center gap-1 rounded border border-[#c394f5]/40 bg-[#281e3b] px-3 py-1.5 text-[#e8d9ff]">
                  <Sparkles className="h-3.5 w-3.5" /> Jump to Act V
                </button>
              </div>
            </div>
          )}

          {tab === 'npcs' && (
            <div className="space-y-3">
              <div className="flex flex-wrap gap-1">
                {ALL_SIM_REGIONS.map((rId) => (
                  <button
                    key={rId}
                    type="button"
                    onClick={() => setInspectRegion(rId)}
                    className={`cursor-pointer rounded px-2 py-1 text-[10px] capitalize ${inspectRegion === rId ? 'bg-[#d9a441] font-semibold text-[#131926]' : 'bg-[#0e1627] text-[#cfd6e3] border border-[#d9a441]/20'}`}
                  >
                    {rId.replace('_', ' ')}
                  </button>
                ))}
              </div>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <input
                  type="text"
                  value={npcQuery}
                  onChange={(e) => setNpcQuery(e.target.value)}
                  placeholder={`Filter ${inspectRegion.replace('_', ' ')} residents by name, job, or task...`}
                  className="flex-1 min-w-[200px] rounded border border-[#d9a441]/25 bg-[#0d1526] px-3 py-1.5 text-xs text-[#f7eedc]"
                />
                {sim && (
                  <div className="font-mono-num text-[10px] text-[#aeb7c9]">
                    Treasury {sim.treasury}g · Bread {sim.prices.oat_loaf}g ({sim.breadStock}) · Flour {sim.flourStock} · Crime {Math.round(sim.crimeRate)}%
                  </div>
                )}
              </div>

              <div className="grid grid-cols-1 gap-2 md:grid-cols-2">
                {heartlandNpcs.map((n) => (
                  <div key={n.id} className="rounded-md border border-[#d9a441]/20 bg-[#0e1627] p-3 space-y-1.5">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <span className="font-semibold text-[#f7eedc]">{n.name}</span>
                        <span className="ml-1.5 text-[10px] text-[#d9a441]">{n.title ?? n.job} · Age {n.age}</span>
                        {!n.alive && <span className="ml-1.5 text-[10px] font-bold text-[#f09b95]">(Deceased)</span>}
                      </div>
                      <span className="font-mono-num text-[10px] text-[#f4cf76]">
                        {n.sim ? `${n.sim.gold}g (sav ${n.sim.savings}g)` : ''}
                      </span>
                    </div>
                    {n.sim && (
                      <>
                        <div className="text-[11px] text-[#8cc8e6]">
                          Task: <strong>{n.sim.currentTask}</strong> · {n.sim.currentLocation}
                        </div>
                        <div className="flex flex-wrap gap-x-3 gap-y-0.5 font-mono-num text-[10px] text-[#c2cbdc]">
                          <span>Mood {n.mood}</span>
                          <span>Trust {n.trust}</span>
                          <span className={n.sim.needs.hunger >= 55 ? 'text-[#f09b95]' : ''}>Hunger {n.sim.needs.hunger}</span>
                          <span>Energy {n.sim.needs.energy}</span>
                          <span>Health {n.sim.needs.health}</span>
                          <span>Safety {n.sim.needs.safety}</span>
                          {n.debt > 0 && <span className="text-[#f09b95]">Debt {n.debt}g</span>}
                          {n.sim.illness && <span className="font-semibold text-[#f09b95]">Sick: {n.sim.illness}</span>}
                          {!n.sim.employed && n.age >= 14 && <span className="text-[#e0b86c]">Unemployed</span>}
                        </div>
                        <div className="text-[10px] text-[#aeb7c9]">Home: {n.sim.homeName} · Goal: {n.goal}</div>
                        {n.sim.peerLinks.length > 0 && (
                          <div className="text-[10px] text-[#a7b9d6]">
                            Peers: {n.sim.peerLinks.slice(0, 3).map((l) => `${shortNpcName(l.npcName)} (${l.kind}${l.debtGold ? ` ${l.debtGold}g` : ''})`).join(', ')}
                          </div>
                        )}
                        {n.memories.length > 0 && (
                          <div className="text-[10px] text-[#8ee0ad]">
                            Memory: {n.memories[0].text} ({n.memories[0].delta >= 0 ? `+${n.memories[0].delta}` : n.memories[0].delta})
                          </div>
                        )}
                        {n.sim.gossipBeliefs.length > 0 && (
                          <div className={`text-[10px] ${n.sim.gossipBeliefs[0].truthful ? 'text-[#d8e0ef]' : 'text-[#f2cf8d]'}`}>
                            Rumor [{n.sim.gossipBeliefs[0].truthful ? 'True' : 'FALSE'}]: &ldquo;{n.sim.gossipBeliefs[0].claim}&rdquo; (from {n.sim.gossipBeliefs[0].sourceName})
                          </div>
                        )}
                      </>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}

          {tab === 'report' && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="text-sm font-semibold text-[#f7eedc]">
                  {summary ? `Millbrook Changes: Day ${summary.fromDay} → Day ${summary.toDay}` : 'No multi-day skip yet'}
                </div>
                <button
                  type="button"
                  onClick={() => onTimeSkip(7)}
                  className="cursor-pointer rounded bg-[#d9a441] px-3 py-1.5 text-xs font-semibold text-[#131926] hover:bg-[#ebb956]"
                >
                  Skip Another +7 Days
                </button>
              </div>
              {summary ? (
                <>
                  <div className="grid grid-cols-2 gap-2 sm:grid-cols-6">
                    {[
                      { label: 'Bread Price', a: `${summary.breadPriceBefore}g`, b: `${summary.breadPriceAfter}g`, bad: summary.breadPriceAfter > summary.breadPriceBefore },
                      { label: 'Bread Stock', a: summary.breadStockBefore, b: summary.breadStockAfter, bad: summary.breadStockAfter < summary.breadStockBefore },
                      { label: 'Flour Stock', a: summary.flourBefore, b: summary.flourAfter, bad: summary.flourAfter < summary.flourBefore },
                      { label: 'Harvest', a: `${summary.harvestBefore}%`, b: `${summary.harvestAfter}%`, bad: summary.harvestAfter < summary.harvestBefore },
                      { label: 'Crime Rate', a: `${summary.crimeBefore}%`, b: `${summary.crimeAfter}%`, bad: summary.crimeAfter > summary.crimeBefore },
                      { label: 'Treasury', a: `${summary.treasuryBefore}g`, b: `${summary.treasuryAfter}g`, bad: summary.treasuryAfter < summary.treasuryBefore },
                    ].map((m) => (
                      <div key={m.label} className="rounded border border-[#d9a441]/25 bg-[#0e1627] p-2.5 text-center">
                        <div className="text-[10px] text-[#8fa0b8]">{m.label}</div>
                        <div className="mt-0.5 font-mono-num text-[11px] text-[#c2cbdc]">{m.a} → <strong className={m.bad ? 'text-[#f09b95]' : 'text-[#8ee0ad]'}>{m.b}</strong></div>
                      </div>
                    ))}
                  </div>
                  <div className="space-y-1.5">
                    <div className="text-[11px] font-semibold text-[#c7d0e0]">Events During Those Days</div>
                    {summary.changes.length === 0 ? (
                      <p className="text-[#9ea9bf]">Quiet week in Millbrook — routine work continued peacefully.</p>
                    ) : (
                      summary.changes.map((c, idx) => (
                        <div key={idx} className="rounded border border-[#d9a441]/15 bg-[#0e1627] px-3 py-2 text-[11px] text-[#dcd4c4]">
                          {c}
                        </div>
                      ))
                    )}
                  </div>
                </>
              ) : (
                <p className="text-[#9ea9bf]">Click <strong>Skip Another +7 Days</strong> above (or trigger <em>Sicken Miller</em> first!) to inspect real cause-and-effect changes across Millbrook.</p>
              )}
              {(state.migrationLog?.length ?? 0) > 0 && (
                <div className="space-y-1.5 pt-2 border-t border-[#d9a441]/20">
                  <div className="text-[11px] font-semibold text-[#8cc8e6]">Cross-Region NPC Migrations</div>
                  {state.migrationLog!.slice(0, 6).map((m, i) => (
                    <div key={i} className="rounded border border-[#8cc8e6]/25 bg-[#0e1627] px-3 py-1.5 text-[11px] text-[#d8e8ff]">{m}</div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
