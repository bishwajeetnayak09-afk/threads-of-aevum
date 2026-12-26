import regionsJson from '../data/regions.json';
import { computeTravelDays } from '../game/rules';
import type { GameState, RegionData, RegionId, TransportMode } from '../types/game';
import { Compass, X, Navigation, Anchor, ShieldAlert, Calendar } from 'lucide-react';
import { useState } from 'react';

interface WorldMapModalProps {
  state: GameState;
  onClose: () => void;
  onTravel: (to: RegionId, days: number) => void;
  onSetTransport: (mode: TransportMode) => void;
  onChallengeBoss: (regionId: RegionId) => void;
}

export function WorldMapModal({ state, onClose, onTravel, onSetTransport, onChallengeBoss }: WorldMapModalProps) {
  const regions = regionsJson as RegionData[];
  const currentRegion = regions.find((r) => r.id === state.player.region) ?? regions[0];
  const [selectedId, setSelectedId] = useState<RegionId>(currentRegion.id);
  const selected = regions.find((r) => r.id === selectedId) ?? currentRegion;

  const route = currentRegion.connections.find((c) => c.to === selected.id);
  const travelInfo = route
    ? computeTravelDays(route.days, state.player.activeTransport, route.requiresBoat)
    : selected.id === currentRegion.id
      ? { days: 0, allowed: false, reason: 'You are here' }
      : computeTravelDays(5, state.player.activeTransport, false);

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-[#060a14]/85 p-3 md:p-6">
      <div className="flex max-h-[92vh] w-full max-w-6xl flex-col overflow-hidden rounded-lg border border-[#d9a441]/40 bg-[#131c30] shadow-2xl">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#d9a441]/25 px-5 py-3">
          <div className="flex items-center gap-2.5">
            <Compass className="h-5 w-5 text-[#d9a441]" />
            <div>
              <h2 className="font-display text-lg font-bold text-[#f7eedc]">Continent of Aevum</h2>
              <p className="text-[11px] text-[#aeb7c9]">
                Visited {state.player.visitedRegions.length} / 8 regions · Active transport: {state.player.activeTransport}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <div className="flex items-center gap-1 rounded border border-[#d9a441]/25 bg-[#0e1627] p-0.5 text-[11px]">
              {(['foot', 'horse', 'cart', 'boat'] as TransportMode[]).map((mode) => {
                const owned = state.player.transports.includes(mode);
                return (
                  <button
                    key={mode}
                    type="button"
                    disabled={!owned}
                    onClick={() => onSetTransport(mode)}
                    className={`cursor-pointer rounded px-2 py-1 capitalize transition-colors ${
                      state.player.activeTransport === mode
                        ? 'bg-[#d9a441] font-semibold text-[#131926]'
                        : owned
                          ? 'text-[#dcd4c4] hover:bg-[#1e2c48]'
                          : 'cursor-not-allowed text-[#5a647a]'
                    }`}
                  >
                    {mode}
                  </button>
                );
              })}
            </div>
            <button
              type="button"
              aria-label="Close map"
              onClick={onClose}
              className="cursor-pointer rounded p-1.5 text-[#aeb7c9] hover:bg-[#1e2c48] hover:text-[#f7eedc]"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        <div className="grid flex-1 grid-cols-1 overflow-y-auto lg:grid-cols-12">
          {/* Interactive Illustrated Map */}
          <div className="relative min-h-[340px] bg-[#1a1814] lg:col-span-8">
            <img
              src="/src/assets/images/world_map_bg_1798192796289.jpg"
              alt="Illustrated parchment map of the continent of Aevum"
              referrerPolicy="no-referrer"
              className="h-full w-full object-cover select-none"
            />
            <div className="pointer-events-none absolute inset-0 bg-[#0d1526]/15" />

            {/* Region Pins */}
            {regions.map((r) => {
              const isCurrent = r.id === state.player.region;
              const isSelected = r.id === selected.id;
              const visited = state.player.visitedRegions.includes(r.id);
              return (
                <button
                  key={r.id}
                  type="button"
                  onClick={() => setSelectedId(r.id)}
                  style={{ left: `${r.mapX}%`, top: `${r.mapY}%` }}
                  className={`absolute -translate-x-1/2 -translate-y-1/2 cursor-pointer rounded-md border px-2 py-1 text-left shadow-lg transition-transform hover:scale-105 ${
                    isSelected
                      ? 'z-20 border-[#fff3cf] bg-[#d9a441] text-[#131926]'
                      : isCurrent
                        ? 'z-10 border-[#f4cf76] bg-[#131c30]/95 text-[#f4cf76]'
                        : 'border-[#d9a441]/60 bg-[#131c30]/85 text-[#f2e8d4]'
                  }`}
                >
                  <div className="flex items-center gap-1 whitespace-nowrap text-[11px] font-semibold">
                    {isCurrent && <Navigation className="h-2.5 w-2.5 fill-current" />}
                    <span>{r.name}</span>
                  </div>
                  {!visited && !isSelected && (
                    <div className="text-[9px] text-[#aeb7c9]">Unexplored</div>
                  )}
                </button>
              );
            })}
          </div>

          {/* Region Details Sidebar */}
          <div className="flex flex-col justify-between gap-4 border-t border-[#d9a441]/25 bg-[#101829] p-5 lg:col-span-4 lg:border-l lg:border-t-0">
            <div className="space-y-3">
              <div>
                <div className="font-display text-xl font-bold text-[#f7eedc]">{selected.name}</div>
                <div className="text-xs text-[#d9a441]">{selected.subtitle}</div>
                <div className="mt-1 text-[11px] text-[#9ea9bf]">Ruler: {selected.ruler}</div>
              </div>

              <div className="space-y-1.5 border-t border-[#d9a441]/15 pt-3 text-xs">
                <div className="flex items-center justify-between text-[#c9d2e2]">
                  <span>Towns</span>
                  <span className="text-right text-[#f2e8d4]">{selected.towns.join(', ')}</span>
                </div>
                <div className="flex items-center justify-between text-[#c9d2e2]">
                  <span>Supplies</span>
                  <span className="text-right text-[#8ee0ad]">{selected.economy.supply.join(', ')}</span>
                </div>
                <div className="flex items-center justify-between text-[#c9d2e2]">
                  <span>High Demand</span>
                  <span className="text-right text-[#f4cf76]">{selected.economy.demand.join(', ')}</span>
                </div>
                <div className="flex items-center justify-between text-[#c9d2e2]">
                  <span>Regional Dish</span>
                  <span className="text-right text-[#f2e8d4]">{selected.foods[0]}</span>
                </div>
                <div className="flex items-center justify-between text-[#c9d2e2]">
                  <span className="inline-flex items-center gap-1"><Calendar className="h-3 w-3 text-[#d9a441]" /> Festival</span>
                  <span className="text-right text-[#f2e8d4]">{selected.festival.name} ({selected.festival.season})</span>
                </div>
              </div>

              <div className="border-t border-[#d9a441]/15 pt-3">
                <div className="mb-1 text-[11px] font-semibold text-[#e6dac3]">Local Laws</div>
                <ul className="space-y-1 text-[11px] text-[#aeb7c9]">
                  {selected.laws.slice(0, 2).map((law) => (
                    <li key={law}>• {law}</li>
                  ))}
                </ul>
              </div>

              <div className="border-t border-[#d9a441]/15 pt-3">
                <div className="mb-1 text-[11px] font-semibold text-[#c9a8f5]">Whispers & Secrets</div>
                <p className="text-[11px] italic text-[#b7c0d4]">{selected.secrets[0]}</p>
              </div>
            </div>

            <div className="space-y-2 border-t border-[#d9a441]/20 pt-3">
              {selected.id !== currentRegion.id ? (
                <>
                  {!travelInfo.allowed && (
                    <div className="flex items-center gap-1.5 text-[11px] text-[#f09b95]">
                      <Anchor className="h-3.5 w-3.5 shrink-0" />
                      <span>{travelInfo.reason}</span>
                    </div>
                  )}
                  <button
                    type="button"
                    disabled={!travelInfo.allowed}
                    onClick={() => onTravel(selected.id, travelInfo.days)}
                    className={`w-full cursor-pointer rounded-md px-4 py-2.5 text-xs font-semibold transition-colors ${
                      travelInfo.allowed
                        ? 'bg-[#d9a441] text-[#131926] hover:bg-[#e8b959]'
                        : 'cursor-not-allowed bg-[#242e44] text-[#788299]'
                    }`}
                  >
                    Travel to {selected.name} ({travelInfo.days} {travelInfo.days === 1 ? 'day' : 'days'})
                  </button>
                </>
              ) : (
                <button
                  type="button"
                  onClick={() => onChallengeBoss(selected.id)}
                  className="inline-flex w-full cursor-pointer items-center justify-center gap-1.5 rounded-md border border-[#c9534b]/60 bg-[#3a1f24] px-4 py-2.5 text-xs font-semibold text-[#ffd1cc] hover:bg-[#4e282e]"
                >
                  <ShieldAlert className="h-3.5 w-3.5" />
                  Seek Regional Boss
                </button>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
