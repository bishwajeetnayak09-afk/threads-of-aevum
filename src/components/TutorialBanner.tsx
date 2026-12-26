import { getNextTutorialStep, TUTORIAL_STEPS } from '../game/tutorial';
import type { GameState } from '../types/game';
import { BookOpen, CheckCircle2, X } from 'lucide-react';

interface TutorialBannerProps {
  state: GameState;
  onDismiss: () => void;
}

export function TutorialBanner({ state, onDismiss }: TutorialBannerProps) {
  const tut = state.tutorial;
  if (!tut || !tut.active || tut.dismissed || tut.rewardClaimed) return null;
  const current = getNextTutorialStep(state);
  if (!current) return null;

  const isYoung = state.player.age < 18;
  const doneCount = tut.completedSteps.length;

  return (
    <div className="pointer-events-auto mx-auto mt-1.5 w-full max-w-md rounded-md border border-[#f4cf76]/45 bg-[#0d1526]/92 px-3 py-2 text-xs shadow-lg">
      <div className="flex items-start justify-between gap-2">
        <div className="flex items-center gap-1.5 font-semibold text-[#f4cf76]">
          <BookOpen className="h-3.5 w-3.5 shrink-0" />
          <span>
            {isYoung ? 'Childhood Guide' : 'First Steps in Millbrook'} ({doneCount}/{TUTORIAL_STEPS.length})
          </span>
        </div>
        <button
          type="button"
          aria-label="Skip tutorial"
          onClick={onDismiss}
          className="inline-flex cursor-pointer items-center gap-0.5 rounded px-1.5 py-0.5 text-[10px] text-[#aeb7c9] hover:bg-[#1e2c48] hover:text-[#f7eedc]"
        >
          <span>Skip</span>
          <X className="h-3 w-3" />
        </button>
      </div>

      <div className="mt-1 flex flex-wrap items-center justify-between gap-1.5">
        <span className="font-medium text-[#f7eedc]">{current.title}</span>
        <span className="rounded bg-[#1a2640] px-1.5 py-0.5 font-mono-num text-[10px] text-[#8ee0ad]">
          {current.controlHint}
        </span>
      </div>
      <p className="mt-0.5 text-[11px] text-[#cbd4e6]">{current.childPrompt}</p>

      <div className="mt-1.5 flex items-center gap-1">
        {TUTORIAL_STEPS.map((s) => {
          const done = tut.completedSteps.includes(s.id);
          return (
            <div key={s.id} className="flex flex-1 items-center gap-0.5" title={s.title}>
              <div className={`h-1.5 w-full rounded-sm ${done ? 'bg-[#72c997]' : s.id === current.id ? 'bg-[#f4cf76]' : 'bg-[#232f48]'}`} />
              {done && <CheckCircle2 className="hidden h-2.5 w-2.5 shrink-0 text-[#72c997] sm:inline" />}
            </div>
          );
        })}
      </div>
    </div>
  );
}
