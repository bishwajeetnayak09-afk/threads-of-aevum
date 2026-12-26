import { useState } from 'react';
import {
  ADOPTION_COST,
  COUNCIL_CAMPAIGN_COST,
  ensureHumanLifeState,
  getStageLabel,
  MILITARY_RANKS,
  type LifeActionResult,
} from '../game/humanLife';
import type { GameState } from '../types/game';
import {
  Heart,
  Shield,
  Scale,
  Activity,
  X,
  Users,
  Sparkles,
  ScrollText,
  Landmark,
  Swords,
} from 'lucide-react';

interface LifeModalProps {
  state: GameState;
  initialTab?: 'body' | 'family' | 'war' | 'society';
  onClose: () => void;
  onBodyAction: (action: 'wash' | 'sleep' | 'exercise' | 'study' | 'drink' | 'gamble' | 'therapy') => LifeActionResult;
  onStageAction: (actionId: string) => LifeActionResult;
  onPartnerAction: (action: 'talk' | 'argue' | 'forgive' | 'separate') => LifeActionResult;
  onAdoptChild: () => LifeActionResult;
  onCareFamily: (target: 'child' | 'parent', id: string, mode: 'care' | 'school') => LifeActionResult;
  onUpdateWill: (heirPct: number, spousePct: number, charityPct: number, message: string) => void;
  onWarDecision: (choice: 'volunteer' | 'medic' | 'smith' | 'refuse' | 'flee' | 'battle' | 'camp') => LifeActionResult;
  onCourtPlea: (plea: 'fine' | 'jail' | 'counsel') => LifeActionResult;
  onSocietyAction: (action: 'charity' | 'faith' | 'festival' | 'council_run') => LifeActionResult;
  onOpenTacticalWar?: () => void;
}

function Meter({ label, value, color }: { label: string; value: number; color: string }) {
  const pct = Math.max(0, Math.min(100, Math.round(value)));
  return (
    <div className="space-y-1">
      <div className="flex justify-between font-mono-num text-[11px] text-[#cfd6e3]">
        <span>{label}</span>
        <span>{pct}%</span>
      </div>
      <div className="h-2 w-full overflow-hidden rounded-sm bg-[#1f2c45]">
        <div className="h-full transition-all" style={{ width: `${pct}%`, backgroundColor: color }} />
      </div>
    </div>
  );
}

