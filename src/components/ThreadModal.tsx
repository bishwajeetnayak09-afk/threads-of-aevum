import threadsJson from '../data/threads.json';
import type { GameState, ThreadCostType, ThreadElement, ThreadStyle } from '../types/game';
import { Sparkles, X, Check } from 'lucide-react';

interface ThreadModalProps {
  state: GameState;
  onClose: () => void;
  onReweave: (element: ThreadElement, style: ThreadStyle, costType: ThreadCostType) => void;
  onUnlockNode: (nodeId: string, cost: number) => void;
}

export function ThreadModal({ state, onClose, onReweave, onUnlockNode }: ThreadModalProps) {
  const { thread } = state.player;
  const activeElem = threadsJson.elements.find((e) => e.id === thread.element) ?? threadsJson.elements[7];
  const mutation = threadsJson.mutations.find((m) => m.combo[0] === thread.element && m.combo[1] === thread.style);
  const availablePoints = Math.max(0, state.player.level + Math.floor(thread.resonance / 10) - thread.unlockedNodes.length);

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-[#060a14]/85 p-3 md:p-6">
      <div className="flex max-h-[90vh] w-full max-w-4xl flex-col overflow-hidden rounded-lg border border-[#d9a441]/40 bg-[#131c30] shadow-2xl">
        <div className="flex items-center justify-between border-b border-[#d9a441]/25 px-5 py-3">
          <div className="flex items-center gap-2.5">
            <Sparkles className="h-5 w-5" style={{ color: activeElem.color }} />
            <div>
              <h2 className="font-display text-lg font-bold text-[#f7eedc]">{thread.name}</h2>
              <p className="font-mono-num text-[11px] text-[#aeb7c9]">
                Level {thread.level} · Resonance {thread.resonance} · Growth Points: {availablePoints}
              </p>
            </div>
          </div>
          <button type="button" aria-label="Close thread" onClick={onClose} className="cursor-pointer rounded p-1.5 text-[#aeb7c9] hover:bg-[#1e2c48]">
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="aevum-scroll flex-1 space-y-5 overflow-y-auto p-5">
          {mutation && (
            <div className="rounded-md border border-[#f4cf76]/60 bg-[#2b2238] px-4 py-3 text-xs text-[#fff4d6]">
              <span className="font-semibold text-[#f4cf76]">Rare Mutation Active — {mutation.name}: </span>
              {mutation.effect}
            </div>
          )}

          {/* Combination Builder */}
          <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
            <div className="rounded-md border border-[#d9a441]/20 bg-[#0e1627] p-3.5">
              <div className="mb-2 text-xs font-semibold text-[#f7eedc]">Element</div>
              <div className="flex flex-wrap gap-1.5">
                {threadsJson.elements.map((el) => (
                  <button
                    key={el.id}
                    type="button"
                    onClick={() => onReweave(el.id as ThreadElement, thread.style, thread.costType)}
                    className={`cursor-pointer rounded border px-2 py-1 text-[11px] ${
                      thread.element === el.id ? 'border-[#f4cf76] bg-[#243252] text-[#fff6e0]' : 'border-[#d9a441]/15 text-[#aeb7c9]'
                    }`}
                  >
                    <span style={{ color: el.color }}>{el.id}</span>
                  </button>
                ))}
              </div>
              <p className="mt-2 text-[10px] text-[#9ea9bf]">{activeElem.effect}</p>
            </div>

            <div className="rounded-md border border-[#d9a441]/20 bg-[#0e1627] p-3.5">
              <div className="mb-2 text-xs font-semibold text-[#f7eedc]">Style</div>
              <div className="flex flex-wrap gap-1.5">
                {threadsJson.styles.map((st) => (
                  <button
                    key={st.id}
                    type="button"
                    onClick={() => onReweave(thread.element, st.id as ThreadStyle, thread.costType)}
                    className={`cursor-pointer rounded border px-2 py-1 text-[11px] ${
                      thread.style === st.id ? 'border-[#f4cf76] bg-[#243252] text-[#fff6e0]' : 'border-[#d9a441]/15 text-[#aeb7c9]'
                    }`}
                  >
                    {st.id}
                  </button>
                ))}
              </div>
              <p className="mt-2 text-[10px] text-[#9ea9bf]">
                {threadsJson.styles.find((s) => s.id === thread.style)?.bonus}
              </p>
            </div>

            <div className="rounded-md border border-[#d9a441]/20 bg-[#0e1627] p-3.5">
              <div className="mb-2 text-xs font-semibold text-[#f7eedc]">Weave Cost</div>
              <div className="flex flex-wrap gap-1.5">
                {threadsJson.costs.map((c) => (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => onReweave(thread.element, thread.style, c.id as ThreadCostType)}
                    className={`cursor-pointer rounded border px-2 py-1 text-[11px] ${
                      thread.costType === c.id ? 'border-[#f4cf76] bg-[#243252] text-[#fff6e0]' : 'border-[#d9a441]/15 text-[#aeb7c9]'
                    }`}
                  >
                    {c.id}
                  </button>
                ))}
              </div>
              <p className="mt-2 text-[10px] text-[#9ea9bf]">
                {threadsJson.costs.find((c) => c.id === thread.costType)?.desc}
              </p>
            </div>
          </div>

          {/* Growth Tree */}
          <div>
            <div className="mb-2 text-xs font-semibold text-[#f4cf76]">Growth Tree</div>
            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
              {threadsJson.growthNodes.map((node) => {
                const unlocked = thread.unlockedNodes.includes(node.id);
                const reqMet = !node.requires || thread.unlockedNodes.includes(node.requires);
                const canBuy = !unlocked && reqMet && availablePoints >= node.cost;
                return (
                  <div
                    key={node.id}
                    className={`flex flex-col justify-between rounded-md border p-3 text-xs ${
                      unlocked ? 'border-[#72c997]/60 bg-[#182e25]' : 'border-[#d9a441]/20 bg-[#0e1627]'
                    }`}
                  >
                    <div>
                      <div className="flex items-center justify-between">
                        <span className="font-semibold text-[#f7eedc]">{node.name}</span>
                        <span className="font-mono-num text-[10px] text-[#d9a441]">T{node.tier}</span>
                      </div>
                      <p className="mt-1 text-[11px] text-[#c7d0e0]">{node.bonus}</p>
                    </div>
                    <button
                      type="button"
                      disabled={!canBuy}
                      onClick={() => onUnlockNode(node.id, node.cost)}
                      className={`mt-2.5 inline-flex w-full cursor-pointer items-center justify-center gap-1 rounded py-1.5 text-[11px] font-semibold ${
                        unlocked
                          ? 'bg-[#214534] text-[#8ee0ad]'
                          : canBuy
                            ? 'bg-[#d9a441] text-[#131926] hover:bg-[#e8b959]'
                            : 'cursor-not-allowed bg-[#1b2233] text-[#6d778c]'
                      }`}
                    >
                      {unlocked ? <><Check className="h-3 w-3" /> Woven</> : `Unlock (${node.cost} pt)`}
                    </button>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Rare Combinations Reference */}
          <div className="border-t border-[#d9a441]/15 pt-3">
            <div className="mb-2 text-xs font-semibold text-[#c9a8f5]">Known Rare Combinations</div>
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3 text-[11px]">
              {threadsJson.mutations.map((m) => (
                <div key={m.id} className="rounded border border-[#c394f5]/20 bg-[#101627] px-3 py-2 text-[#cfd6e3]">
                  <div className="font-semibold text-[#e6d1ff]">{m.name} ({m.combo[0]} + {m.combo[1]})</div>
                  <div className="mt-0.5 text-[10px] text-[#9ea9bf]">{m.effect}</div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
