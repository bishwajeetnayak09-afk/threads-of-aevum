import storyJson from '../data/story.json';
import type { GameState } from '../types/game';
import { BookOpen, X, Crown, CheckCircle2 } from 'lucide-react';
import { useState } from 'react';

interface JournalModalProps {
  state: GameState;
  onClose: () => void;
  onChooseEnding: (ending: 'mend' | 'rule' | 'destroy' | 'quiet') => void;
}

export function JournalModal({ state, onClose, onChooseEnding }: JournalModalProps) {
  const [tab, setTab] = useState<'story' | 'news' | 'quests' | 'world' | 'log'>('story');
  const currentAct = storyJson.acts.find((a) => a.act === state.story.act) ?? storyJson.acts[0];
  const sim = state.heartlandSim;

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-[#060a14]/85 p-3 md:p-6">
      <div className="flex max-h-[90vh] w-full max-w-4xl flex-col overflow-hidden rounded-lg border border-[#d9a441]/40 bg-[#131c30] shadow-2xl">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#d9a441]/25 px-5 py-3">
          <div className="flex items-center gap-2.5">
            <BookOpen className="h-5 w-5 text-[#d9a441]" />
            <div>
              <h2 className="font-display text-lg font-bold text-[#f7eedc]">Chronicle & Journal</h2>
              <p className="text-[11px] text-[#aeb7c9]">{currentAct.title} · {state.story.threadsSnappedTotal} Threads snapped</p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <div className="flex items-center gap-1 rounded border border-[#d9a441]/25 bg-[#0e1627] p-0.5 text-xs">
              {[
                { id: 'story', label: 'Story Acts' },
                { id: 'news', label: 'Village News' },
                { id: 'quests', label: 'Quests' },
                { id: 'world', label: 'World Events' },
                { id: 'log', label: 'Log' },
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
            <button type="button" aria-label="Close journal" onClick={onClose} className="cursor-pointer rounded p-1.5 text-[#aeb7c9] hover:bg-[#1e2c48]">
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        <div className="aevum-scroll flex-1 overflow-y-auto p-5">
          {tab === 'story' && (
            <div className="space-y-4">
              {storyJson.acts.map((act) => {
                const isCurrent = act.act === state.story.act;
                const isDone = act.act < state.story.act;
                return (
                  <div
                    key={act.act}
                    className={`rounded-md border p-4 text-xs ${
                      isCurrent
                        ? 'border-[#f4cf76] bg-[#1e2840]'
                        : isDone
                          ? 'border-[#72c997]/40 bg-[#142422]'
                          : 'border-[#d9a441]/15 bg-[#0e1627] opacity-75'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-display text-sm font-bold text-[#f7eedc]">{act.title}</span>
                      <span className="text-[11px] text-[#d9a441]">{isDone ? 'Completed' : isCurrent ? 'Current Act' : 'Ahead'}</span>
                    </div>
                    <p className="mt-1.5 leading-relaxed text-[#cfd6e3]">{act.summary}</p>
                    <p className="mt-2 text-[11px] text-[#f4cf76]">Objective: {act.objective}</p>
                  </div>
                );
              })}

              {state.story.act >= 5 && (
                <div className="rounded-md border border-[#f4cf76]/60 bg-[#261f33] p-5">
                  <div className="flex items-center gap-2 font-display text-base font-bold text-[#f4cf76]">
                    <Crown className="h-4 w-4" /> The Last Thread — Choose Your Ending
                  </div>
                  <div className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-2">
                    <button type="button" onClick={() => onChooseEnding('mend')} className="cursor-pointer rounded border border-[#f4cf76]/50 bg-[#302819] px-3 py-2.5 text-left text-xs text-[#fff4d6] hover:bg-[#423622]">
                      <div className="font-semibold">Mend the Threads</div>
                      <div className="text-[10px] text-[#d9cca3]">Close the sky rift and heal Aevum.</div>
                    </button>
                    <button type="button" onClick={() => onChooseEnding('rule')} className="cursor-pointer rounded border border-[#c394f5]/50 bg-[#2a1f3d] px-3 py-2.5 text-left text-xs text-[#efe3ff] hover:bg-[#3a2b54]">
                      <div className="font-semibold">Rule the Threads</div>
                      <div className="text-[10px] text-[#c7b3e6]">Claim the Severed Loom as Sovereign.</div>
                    </button>
                    <button type="button" onClick={() => onChooseEnding('destroy')} className="cursor-pointer rounded border border-[#c9534b]/50 bg-[#381d22] px-3 py-2.5 text-left text-xs text-[#ffd6d1] hover:bg-[#4c272e]">
                      <div className="font-semibold">Destroy the Threads</div>
                      <div className="text-[10px] text-[#e6b3ad]">Free every soul from Thread-bound fate.</div>
                    </button>
                    <button type="button" onClick={() => onChooseEnding('quiet')} className="cursor-pointer rounded border border-[#72c997]/50 bg-[#182e25] px-3 py-2.5 text-left text-xs text-[#d9f7e4] hover:bg-[#224234]">
                      <div className="font-semibold">Live Quietly</div>
                      <div className="text-[10px] text-[#a3d4b6]">Return home to hearth, work, and loved ones.</div>
                    </button>
                  </div>
                </div>
              )}

              <div className="border-t border-[#d9a441]/15 pt-3 text-[11px] leading-relaxed text-[#8fa0b8]">
                Credits & Licenses: Pixel tiles & character sprites built on the{' '}
                <span className="text-[#dcd4c4]">Liberated Pixel Cup (LPC / LPC Revised / ULPC)</span> ecosystem by{' '}
                <span className="text-[#dcd4c4]">Sharm, HughSpectrum, Zabin, Redshrike, ElizaWy, Wulax, BlueCarrot16, BenCreating, Durrani & contributors</span>{' '}
                under <span className="text-[#f4cf76]">OGA-BY 3.0 / CC-BY-SA 3.0 / GPL 3.0</span> (see{' '}
                <span className="font-mono-num text-[#dcd4c4]">CREDITS.md</span>), paired with custom key-art backdrops and local Web Audio synthesis.
              </div>
            </div>
          )}

          {tab === 'news' && (
            <div className="space-y-4 text-xs">
              {sim ? (
                <>
                  <div className="grid grid-cols-2 gap-2 sm:grid-cols-6">
                    {[
                      { label: 'Harvest', value: `${Math.round(sim.harvestQuality * 100)}%`, warn: sim.harvestQuality < 0.75 },
                      { label: 'Wheat', value: sim.wheatStock, warn: sim.wheatStock < 10 },
                      { label: 'Flour', value: sim.flourStock, warn: sim.flourStock < 8 },
                      { label: 'Bread', value: sim.breadStock, warn: sim.breadStock <= 0 },
                      { label: 'Loaf Price', value: `${sim.prices.oat_loaf}g`, warn: sim.prices.oat_loaf >= 14 },
                      { label: 'Crime', value: `${Math.round(sim.crimeRate)}%`, warn: sim.crimeRate >= 35 },
                    ].map((stat) => (
                      <div key={stat.label} className="rounded border border-[#d9a441]/20 bg-[#0e1627] px-2.5 py-2 text-center">
                        <div className="text-[10px] text-[#8fa0b8]">{stat.label}</div>
                        <div className={`font-mono-num text-sm font-semibold ${stat.warn ? 'text-[#f09b95]' : 'text-[#f7eedc]'}`}>{stat.value}</div>
                      </div>
                    ))}
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {sim.shops.map((sh) => (
                      <span
                        key={sh.id}
                        className={`rounded border px-2 py-1 text-[10px] ${
                          sh.isOpen ? 'border-[#72c997]/35 bg-[#142921] text-[#9ef0b8]' : 'border-[#c9534b]/45 bg-[#2b181d] text-[#ffc9c4]'
                        }`}
                      >
                        <strong>{sh.name}</strong>: {sh.statusReason}
                      </span>
                    ))}
                  </div>
                  <div className="space-y-2">
                    {sim.news.map((n) => (
                      <div key={n.id} className="rounded-md border border-[#d9a441]/20 bg-[#0e1627] p-3">
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-semibold text-[#f7eedc]">{n.headline}</span>
                          <span className="font-mono-num shrink-0 text-[10px] text-[#d9a441] capitalize">
                            Y{n.year} D{n.day} · {n.category}
                          </span>
                        </div>
                        {(n.cause || n.effect) && (
                          <div className="mt-1 flex flex-wrap gap-x-4 gap-y-0.5 text-[11px] text-[#aeb7c9]">
                            {n.cause && <span><strong className="text-[#e0b86c]">Cause:</strong> {n.cause}</span>}
                            {n.effect && <span><strong className="text-[#8cc8e6]">Effect:</strong> {n.effect}</span>}
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                </>
              ) : (
                <p className="text-[#9ea9bf]">Village simulation initializes on Day 1 in Heartland.</p>
              )}
            </div>
          )}

          {tab === 'quests' && (
            <div className="space-y-2.5">
              {state.quests.map((q) => (
                <div key={q.id} className="rounded-md border border-[#d9a441]/20 bg-[#0e1627] p-3.5 text-xs">
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1.5 font-semibold text-[#f7eedc]">
                      {q.status === 'completed' && <CheckCircle2 className="h-3.5 w-3.5 text-[#72c997]" />}
                      {q.title}
                    </span>
                    <span className="font-mono-num text-[11px] text-[#d9a441]">
                      {q.status === 'completed' ? 'Done' : `${q.progress}/${q.goal}`} · {q.rewardGold}g
                    </span>
                  </div>
                  <p className="mt-1 text-[11px] text-[#c2cbdc]">{q.description}</p>
                </div>
              ))}
            </div>
          )}

          {tab === 'world' && (
            <div className="space-y-2.5">
              {state.events.map((ev) => (
                <div key={ev.id} className="rounded-md border border-[#d9a441]/20 bg-[#0e1627] p-3.5 text-xs">
                  <div className="flex justify-between">
                    <span className="font-semibold text-[#f7eedc]">{ev.title}</span>
                    <span className="font-mono-num text-[10px] text-[#d9a441] capitalize">{ev.kind} · {ev.daysLeft}d</span>
                  </div>
                  <p className="mt-1 text-[11px] text-[#c2cbdc]">{ev.description}</p>
                </div>
              ))}
            </div>
          )}

          {tab === 'log' && (
            <div className="space-y-1.5 text-xs">
              {state.log.slice(0, 60).map((entry, idx) => (
                <div key={idx} className="flex gap-3 border-b border-[#d9a441]/10 pb-1.5">
                  <span className="font-mono-num shrink-0 text-[10px] text-[#8fa0b8]">Y{entry.year} D{entry.day}</span>
                  <span className={entry.kind === 'story' ? 'text-[#f4cf76]' : entry.kind === 'warn' ? 'text-[#f09b95]' : entry.kind === 'good' ? 'text-[#8ee0ad]' : 'text-[#d3dae6]'}>
                    {entry.text}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
