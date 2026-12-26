import { useEffect, useState } from 'react';
import itemsJson from '../data/items.json';
import { canAffordRecipe } from '../game/rules';
import { getRegionData } from '../game/state';
import { getDynamicItemPrice } from '../game/villageSim';
import type { GameState, ItemData } from '../types/game';
import { Backpack, X, Hammer, ShoppingBag, Landmark, Fish } from 'lucide-react';

interface InventoryModalProps {
  state: GameState;
  onClose: () => void;
  onUseItem: (id: string) => void;
  onEquipItem: (id: string) => void;
  onBuyItem: (id: string) => void;
  onSellItem: (id: string) => void;
  onCraftItem: (id: string) => void;
  onGather: (kind: 'forage' | 'fish' | 'mine') => void;
  onBank: (kind: 'deposit' | 'withdraw' | 'pay_tax', amount: number) => void;
  onBuyProperty: () => void;
  initialTab?: 'bag' | 'craft' | 'market' | 'bank';
}

export function InventoryModal({
  state,
  onClose,
  onUseItem,
  onEquipItem,
  onBuyItem,
  onSellItem,
  onCraftItem,
  onGather,
  onBank,
  onBuyProperty,
  initialTab = 'bag',
}: InventoryModalProps) {
  const [tab, setTab] = useState<'bag' | 'craft' | 'market' | 'bank'>(initialTab);
  useEffect(() => {
    setTab(initialTab);
  }, [initialTab]);
  const items = itemsJson as ItemData[];
  const region = getRegionData(state.player.region);
  const ownedEntries = Object.entries(state.player.inventory).filter(([, c]) => c > 0);
  const recipes = items.filter((i) => i.recipe);

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-[#060a14]/85 p-3 md:p-6">
      <div className="flex max-h-[90vh] w-full max-w-5xl flex-col overflow-hidden rounded-lg border border-[#d9a441]/40 bg-[#131c30] shadow-2xl">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#d9a441]/25 px-5 py-3">
          <div className="flex items-center gap-2.5">
            <Backpack className="h-5 w-5 text-[#d9a441]" />
            <div>
              <h2 className="font-display text-lg font-bold text-[#f7eedc]">Pack, Craft & Ledger</h2>
              <p className="font-mono-num text-[11px] text-[#aeb7c9]">
                Gold {state.player.gold}g · Bank {state.player.bankGold}g · Tax Due {state.player.taxOwed}g
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <div className="flex items-center gap-1 rounded border border-[#d9a441]/25 bg-[#0e1627] p-0.5 text-xs">
              {[
                { id: 'bag', label: 'Bag' },
                { id: 'craft', label: 'Craft & Cook' },
                { id: 'market', label: 'Market' },
                { id: 'bank', label: 'Bank & Estate' },
              ].map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setTab(t.id as typeof tab)}
                  className={`cursor-pointer rounded px-2.5 py-1 ${tab === t.id ? 'bg-[#d9a441] font-semibold text-[#131926]' : 'text-[#dcd4c4]'}`}
                >
                  {t.label}
                </button>
              ))}
            </div>
            <button type="button" aria-label="Close bag" onClick={onClose} className="cursor-pointer rounded p-1.5 text-[#aeb7c9] hover:bg-[#1e2c48]">
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        <div className="aevum-scroll flex-1 overflow-y-auto p-5">
          {tab === 'bag' && (
            <div className="space-y-4">
              <div className="flex flex-wrap gap-2">
                <button type="button" onClick={() => onGather('forage')} className="inline-flex cursor-pointer items-center gap-1.5 rounded border border-[#72c997]/40 bg-[#172e24] px-3 py-1.5 text-xs text-[#d6f7e4] hover:bg-[#214233]">
                  Forage Herbs
                </button>
                <button type="button" onClick={() => onGather('fish')} className="inline-flex cursor-pointer items-center gap-1.5 rounded border border-[#5ad4d4]/40 bg-[#172d38] px-3 py-1.5 text-xs text-[#d4f4f7] hover:bg-[#21404f]">
                  <Fish className="h-3.5 w-3.5" /> Cast Line
                </button>
                <button type="button" onClick={() => onGather('mine')} className="inline-flex cursor-pointer items-center gap-1.5 rounded border border-[#e08743]/40 bg-[#332219] px-3 py-1.5 text-xs text-[#ffe2cc] hover:bg-[#473023]">
                  Gather Ore / Timber
                </button>
              </div>

              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
                {ownedEntries.length === 0 ? (
                  <p className="text-xs text-[#9ea9bf]">Your pack is empty.</p>
                ) : (
                  ownedEntries.map(([id, qty]) => {
                    const item = items.find((i) => i.id === id);
                    if (!item) return null;
                    const equipped = state.player.equippedWeapon === id || state.player.equippedArmor === id;
                    return (
                      <div key={id} className="flex flex-col justify-between rounded-md border border-[#d9a441]/20 bg-[#0e1627] p-3 text-xs">
                        <div>
                          <div className="flex items-baseline justify-between gap-2">
                            <span className="font-semibold text-[#f7eedc]">{item.name}</span>
                            <span className="font-mono-num text-[#d9a441]">×{qty}</span>
                          </div>
                          <div className="mt-0.5 text-[10px] text-[#8fa0b8] capitalize">{item.kind} · {item.value}g</div>
                          <p className="mt-1 text-[11px] text-[#c2cbdc]">{item.description}</p>
                        </div>
                        <div className="mt-2.5 flex gap-1.5">
                          {(item.kind === 'food' || item.kind === 'medicine' || item.kind === 'gift') && (
                            <button type="button" onClick={() => onUseItem(id)} className="flex-1 cursor-pointer rounded bg-[#d9a441] py-1 text-[11px] font-semibold text-[#131926] hover:bg-[#e8b959]">
                              Use
                            </button>
                          )}
                          {(item.kind === 'weapon' || item.kind === 'armor') && (
                            <button type="button" onClick={() => onEquipItem(id)} className="flex-1 cursor-pointer rounded bg-[#1f3152] py-1 text-[11px] font-semibold text-[#f4cf76] hover:bg-[#2a426e]">
                              {equipped ? 'Equipped' : 'Equip'}
                            </button>
                          )}
                          <button type="button" onClick={() => onSellItem(id)} className="cursor-pointer rounded border border-[#d9a441]/25 px-2.5 py-1 text-[11px] text-[#dcd4c4] hover:bg-[#1e2c48]">
                            Sell ({Math.max(1, Math.round(item.value * 0.7))}g)
                          </button>
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
            </div>
          )}

          {tab === 'craft' && (
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              {recipes.map((r) => {
                const ok = canAffordRecipe(state.player.inventory, r.recipe);
                return (
                  <div key={r.id} className="flex flex-col justify-between rounded-md border border-[#d9a441]/20 bg-[#0e1627] p-3.5 text-xs">
                    <div>
                      <div className="flex items-center justify-between">
                        <span className="inline-flex items-center gap-1.5 font-semibold text-[#f7eedc]">
                          <Hammer className="h-3.5 w-3.5 text-[#d9a441]" /> {r.name}
                        </span>
                        <span className="text-[10px] text-[#9ea9bf] capitalize">{r.kind}</span>
                      </div>
                      <p className="mt-1 text-[11px] text-[#c2cbdc]">{r.description}</p>
                      <div className="mt-2 flex flex-wrap gap-2 font-mono-num text-[10px] text-[#aeb7c9]">
                        {Object.entries(r.recipe!).map(([ing, need]) => {
                          const have = state.player.inventory[ing] ?? 0;
                          return (
                            <span key={ing} className={have >= need ? 'text-[#8ee0ad]' : 'text-[#f09b95]'}>
                              {ing.replace('_', ' ')} {have}/{need}
                            </span>
                          );
                        })}
                      </div>
                    </div>
                    <button
                      type="button"
                      disabled={!ok}
                      onClick={() => onCraftItem(r.id)}
                      className={`mt-3 w-full cursor-pointer rounded py-1.5 text-[11px] font-semibold ${
                        ok ? 'bg-[#d9a441] text-[#131926] hover:bg-[#e8b959]' : 'cursor-not-allowed bg-[#1b2233] text-[#6d778c]'
                      }`}
                    >
                      {ok ? 'Craft / Cook' : 'Missing Ingredients'}
                    </button>
                  </div>
                );
              })}
            </div>
          )}

          {tab === 'market' && (
            <div className="space-y-3">
              <div className="text-xs text-[#aeb7c9]">
                Trading in <span className="text-[#f4cf76]">{region.name}</span> · Local supply: {region.economy.supply.join(', ')}
              </div>
              {state.player.region === 'heartland' && state.heartlandSim && (
                <div className="space-y-2 rounded-md border border-[#d9a441]/25 bg-[#0e1627] p-3 text-[11px]">
                  <div className="flex flex-wrap items-center gap-x-4 gap-y-1 font-mono-num text-[#d8e0ef]">
                    <span>Harvest: <strong className={state.heartlandSim.harvestQuality < 0.75 ? 'text-[#f09b95]' : 'text-[#8ee0ad]'}>{Math.round(state.heartlandSim.harvestQuality * 100)}%</strong></span>
                    <span>Wheat: <strong>{state.heartlandSim.wheatStock}</strong></span>
                    <span>Flour: <strong className={state.heartlandSim.flourStock < 8 ? 'text-[#f09b95]' : 'text-[#f2e8d4]'}>{state.heartlandSim.flourStock}</strong></span>
                    <span>Bread: <strong className={state.heartlandSim.breadStock <= 0 ? 'text-[#f09b95]' : 'text-[#f2e8d4]'}>{state.heartlandSim.breadStock}</strong></span>
                    <span>Crime: <strong className={state.heartlandSim.crimeRate >= 35 ? 'text-[#f09b95]' : 'text-[#aeb7c9]'}>{Math.round(state.heartlandSim.crimeRate)}%</strong></span>
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {state.heartlandSim.shops.map((sh) => (
                      <span
                        key={sh.id}
                        title={sh.statusReason}
                        className={`rounded border px-2 py-0.5 text-[10px] ${
                          sh.isOpen
                            ? 'border-[#72c997]/35 bg-[#152820] text-[#9ef0b8]'
                            : 'border-[#c9534b]/40 bg-[#2b181d] text-[#ffc9c4]'
                        }`}
                      >
                        {sh.name.replace('Millbrook ', '')}: {sh.isOpen ? 'Open' : sh.statusReason}
                      </span>
                    ))}
                  </div>
                </div>
              )}
              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
                {items.filter((i) => !i.recipe || i.kind === 'medicine' || i.kind === 'food' || i.kind === 'weapon' || i.kind === 'armor').map((item) => {
                  const price = getDynamicItemPrice(state, item.id, item.value);
                  const diff = price - item.value;
                  const soldOut = state.player.region === 'heartland' && item.id === 'oat_loaf' && (state.heartlandSim?.breadStock ?? 1) <= 0;
                  const canBuy = !soldOut && state.player.gold >= price;
                  return (
                    <div key={item.id} className="flex flex-col justify-between rounded-md border border-[#d9a441]/20 bg-[#0e1627] p-3 text-xs">
                      <div>
                        <div className="flex items-baseline justify-between gap-2">
                          <span className="font-semibold text-[#f7eedc]">{item.name}</span>
                          <span className="font-mono-num text-[#f4cf76]">
                            {price}g
                            {diff !== 0 && (
                              <span className={`ml-1 text-[10px] ${diff > 0 ? 'text-[#f09b95]' : 'text-[#8ee0ad]'}`}>
                                ({diff > 0 ? `+${diff}` : diff})
                              </span>
                            )}
                          </span>
                        </div>
                        <div className="text-[10px] text-[#8fa0b8] capitalize">{item.kind}</div>
                        <p className="mt-1 text-[11px] text-[#c2cbdc]">{item.description}</p>
                      </div>
                      <button
                        type="button"
                        disabled={!canBuy}
                        onClick={() => onBuyItem(item.id)}
                        className={`mt-2.5 inline-flex w-full cursor-pointer items-center justify-center gap-1 rounded py-1.5 text-[11px] font-semibold ${
                          canBuy ? 'bg-[#d9a441] text-[#131926] hover:bg-[#e8b959]' : 'cursor-not-allowed bg-[#1b2233] text-[#6d778c]'
                        }`}
                      >
                        <ShoppingBag className="h-3 w-3" /> {soldOut ? 'Sold Out (No Bread)' : `Buy (${price}g)`}
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {tab === 'bank' && (
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              <div className="rounded-md border border-[#d9a441]/25 bg-[#0e1627] p-4 space-y-3 text-xs">
                <div className="flex items-center gap-2 font-display text-base font-semibold text-[#f7eedc]">
                  <Landmark className="h-4 w-4 text-[#d9a441]" /> Vault & Taxes
                </div>
                <div className="flex justify-between font-mono-num text-[#c7d0e0]">
                  <span>Purse Gold</span>
                  <span className="text-[#f4cf76]">{state.player.gold}g</span>
                </div>
                <div className="flex justify-between font-mono-num text-[#c7d0e0]">
                  <span>Bank Savings (earns seasonal interest)</span>
                  <span className="text-[#8ee0ad]">{state.player.bankGold}g</span>
                </div>
                <div className="flex justify-between font-mono-num text-[#c7d0e0]">
                  <span>Regional Taxes Owed ({Math.round(region.economy.baseTaxRate * 100)}%)</span>
                  <span className="text-[#f09b95]">{state.player.taxOwed}g</span>
                </div>
                <div className="flex flex-wrap gap-2 pt-2">
                  <button type="button" onClick={() => onBank('deposit', 50)} className="cursor-pointer rounded bg-[#1d304f] px-3 py-1.5 text-[#f4cf76] hover:bg-[#274069]">
                    Deposit 50g
                  </button>
                  <button type="button" onClick={() => onBank('withdraw', 50)} className="cursor-pointer rounded bg-[#1d304f] px-3 py-1.5 text-[#f2e8d4] hover:bg-[#274069]">
                    Withdraw 50g
                  </button>
                  <button type="button" disabled={state.player.taxOwed <= 0} onClick={() => onBank('pay_tax', state.player.taxOwed)} className="cursor-pointer rounded bg-[#d9a441] px-3 py-1.5 font-semibold text-[#131926] disabled:cursor-not-allowed disabled:opacity-40">
                    Pay Taxes
                  </button>
                </div>
              </div>

              <div className="rounded-md border border-[#d9a441]/25 bg-[#0e1627] p-4 space-y-3 text-xs">
                <div className="font-display text-base font-semibold text-[#f7eedc]">Property & Companions</div>
                <div>
                  <div className="text-[#aeb7c9]">Owned Homes ({state.player.properties.length})</div>
                  {state.player.properties.map((p, i) => (
                    <div key={i} className="mt-1 flex justify-between text-[#f2e8d4]">
                      <span>{p.name}</span>
                      <span className="font-mono-num text-[#8ee0ad]">+{p.income}g/season</span>
                    </div>
                  ))}
                  <button
                    type="button"
                    disabled={state.player.gold < 180}
                    onClick={onBuyProperty}
                    className={`mt-2 w-full cursor-pointer rounded py-2 font-semibold ${
                      state.player.gold >= 180 ? 'bg-[#d9a441] text-[#131926] hover:bg-[#e8b959]' : 'cursor-not-allowed bg-[#1b2233] text-[#6d778c]'
                    }`}
                  >
                    Buy Cottage in {region.name} (180g)
                  </button>
                </div>
                <div className="border-t border-[#d9a441]/15 pt-2">
                  <div className="text-[#aeb7c9]">Pets ({state.player.pets.length})</div>
                  <div className="mt-1 text-[#dcd4c4]">
                    {state.player.pets.length > 0
                      ? state.player.pets.map((pt) => `${pt.name} (${pt.species})`).join(', ')
                      : 'Buy a Hound, Owl, or Dusk Fox in the Market tab.'}
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
