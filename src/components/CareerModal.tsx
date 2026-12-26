import { useState } from 'react';
import careersJson from '../data/careers.json';
import illnessesJson from '../data/illnesses.json';
import { evaluateDiagnosis } from '../game/rules';
import type { CareerData, CareerId, ClinicPatient, GameState } from '../types/game';
import { Briefcase, Stethoscope, X, Award, Building2, CheckCircle2, Play } from 'lucide-react';
import { CareerMinigameHost } from './CareerMinigames';

interface CareerModalProps {
  state: GameState;
  onClose: () => void;
  onSwitchCareer: (id: CareerId) => void;
  onTrain: () => void;
  onOpenBusiness: () => void;
  onWorkShift: (quality: number) => void;
  onExaminePatient: (patientId: string) => void;
  onDiagnosePatient: (patientId: string, illnessId: string) => { correct: boolean; message: string };
  onRetire?: () => void;
  onHireStaff?: () => void;
  onFireStaff?: (staffId: string) => void;
}

export function CareerModal({
  state,
  onClose,
  onSwitchCareer,
  onTrain,
  onOpenBusiness,
  onWorkShift,
  onExaminePatient,
  onDiagnosePatient,
  onRetire,
  onHireStaff,
  onFireStaff,
}: CareerModalProps) {
  const careers = careersJson as CareerData[];
  const active = careers.find((c) => c.id === state.player.career.id) ?? careers[0];
  const [tab, setTab] = useState<'work' | 'clinic' | 'all'>(
    active.id === 'healer' || active.id === 'surgeon' ? 'clinic' : 'work',
  );
  const [needle, setNeedle] = useState(50);
  const [working, setWorking] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [selectedPatientId, setSelectedPatientId] = useState<string | null>(state.clinicPatients[0]?.id ?? null);

  const startWorkMini = () => {
    setWorking(true);
    setFeedback(null);
    const val = 20 + Math.floor(Math.random() * 65);
    setNeedle(val);
  };

  const finishWork = (effort: 'careful' | 'balanced' | 'bold') => {
    const target = effort === 'careful' ? 45 : effort === 'balanced' ? 60 : 75;
    const diff = Math.abs(needle - target);
    const quality = diff < 18 ? 1.45 : diff < 35 ? 1.05 : 0.75;
    onWorkShift(quality);
    setWorking(false);
    setFeedback(quality > 1.2 ? 'Excellent shift! Earned bonus pay and reputation.' : quality >= 1 ? 'Solid shift completed.' : 'Tough shift — modest pay earned.');
  };

  const patient: ClinicPatient | undefined = state.clinicPatients.find((p) => p.id === selectedPatientId) ?? state.clinicPatients[0];
  const rankLabel = active.ranks[Math.min(active.ranks.length - 1, state.player.career.rank)];

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-[#060a14]/85 p-3 md:p-6">
      <div className="flex max-h-[90vh] w-full max-w-5xl flex-col overflow-hidden rounded-lg border border-[#d9a441]/40 bg-[#131c30] shadow-2xl">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#d9a441]/25 px-5 py-3">
          <div className="flex items-center gap-2.5">
            <Briefcase className="h-5 w-5 text-[#d9a441]" />
            <div>
              <h2 className="font-display text-lg font-bold text-[#f7eedc]">{active.name} · {rankLabel}</h2>
              <p className="font-mono-num text-[11px] text-[#aeb7c9]">
                Base Pay {active.basePay}g · Shifts {state.player.career.shiftsWorked} · {state.player.career.ownsBusiness ? `Owns ${active.businessName}` : 'No Business Yet'}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <div className="flex items-center gap-1 rounded border border-[#d9a441]/25 bg-[#0e1627] p-0.5 text-xs">
              <button type="button" onClick={() => setTab('work')} className={`cursor-pointer rounded px-2.5 py-1 ${tab === 'work' ? 'bg-[#d9a441] font-semibold text-[#131926]' : 'text-[#dcd4c4]'}`}>
                Work
              </button>
              <button type="button" onClick={() => setTab('clinic')} className={`inline-flex cursor-pointer items-center gap-1 rounded px-2.5 py-1 ${tab === 'clinic' ? 'bg-[#d9a441] font-semibold text-[#131926]' : 'text-[#dcd4c4]'}`}>
                <Stethoscope className="h-3 w-3" /> Clinic
              </button>
              <button type="button" onClick={() => setTab('all')} className={`cursor-pointer rounded px-2.5 py-1 ${tab === 'all' ? 'bg-[#d9a441] font-semibold text-[#131926]' : 'text-[#dcd4c4]'}`}>
                All 25 Careers
              </button>
            </div>
            <button type="button" aria-label="Close career" onClick={onClose} className="cursor-pointer rounded p-1.5 text-[#aeb7c9] hover:bg-[#1e2c48]">
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        <div className="aevum-scroll flex-1 overflow-y-auto p-5">
          {tab === 'work' && (
            <div className="grid grid-cols-1 gap-5 md:grid-cols-12">
              <div className="space-y-4 md:col-span-7">
                <div className="rounded-md border border-[#d9a441]/25 bg-[#0e1627] p-4">
                  <h3 className="font-display text-base font-semibold text-[#f4cf76]">
                    {active.id === 'blacksmith' || active.id === 'miner'
                      ? 'Anvil Strike Timing'
                      : active.id === 'fisher' || active.id === 'sailor'
                        ? 'Line Tension Control'
                        : active.id === 'judge' || active.id === 'ruler' || active.id === 'scholar'
                          ? 'Courtroom Contradiction Review'
                          : active.minigameTitle}
                  </h3>
                  <p className="mt-1 text-xs text-[#c7d0e0]">
                    {active.id === 'blacksmith' || active.id === 'miner'
                      ? 'Judge the ember heat gauge before striking the blade.'
                      : active.id === 'fisher' || active.id === 'sailor'
                        ? 'Balance line tension against the current to avoid snapping.'
                        : active.id === 'judge' || active.id === 'ruler' || active.id === 'scholar'
                          ? 'Match witness testimony pressure to expose contradictions.'
                          : active.minigamePrompt}
                  </p>

                  {!working ? (
                    <button
                      type="button"
                      onClick={startWorkMini}
                      className="mt-4 inline-flex cursor-pointer items-center gap-2 rounded-md bg-[#d9a441] px-5 py-2.5 text-xs font-semibold text-[#131926] hover:bg-[#e8b959]"
                    >
                      <Play className="h-3.5 w-3.5 fill-current" />
                      Start Shift
                    </button>
                  ) : ['blacksmith', 'miner', 'fisher', 'sailor', 'judge', 'ruler', 'scholar'].includes(active.id) ? (
                    <div className="mt-4">
                      <CareerMinigameHost
                        careerId={active.id}
                        onComplete={(quality, summary) => {
                          onWorkShift(quality);
                          setWorking(false);
                          setFeedback(summary);
                        }}
                      />
                    </div>
                  ) : (
                    <div className="mt-4 space-y-3">
                      <div className="flex justify-between font-mono-num text-[11px] text-[#aeb7c9]">
                        <span>Reading: {needle}</span>
                        <span>Choose your approach</span>
                      </div>
                      <div className="h-3 w-full overflow-hidden rounded bg-[#1f2c45]">
                        <div className="h-full bg-[#d9a441]" style={{ width: `${needle}%` }} />
                      </div>
                      <div className="grid grid-cols-3 gap-2">
                        <button type="button" onClick={() => finishWork('careful')} className="cursor-pointer rounded border border-[#72c997]/40 bg-[#182e24] py-2 text-xs text-[#d6f5df] hover:bg-[#224032]">
                          Careful (45)
                        </button>
                        <button type="button" onClick={() => finishWork('balanced')} className="cursor-pointer rounded border border-[#d9a441]/50 bg-[#2e2618] py-2 text-xs text-[#ffeeb8] hover:bg-[#3f3420]">
                          Balanced (60)
                        </button>
                        <button type="button" onClick={() => finishWork('bold')} className="cursor-pointer rounded border border-[#e07a5f]/50 bg-[#361f1a] py-2 text-xs text-[#ffd6c9] hover:bg-[#4a2b24]">
                          Bold (75)
                        </button>
                      </div>
                    </div>
                  )}

                  {feedback && <p className="mt-3 text-xs font-medium text-[#8ee0ad]">{feedback}</p>}
                </div>

                <div className="rounded-md border border-[#d9a441]/15 bg-[#0e1627] p-4 text-xs text-[#c7d0e0]">
                  <div className="font-semibold text-[#f7eedc]">Career Quest Lead</div>
                  <p className="mt-1">{active.sampleQuest}</p>
                </div>
              </div>

              <div className="space-y-3 md:col-span-5">
                <div className="rounded-md border border-[#d9a441]/20 bg-[#0e1627] p-4 space-y-2.5 text-xs">
                  <div className="font-semibold text-[#f7eedc]">Advancement & Business</div>
                  <div className="flex justify-between text-[#aeb7c9]">
                    <span>Rank Path</span>
                    <span className="text-right text-[#f2e8d4]">{state.player.career.rank + 1} / {active.ranks.length}</span>
                  </div>
                  <div className="flex justify-between text-[#aeb7c9]">
                    <span>Work Risk</span>
                    <span className="font-mono-num text-[#f2e8d4]">{Math.round(active.risk * 100)}%</span>
                  </div>
                  <button
                    type="button"
                    disabled={state.player.gold < active.trainingCost}
                    onClick={onTrain}
                    className={`inline-flex w-full cursor-pointer items-center justify-center gap-1.5 rounded px-3 py-2 font-semibold ${
                      state.player.gold >= active.trainingCost
                        ? 'bg-[#1d304f] text-[#f4cf76] hover:bg-[#274069]'
                        : 'cursor-not-allowed bg-[#1b2233] text-[#6d778c]'
                    }`}
                  >
                    <Award className="h-3.5 w-3.5" /> Train & Promote ({active.trainingCost}g)
                  </button>
                  <button
                    type="button"
                    disabled={state.player.career.ownsBusiness || state.player.gold < active.businessCost}
                    onClick={onOpenBusiness}
                    className={`inline-flex w-full cursor-pointer items-center justify-center gap-1.5 rounded px-3 py-2 font-semibold ${
                      state.player.career.ownsBusiness
                        ? 'border border-[#72c997]/40 bg-[#182e24] text-[#8ee0ad]'
                        : state.player.gold >= active.businessCost
                          ? 'bg-[#d9a441] text-[#131926] hover:bg-[#e8b959]'
                          : 'cursor-not-allowed bg-[#1b2233] text-[#6d778c]'
                    }`}
                  >
                    <Building2 className="h-3.5 w-3.5" />
                    {state.player.career.ownsBusiness ? `${active.businessName} Open` : `Open ${active.businessName} (${active.businessCost}g)`}
                  </button>
                  {state.player.life && (
                    <div className="pt-2 border-t border-[#d9a441]/15 space-y-2">
                      <div className="flex justify-between text-[#aeb7c9]">
                        <span>Job Satisfaction</span>
                        <span className="font-mono-num text-[#8ee0ad]">{Math.round(state.player.life.jobSatisfaction)}%</span>
                      </div>
                      {onRetire && (
                        <button
                          type="button"
                          disabled={state.player.life.retired || (state.player.lifeStage !== 'elder' && state.player.age < 55)}
                          onClick={onRetire}
                          className="w-full cursor-pointer rounded border border-[#d9a441]/30 bg-[#1c2840] py-1.5 text-[11px] font-medium text-[#f4cf76] disabled:cursor-not-allowed disabled:opacity-45"
                        >
                          {state.player.life.retired ? `Retired (Pension ${state.player.life.pension}g/d)` : 'Retire & Claim Pension (55+)'}
                        </button>
                      )}
                      {state.player.career.ownsBusiness && onHireStaff && (
                        <div className="space-y-1.5 pt-1">
                          <div className="flex items-center justify-between text-[11px] text-[#cfd6e3]">
                            <span>Hired Staff ({state.player.life.hiredStaff.length}/4)</span>
                            <button type="button" onClick={onHireStaff} className="cursor-pointer rounded bg-[#234737] px-2 py-0.5 text-[10px] font-semibold text-[#d6f5df]">
                              + Hire (40g)
                            </button>
                          </div>
                          {state.player.life.hiredStaff.map((st) => (
                            <div key={st.id} className="flex items-center justify-between rounded bg-[#141f36] px-2 py-1 text-[10px] text-[#c7d0e0]">
                              <span>{st.name} · {st.role} ({st.wage}g/d)</span>
                              {onFireStaff && (
                                <button type="button" onClick={() => onFireStaff(st.id)} className="cursor-pointer text-[#f09b95] hover:underline">
                                  Dismiss
                                </button>
                              )}
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}

          {tab === 'clinic' && (
            <div className="grid grid-cols-1 gap-5 md:grid-cols-12">
              <div className="space-y-2 md:col-span-4">
                <div className="text-xs font-semibold text-[#f4cf76]">Waiting Patients ({state.clinicPatients.filter((p) => !p.treated).length})</div>
                {state.clinicPatients.map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => {
                      setSelectedPatientId(p.id);
                      setFeedback(null);
                    }}
                    className={`w-full cursor-pointer rounded-md border px-3 py-2.5 text-left text-xs ${
                      patient?.id === p.id
                        ? 'border-[#d9a441] bg-[#1e2c48] text-[#fff6e0]'
                        : 'border-[#d9a441]/15 bg-[#0e1627] text-[#c7d0e0] hover:border-[#d9a441]/40'
                    }`}
                  >
                    <div className="flex items-center justify-between font-medium">
                      <span>{p.name}</span>
                      {p.treated && <CheckCircle2 className="h-3.5 w-3.5 text-[#72c997]" />}
                    </div>
                    <div className="mt-0.5 text-[11px] text-[#9ea9bf]">
                      {p.race} · Age {p.age} · Fee {p.fee}g
                    </div>
                  </button>
                ))}
              </div>

              <div className="md:col-span-8">
                {patient ? (
                  <div className="rounded-md border border-[#d9a441]/25 bg-[#0e1627] p-5">
                    <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#d9a441]/15 pb-3">
                      <div>
                        <h3 className="font-display text-lg font-bold text-[#f7eedc]">{patient.name}</h3>
                        <p className="text-xs text-[#aeb7c9]">Examine symptoms carefully before choosing a diagnosis.</p>
                      </div>
                      {!patient.treated && (
                        <button
                          type="button"
                          onClick={() => onExaminePatient(patient.id)}
                          className="cursor-pointer rounded border border-[#d9a441]/50 bg-[#1e2c48] px-3 py-1.5 text-xs font-semibold text-[#f4cf76] hover:bg-[#2a3c5f]"
                        >
                          Examine Further
                        </button>
                      )}
                    </div>

                    <div className="mt-4">
                      <div className="text-xs font-semibold text-[#c7d0e0]">Observed Symptoms</div>
                      <ul className="mt-1.5 space-y-1 text-xs text-[#ffeeb8]">
                        {patient.revealedSymptoms.map((sym) => (
                          <li key={sym}>• {sym}</li>
                        ))}
                      </ul>
                    </div>

                    {feedback && <p className="mt-3 text-xs font-medium text-[#8ee0ad]">{feedback}</p>}

                    {patient.treated ? (
                      <div className="mt-4 rounded border border-[#72c997]/40 bg-[#162d22] p-3 text-xs text-[#b5f2cb]">
                        Patient treated and stabilized. Earned {patient.fee}g clinic fee!
                      </div>
                    ) : (
                      <div className="mt-4">
                        <div className="mb-2 text-xs font-semibold text-[#c7d0e0]">Select Diagnosis & Treatment</div>
                        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                          {illnessesJson.map((ill) => (
                            <button
                              key={ill.id}
                              type="button"
                              onClick={() => {
                                const check = evaluateDiagnosis(ill.id, patient.illnessId);
                                const res = onDiagnosePatient(patient.id, ill.id);
                                setFeedback(res.message || check.message);
                              }}
                              className="cursor-pointer rounded border border-[#d9a441]/20 bg-[#152036] px-3 py-2 text-left text-xs text-[#e6dac3] hover:border-[#d9a441]"
                            >
                              <div className="font-semibold text-[#f7eedc]">{ill.name}</div>
                              <div className="mt-0.5 text-[10px] text-[#9ea9bf]">{ill.treatment}</div>
                              <div className="mt-0.5 text-[10px] text-[#7f8ca3]">Signs: {ill.symptoms.slice(0, 2).join(', ')}</div>
                            </button>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                ) : (
                  <p className="text-xs text-[#9ea9bf]">No patients waiting today.</p>
                )}
              </div>
            </div>
          )}

          {tab === 'all' && (
            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
              {careers.map((c) => {
                const isCurrent = c.id === active.id;
                return (
                  <div
                    key={c.id}
                    className={`flex flex-col justify-between rounded-md border p-3.5 text-xs ${
                      isCurrent ? 'border-[#d9a441] bg-[#1c2944]' : 'border-[#d9a441]/15 bg-[#0e1627]'
                    }`}
                  >
                    <div>
                      <div className="flex items-baseline justify-between gap-2">
                        <span className="font-semibold text-[#f7eedc]">{c.name}</span>
                        <span className="font-mono-num text-[10px] text-[#d9a441]">{c.basePay}g</span>
                      </div>
                      <div className="mt-0.5 text-[10px] text-[#8fa0b8]">{c.category} · {c.primaryStat.toUpperCase()}</div>
                      <p className="mt-1.5 text-[11px] leading-relaxed text-[#bfc9da]">{c.description}</p>
                    </div>
                    <button
                      type="button"
                      disabled={isCurrent}
                      onClick={() => {
                        onSwitchCareer(c.id);
                        setTab('work');
                      }}
                      className={`mt-3 w-full cursor-pointer rounded py-1.5 text-[11px] font-semibold ${
                        isCurrent
                          ? 'bg-[#2a3854] text-[#8ee0ad]'
                          : 'bg-[#d9a441] text-[#131926] hover:bg-[#e8b959]'
                      }`}
                    >
                      {isCurrent ? 'Current Career' : 'Switch Career'}
                    </button>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