export function LifeModal({
  state,
  initialTab = 'body',
  onClose,
  onBodyAction,
  onStageAction,
  onPartnerAction,
  onAdoptChild,
  onCareFamily,
  onUpdateWill,
  onWarDecision,
  onCourtPlea,
  onSocietyAction,
  onOpenTacticalWar,
}: LifeModalProps) {
  const life = ensureHumanLifeState(state);
  const { player, war } = state;
  const [tab, setTab] = useState<'body' | 'family' | 'war' | 'society'>(initialTab);
  const [feedback, setFeedback] = useState<{ ok: boolean; text: string } | null>(null);
  const [willMsg, setWillMsg] = useState(life.will.message);

  const run = (res: LifeActionResult) => setFeedback({ ok: res.ok, text: res.message });

  const spouse = state.npcs.find((n) => n.alive && (n.relationTag === 'Spouse' || n.familyIds.partnerId === 'player'));
  const children = state.familyTree.filter((m) => (m.relation === 'Child' || m.relation === 'Heir') && m.alive);
  const parents = state.familyTree.filter((m) => m.relation === 'Parent' && m.alive);

  const stageButtons: Array<{ id: string; label: string; note: string }> =
    player.lifeStage === 'infant'
      ? [
          { id: 'songs', label: 'Listen to Lullabies', note: '+Empathetic, +CHA, +mood' },
          { id: 'toys', label: 'Explore Wooden Toys', note: '+Curious, +INT, +mood' },
        ]
      : player.lifeStage === 'child'
        ? [
            { id: 'school', label: 'Attend Village School', note: '+1 INT, -10 energy' },
            { id: 'play', label: 'Play with Friends', note: '+14 mood, -18 loneliness, -12 hygiene' },
            { id: 'chores', label: 'Help with Chores', note: '+5g, +4 morality, -10 energy' },
          ]
        : player.lifeStage === 'teen'
          ? [
              { id: 'apprentice', label: 'Apprentice Shift', note: '+18 career XP, +10g, -14 energy' },
              { id: 'identity', label: 'Reflect on Identity', note: '+10 confidence, -8 stress' },
              { id: 'rivalry', label: 'Face Village Rivalry', note: '+5 rep, +6 stress' },
            ]
          : player.lifeStage === 'elder'
            ? [
                { id: 'mentor', label: 'Mentor a Youth', note: '+10 rep, +12 mood, -16 loneliness' },
                { id: 'walk', label: 'Gentle Elder Stroll', note: '+6 mood, +4 HP' },
              ]
            : [{ id: 'plan', label: 'Household Planning', note: '+4 confidence, -6 stress' }];

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-[#060a14]/85 p-2 sm:p-6">
      <div className="flex max-h-[92vh] w-full max-w-5xl flex-col overflow-hidden rounded-lg border border-[#d9a441]/40 bg-[#131c30] shadow-2xl">
        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-2.5 border-b border-[#d9a441]/25 px-4 py-3 sm:px-5">
          <div className="flex items-center gap-2.5">
            <Heart className="h-5 w-5 text-[#d9a441]" />
            <div>
              <h2 className="font-display text-base sm:text-lg font-bold text-[#f7eedc]">
                Human Life · {getStageLabel(player.lifeStage)} (Age {player.age})
              </h2>
              <p className="font-mono-num text-[10px] sm:text-[11px] text-[#aeb7c9]">
                Traits: {life.personalityTraits.join(', ')} · Grief {life.griefDays}d · Trauma {life.warService.trauma}%
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <div className="flex items-center gap-0.5 rounded border border-[#d9a441]/25 bg-[#0e1627] p-0.5 text-[11px] sm:text-xs">
              {[
                { id: 'body', label: 'Body & Mind', icon: Activity },
                { id: 'family', label: 'Family', icon: Users },
                { id: 'war', label: war?.active ? 'War (!)' : 'War', icon: Swords },
                { id: 'society', label: life.courtSummons ? 'Society (!)' : 'Society', icon: Scale },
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
                    className={`inline-flex cursor-pointer items-center gap-1 rounded px-2 py-1 ${
                      tab === t.id ? 'bg-[#d9a441] font-semibold text-[#131926]' : 'text-[#dcd4c4]'
                    }`}
                  >
                    <Icon className="h-3 w-3" />
                    <span className="hidden sm:inline">{t.label}</span>
                    <span className="sm:hidden">{t.label.split(' ')[0]}</span>
                  </button>
                );
              })}
            </div>
            <button type="button" aria-label="Close life panel" onClick={onClose} className="cursor-pointer rounded p-1.5 text-[#aeb7c9] hover:bg-[#1e2c48]">
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Status Toast inside Modal */}
        {feedback && (
          <div className={`mx-4 mt-3 rounded border px-3 py-2 text-xs font-medium ${feedback.ok ? 'border-[#72c997]/40 bg-[#142921] text-[#c7f5db]' : 'border-[#c9534b]/50 bg-[#2d1215] text-[#ffd4d0]'}`}>
            {feedback.text}
          </div>
        )}

        <div className="aevum-scroll flex-1 overflow-y-auto p-4 sm:p-5 space-y-4">
          {/* BODY & MIND TAB */}
          {tab === 'body' && (
            <div className="grid grid-cols-1 gap-4 md:grid-cols-12">
              <div className="space-y-3 rounded-md border border-[#d9a441]/20 bg-[#0e1627] p-4 md:col-span-5">
                <div className="font-semibold text-xs text-[#f4cf76]">Body & Mind State</div>
                <Meter label="Hygiene" value={life.hygiene} color="#63b3ed" />
                <Meter label="Fitness" value={life.fitness} color="#72c997" />
                <Meter label="Sleep Debt (lower is better)" value={life.sleepDebt} color="#e07a5f" />
                <Meter label="Confidence" value={life.confidence} color="#f4cf76" />
                <Meter label="Loneliness (lower is better)" value={life.loneliness} color="#c394f5" />
                <Meter label="Stress (lower is better)" value={player.stress} color="#c9534b" />
                <div className="pt-2 border-t border-[#d9a441]/15 font-mono-num text-[10px] text-[#aeb7c9] space-y-0.5">
                  <div>Habits: Exercise {life.habits.exercise} · Study {life.habits.study} · Drink {life.habits.drinking} · Gamble {life.habits.gambling}</div>
                  <div>Alcohol Dependence: {life.habitRisk.alcoholDependence}% · Gambling Urge: {life.habitRisk.gamblingUrge}%</div>
                </div>
              </div>

              <div className="space-y-4 md:col-span-7">
                <div className="rounded-md border border-[#d9a441]/20 bg-[#0e1627] p-4">
                  <div className="mb-2.5 flex items-center gap-1.5 text-xs font-semibold text-[#f4cf76]">
                    <Sparkles className="h-3.5 w-3.5" /> Daily Habits & Self-Care (every choice has a cost)
                  </div>
                  <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 text-xs">
                    {[
                      { id: 'wash' as const, label: 'Wash & Clean Up', sub: '+45 hygiene, +4 mood, -3 energy' },
                      { id: 'sleep' as const, label: 'Deep Sleep', sub: '-45 sleep debt, +38 energy, -8 stress' },
                      { id: 'exercise' as const, label: 'Exercise & Train', sub: '+8 fitness, +4 conf · -energy/hunger/hygiene' },
                      { id: 'study' as const, label: 'Study Ledgers', sub: '+12 XP, +INT · -energy, +solitude' },
                      { id: 'drink' as const, label: 'Drink at Inn (8g)', sub: '-18 stress now · -health/fitness, dependence!' },
                      { id: 'gamble' as const, label: 'Gamble Dice (20g)', sub: '42% win +20g · risk loss, stress & urge!' },
                      { id: 'therapy' as const, label: 'Healer Counseling (18g)', sub: 'Eases grief, war trauma & urges' },
                    ].map((a) => (
                      <button
                        key={a.id}
                        type="button"
                        onClick={() => run(onBodyAction(a.id))}
                        className="cursor-pointer rounded border border-[#d9a441]/20 bg-[#152036] px-3 py-2 text-left hover:border-[#d9a441]"
                      >
                        <div className="font-semibold text-[#f7eedc]">{a.label}</div>
                        <div className="mt-0.5 text-[10px] text-[#9ea9bf]">{a.sub}</div>
                      </button>
                    ))}
                  </div>
                </div>

                <div className="rounded-md border border-[#d9a441]/20 bg-[#0e1627] p-4">
                  <div className="mb-2 text-xs font-semibold text-[#f4cf76]">
                    {getStageLabel(player.lifeStage)} Milestone Action (Once per day)
                  </div>
                  <div className="grid grid-cols-1 gap-2 sm:grid-cols-3 text-xs">
                    {stageButtons.map((b) => (
                      <button
                        key={b.id}
                        type="button"
                        onClick={() => run(onStageAction(b.id))}
                        className="cursor-pointer rounded border border-[#72c997]/30 bg-[#152822] px-3 py-2 text-left hover:border-[#72c997]"
                      >
                        <div className="font-semibold text-[#d6f5df]">{b.label}</div>
                        <div className="mt-0.5 text-[10px] text-[#98c9ad]">{b.note}</div>
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* FAMILY TAB */}
          {tab === 'family' && (
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              {/* Partner */}
              <div className="space-y-3 rounded-md border border-[#d9a441]/20 bg-[#0e1627] p-4 text-xs">
                <div className="font-semibold text-[#f4cf76]">Partner & Relationship</div>
                {spouse ? (
                  <>
                    <div className="rounded border border-[#e887a3]/40 bg-[#251a2b] p-3">
                      <div className="flex justify-between font-semibold text-[#f7eedc]">
                        <span>{spouse.name}</span>
                        <span>Harmony {life.partnerHarmony}%</span>
                      </div>
                      <div className="mt-1 text-[11px] text-[#d9b3c4]">Goal: {spouse.goal}</div>
                      <div className="mt-0.5 text-[10px] text-[#b4a7be]">Status: {life.partnerGoalStatus}</div>
                    </div>
                    <div className="grid grid-cols-2 gap-2">
                      <button type="button" onClick={() => run(onPartnerAction('talk'))} className="cursor-pointer rounded border border-[#72c997]/40 bg-[#162d22] py-1.5 text-[#c7f5db] hover:bg-[#1e3d2f]">Talk & Support</button>
                      <button type="button" onClick={() => run(onPartnerAction('forgive'))} className="cursor-pointer rounded border border-[#d9a441]/40 bg-[#2a2415] py-1.5 text-[#ffeeb8] hover:bg-[#3a311d]">Make Amends</button>
                      <button type="button" onClick={() => run(onPartnerAction('argue'))} className="cursor-pointer rounded border border-[#e07a5f]/40 bg-[#321e1a] py-1.5 text-[#ffd6c9]">Argue (-harmony)</button>
                      <button type="button" onClick={() => run(onPartnerAction('separate'))} className="cursor-pointer rounded border border-[#c9534b]/50 bg-[#2d1215] py-1.5 text-[#ffd4d0]">Separate</button>
                    </div>
                  </>
                ) : (
                  <p className="text-[#9ea9bf]">Not married yet. Adult romance (18+) starts via People → Talk → Court/Marry after buying a home.</p>
                )}

                <div className="pt-3 border-t border-[#d9a441]/15 space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="font-semibold text-[#f4cf76]">Ageing Parents</span>
                  </div>
                  {parents.length === 0 ? (
                    <p className="text-[#9ea9bf]">No living parents recorded.</p>
                  ) : (
                    parents.map((par) => {
                      const pc = life.parentCare[par.id];
                      return (
                        <div key={par.id} className="flex items-center justify-between gap-2 rounded border border-[#d9a441]/15 bg-[#152036] px-3 py-2">
                          <div>
                            <div className="font-semibold text-[#f7eedc]">{par.name}</div>
                            <div className="font-mono-num text-[10px] text-[#9ea9bf]">Age {par.age} · Health {Math.round(pc?.health ?? 70)}% · Cared {pc?.caredDays ?? 0}x</div>
                          </div>
                          <button type="button" onClick={() => run(onCareFamily('parent', par.id, 'care'))} className="cursor-pointer rounded bg-[#d9a441] px-2.5 py-1 text-[10px] font-semibold text-[#131926]">
                            Care (10g)
                          </button>
                        </div>
                      );
                    })
                  )}
                </div>
              </div>

              {/* Children & Will */}
              <div className="space-y-3 rounded-md border border-[#d9a441]/20 bg-[#0e1627] p-4 text-xs">
                <div className="flex items-center justify-between">
                  <span className="font-semibold text-[#f4cf76]">Children ({children.length})</span>
                  <button
                    type="button"
                    onClick={() => run(onAdoptChild())}
                    className="cursor-pointer rounded border border-[#72c997]/40 bg-[#162d22] px-2.5 py-1 text-[10px] font-semibold text-[#c7f5db] hover:bg-[#1f4030]"
                  >
                    Adopt Child ({ADOPTION_COST}g)
                  </button>
                </div>
                {children.length === 0 ? (
                  <p className="text-[#9ea9bf]">No children yet. Birth requires marriage + owning a home + 84-day gestation, or adopt above.</p>
                ) : (
                  children.map((ch) => {
                    const rec = life.childrenCare[ch.id];
                    return (
                      <div key={ch.id} className="rounded border border-[#72c997]/25 bg-[#15241f] p-3 space-y-1.5">
                        <div className="flex justify-between font-semibold text-[#f7eedc]">
                          <span>{ch.name} (Age {ch.age})</span>
                          <span className="text-[#8ee0ad]">{rec?.chosenPath ?? ch.career}</span>
                        </div>
                        <div className="font-mono-num text-[10px] text-[#b4d6c4]">
                          Care {Math.round(rec?.care ?? 70)}% · Schooling {Math.round(rec?.schooling ?? 0)}%
                        </div>
                        {rec?.memoryLog.slice(-1).map((m, i) => (
                          <div key={i} className="text-[10px] italic text-[#9ec4b0]">“{m}”</div>
                        ))}
                        <div className="flex gap-2 pt-1">
                          <button type="button" onClick={() => run(onCareFamily('child', ch.id, 'care'))} className="cursor-pointer rounded bg-[#234737] px-2.5 py-1 text-[10px] text-[#d6f5df]">Feed & Care (6g)</button>
                          <button type="button" onClick={() => run(onCareFamily('child', ch.id, 'school'))} className="cursor-pointer rounded bg-[#1d304f] px-2.5 py-1 text-[10px] text-[#d8e8ff]">School Fee (12g)</button>
                        </div>
                      </div>
                    );
                  })
                )}

                <div className="pt-3 border-t border-[#d9a441]/15 space-y-2">
                  <div className="flex items-center gap-1.5 font-semibold text-[#f4cf76]">
                    <ScrollText className="h-3.5 w-3.5" /> Will & Inheritance Split
                  </div>
                  <div className="grid grid-cols-3 gap-2 font-mono-num text-[10px] text-[#cfd6e3]">
                    <div>Heir: {life.will.heirPercent}%</div>
                    <div>Spouse: {life.will.spousePercent}%</div>
                    <div>Charity: {life.will.charityPercent}%</div>
                  </div>
                  <div className="flex gap-1.5">
                    {[
                      { label: '70/20/10 Balanced', h: 70, s: 20, c: 10 },
                      { label: '100/0/0 All Heir', h: 100, s: 0, c: 0 },
                      { label: '40/20/40 Charitable', h: 40, s: 20, c: 40 },
                    ].map((preset) => (
                      <button
                        key={preset.label}
                        type="button"
                        onClick={() => {
                          onUpdateWill(preset.h, preset.s, preset.c, willMsg);
                          setFeedback({ ok: true, text: `Will updated: ${preset.label}.` });
                        }}
                        className="cursor-pointer rounded border border-[#d9a441]/25 bg-[#152036] px-2 py-1 text-[10px] text-[#e6dac3] hover:border-[#d9a441]"
                      >
                        {preset.label}
                      </button>
                    ))}
                  </div>
                  <input
                    type="text"
                    maxLength={140}
                    value={willMsg}
                    onChange={(e) => setWillMsg(e.target.value.replace(/[\u0000-\u001F\u007F-\u009F]/g, '').slice(0, 140))}
                    onBlur={() => onUpdateWill(life.will.heirPercent, life.will.spousePercent, life.will.charityPercent, willMsg.trim().slice(0, 140))}
                    placeholder="Last message to your heir..."
                    className="w-full rounded border border-[#d9a441]/25 bg-[#152036] px-2.5 py-1.5 text-[11px] text-[#f7eedc]"
                  />
                </div>
              </div>
            </div>
          )}

          {/* WAR TAB */}
          {tab === 'war' && (
            <div className="space-y-4 text-xs">
              <div className={`rounded-md border p-4 ${war?.active ? 'border-[#c9534b]/60 bg-[#281316]' : 'border-[#d9a441]/20 bg-[#0e1627]'}`}>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <Shield className="h-4 w-4 text-[#f4cf76]" />
                    <span className="font-display text-base font-bold text-[#f7eedc]">
                      {war?.active ? war.name : 'Peace in Heartland'}
                    </span>
                  </div>
                  <span className="font-mono-num text-[11px] text-[#d9a441]">
                    Service: {life.warService.status} · {MILITARY_RANKS[life.warService.rank]}
                  </span>
                </div>
                {war?.active ? (
                  <>
                    <p className="mt-1.5 text-[#f0d3cf]">Cause: {war.cause}</p>
                    <p className="mt-1 font-mono-num text-[11px] text-[#f2b8b3]">
                      Day {war.daysActive} · Casualties {war.casualties} · Bread ×{war.priceMultiplierBread} · Iron ×{war.priceMultiplierIron} · War Tax +{war.taxSurcharge}g/wk
                    </p>
                  </>
                ) : (
                  <p className="mt-1 text-[#9ea9bf]">No active war today. Political conflicts erupt naturally over time (or via Debug → Trigger War).</p>
                )}
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {[
                  { id: 'volunteer' as const, label: 'Volunteer as Soldier', sub: 'High pay & rank, battle & trauma risk' },
                  { id: 'medic' as const, label: 'Serve as Field Medic', sub: 'Lower wounds, saves comrades, steady pay' },
                  { id: 'smith' as const, label: 'Serve as War Smith', sub: 'Forge arms behind lines, steady pay' },
                  { id: 'camp' as const, label: 'Camp Rest & Camaraderie', sub: '+22 energy, -10 loneliness, -6 stress' },
                  { id: 'battle' as const, label: 'Fight Campaign Battle', sub: 'XP & gold · wounds, trauma & comrade loss!' },
                  { id: 'refuse' as const, label: 'Refuse Conscription', sub: '-12 rep, triggers court summons!' },
                  { id: 'flee' as const, label: 'Flee / Desert', sub: 'Wanted +3, -22 rep, exile stigma' },
                ].map((act) => (
                  <button
                    key={act.id}
                    type="button"
                    onClick={() => run(onWarDecision(act.id))}
                    className="cursor-pointer rounded border border-[#d9a441]/25 bg-[#0e1627] p-3 text-left hover:border-[#d9a441]"
                  >
                    <div className="font-semibold text-[#f7eedc]">{act.label}</div>
                    <div className="mt-0.5 text-[10px] text-[#9ea9bf]">{act.sub}</div>
                  </button>
                ))}
                {onOpenTacticalWar && (
                  <button
                    type="button"
                    onClick={onOpenTacticalWar}
                    className="cursor-pointer rounded border border-[#f09b95]/60 bg-[#3a191e] p-3 text-left hover:border-[#f4cf76]"
                  >
                    <div className="font-semibold text-[#ffd4d0]">Command Tactical Battle</div>
                    <div className="mt-0.5 text-[10px] text-[#f2b8b3]">Playable 6×4 squad grid · flanking, cover & medics</div>
                  </button>
                )}
              </div>

              <div className="rounded-md border border-[#d9a441]/15 bg-[#0e1627] p-3 space-y-1">
                <div className="font-semibold text-[#f4cf76]">Service Record & Trauma</div>
                <div className="font-mono-num text-[11px] text-[#cfd6e3]">
                  Days Served {life.warService.daysServed} · Battles {life.warService.battlesFought} · Wounds {life.warService.wounds} · Trauma {life.warService.trauma}% · Lost Comrades: {life.warService.lostComrades.length}
                </div>
                {life.warService.log.slice(0, 4).map((l, i) => (
                  <div key={i} className="text-[11px] text-[#aeb7c9]">• {l}</div>
                ))}
              </div>
            </div>
          )}

          {/* SOCIETY TAB */}
          {tab === 'society' && (
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2 text-xs">
              <div className="space-y-3 rounded-md border border-[#d9a441]/20 bg-[#0e1627] p-4">
                <div className="flex items-center gap-2 font-semibold text-[#f4cf76]">
                  <Scale className="h-4 w-4" /> Law, Justice & Courts
                </div>
                {life.courtSummons ? (
                  <div className="rounded border border-[#c9534b]/60 bg-[#2d1215] p-3 space-y-2">
                    <div className="font-semibold text-[#ffd4d0]">Active Summons: {life.courtSummons.charge}</div>
                    <div className="font-mono-num text-[11px] text-[#f2b8b3]">
                      Fine: {life.courtSummons.fine}g · Jail: {life.courtSummons.jailDays} days
                    </div>
                    <div className="flex flex-wrap gap-2">
                      <button type="button" onClick={() => run(onCourtPlea('fine'))} className="cursor-pointer rounded bg-[#d9a441] px-2.5 py-1 text-[11px] font-semibold text-[#131926]">Pay Fine ({life.courtSummons.fine}g)</button>
                      <button type="button" onClick={() => run(onCourtPlea('counsel'))} className="cursor-pointer rounded bg-[#1d304f] px-2.5 py-1 text-[11px] text-[#d8e8ff]">Hire Counsel ({Math.round(life.courtSummons.fine * 0.5)}g)</button>
                      <button type="button" onClick={() => run(onCourtPlea('jail'))} className="cursor-pointer rounded bg-[#3a1f24] px-2.5 py-1 text-[11px] text-[#ffd4d0]">Serve Jail</button>
                    </div>
                  </div>
                ) : (
                  <p className="text-[#8ee0ad]">No active court summons. Good standing with Millbrook law.</p>
                )}

                <div className="pt-2 border-t border-[#d9a441]/15">
                  <div className="font-semibold text-[#cfd6e3] mb-1">Legal Record ({life.lawRecord.length})</div>
                  {life.lawRecord.length === 0 ? (
                    <p className="text-[#8fa0b8]">Clean record.</p>
                  ) : (
                    life.lawRecord.slice(-4).map((r, i) => <div key={i} className="text-[11px] text-[#f09b95]">• {r}</div>)
                  )}
                </div>
              </div>

              <div className="space-y-3 rounded-md border border-[#d9a441]/20 bg-[#0e1627] p-4">
                <div className="flex items-center gap-2 font-semibold text-[#f4cf76]">
                  <Landmark className="h-4 w-4" /> Council, Faith, Charity & Festivals
                </div>
                <div className="flex flex-wrap gap-x-3 gap-y-1 font-mono-num text-[11px] text-[#cfd6e3]">
                  <span>Council: {life.councilMember ? 'Seated Member' : `Citizen (${life.councilVotes} votes)`}</span>
                  <span>Faith {life.faith}%</span>
                  <span>Charity {life.charityTotal}g</span>
                  <span>Festivals {life.festivalsAttended}</span>
                </div>
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                  <button type="button" onClick={() => run(onSocietyAction('charity'))} className="cursor-pointer rounded border border-[#72c997]/35 bg-[#152822] p-2.5 text-left hover:border-[#72c997]">
                    <div className="font-semibold text-[#d6f5df]">Donate Charity (20g)</div>
                    <div className="text-[10px] text-[#98c9ad]">+10 morality, +8 rep, -4% crime</div>
                  </button>
                  <button type="button" onClick={() => run(onSocietyAction('faith'))} className="cursor-pointer rounded border border-[#c394f5]/35 bg-[#201933] p-2.5 text-left hover:border-[#c394f5]">
                    <div className="font-semibold text-[#e6d6ff]">Shrine Prayer</div>
                    <div className="text-[10px] text-[#bfa7e8]">+14 faith, -10 stress, -grief</div>
                  </button>
                  <button type="button" onClick={() => run(onSocietyAction('festival'))} className="cursor-pointer rounded border border-[#d9a441]/35 bg-[#282113] p-2.5 text-left hover:border-[#d9a441]">
                    <div className="font-semibold text-[#ffeeb8]">Join Festival (8g)</div>
                    <div className="text-[10px] text-[#d8be82]">+16 mood, -20 loneliness</div>
                  </button>
                  <button type="button" onClick={() => run(onSocietyAction('council_run'))} className="cursor-pointer rounded border border-[#63b3ed]/35 bg-[#132238] p-2.5 text-left hover:border-[#63b3ed]">
                    <div className="font-semibold text-[#cde7ff]">Run for Council ({COUNCIL_CAMPAIGN_COST}g)</div>
                    <div className="text-[10px] text-[#96bce0]">Needs 36 votes (rep + charity + CHA)</div>
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
