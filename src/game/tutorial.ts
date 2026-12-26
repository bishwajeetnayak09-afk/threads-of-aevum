import type { GameState, TutorialState, TutorialStepId } from '../types/game';
import { clamp } from './rng';

export interface TutorialStepInfo {
  id: TutorialStepId;
  title: string;
  controlHint: string;
  childPrompt: string;
}

export const TUTORIAL_STEPS: TutorialStepInfo[] = [
  {
    id: 'move',
    title: 'Walk Millbrook Square',
    controlHint: 'WASD / Arrows / Touch Pad',
    childPrompt: 'Take your first steps around the village square.',
  },
  {
    id: 'talk',
    title: 'Speak with a Neighbor',
    controlHint: 'E near villager or Click them',
    childPrompt: 'Walk near any resident and press E or click to greet them.',
  },
  {
    id: 'bag',
    title: 'Check Your Satchel',
    controlHint: 'Press I or tap Bag',
    childPrompt: 'Open your Bag to see your food, gear, and local market.',
  },
  {
    id: 'explore',
    title: 'Step Inside or View Map',
    controlHint: 'E at any Door or Press M',
    childPrompt: 'Enter a village building through its doorway or check the continent Map.',
  },
  {
    id: 'kindness',
    title: 'Offer Help in People',
    controlHint: 'Press R -> Listen or Help',
    childPrompt: 'Open People (R) and listen to or help a villager to begin your bond.',
  },
];

export function ensureTutorialState(state: GameState): TutorialState {
  if (!state.tutorial) {
    state.tutorial = {
      active: state.day <= 2 && state.story.act === 1,
      dismissed: false,
      completedSteps: [],
      rewardClaimed: false,
      startTx: state.player.tx,
      startTy: state.player.ty,
    };
  }
  return state.tutorial;
}

export function completeTutorialStep(state: GameState, step: TutorialStepId): { newlyCompleted: boolean; allDoneNow: boolean } {
  const tut = ensureTutorialState(state);
  if (tut.dismissed || tut.rewardClaimed) return { newlyCompleted: false, allDoneNow: false };
  if (tut.completedSteps.includes(step)) return { newlyCompleted: false, allDoneNow: false };

  tut.completedSteps.push(step);
  const allDoneNow = TUTORIAL_STEPS.every((s) => tut.completedSteps.includes(s.id));
  if (allDoneNow && !tut.rewardClaimed) {
    tut.rewardClaimed = true;
    tut.active = false;
    state.player.gold += 15;
    state.player.happiness = clamp(state.player.happiness + 10, 0, 100);
    state.player.reputation = clamp(state.player.reputation + 5, -100, 100);
    state.log.unshift({
      day: state.day,
      year: state.year,
      text: 'Learned the ropes of Millbrook! (+15g pocket coin, +10 Mood, +5 Reputation)',
      kind: 'good',
    });
  }
  return { newlyCompleted: true, allDoneNow };
}

export function dismissTutorial(state: GameState): void {
  const tut = ensureTutorialState(state);
  tut.active = false;
  tut.dismissed = true;
}

export function getNextTutorialStep(state: GameState): TutorialStepInfo | null {
  const tut = state.tutorial;
  if (!tut || !tut.active || tut.dismissed || tut.rewardClaimed) return null;
  return TUTORIAL_STEPS.find((s) => !tut.completedSteps.includes(s.id)) ?? null;
}
