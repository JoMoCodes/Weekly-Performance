// What a checklist button does: open the right page (and tab), then press that page's own button.
// Pressing the page's button, rather than doing the import here, means the page asks its usual
// questions (for example before it updates the driver list) and says what happened in its usual place.

import { handTabToPerformance } from '../pages/dashboard/handoff';
import type { PageId } from '../pages/types';
import type { WeeklyStepAction } from './weeklySteps';

interface Target {
  page: PageId;
  /** The Scorecards tab to open (handed over the same way the Dashboard does it). */
  scorecardsTab?: 'imports' | 'performance';
  /** The page's own button to press once it is on screen. */
  press?: string;
  /** A part of the page to scroll to once it is on screen. */
  scrollTo?: string;
}

const SCORECARDS = '[data-page="scorecards"]';

export const STEP_TARGETS: Record<WeeklyStepAction, Target> = {
  'import-associates': { page: 'associates', press: '[data-testid="import-associates"]' },
  'perf-open-imports': { page: 'scorecards', scorecardsTab: 'imports' },
  'perf-sync-now': {
    page: 'scorecards',
    scorecardsTab: 'imports',
    press: `${SCORECARDS} [data-testid="perf-sync-now"]`,
  },
  'perf-choose-scorecards': {
    page: 'scorecards',
    scorecardsTab: 'imports',
    press: `${SCORECARDS} [data-testid="perf-choose-scorecards"]`,
  },
  'open-dashboard': { page: 'dashboard' },
  'perf-set-up-email': { page: 'settings', scrollTo: '[data-setting="email"]' },
  'perf-open-performance': { page: 'scorecards', scorecardsTab: 'performance' },
};

/** Waits for a button to be on screen and ready (up to `ms`), then presses it. */
export function pressWhenReady(selector: string, ms = 4000): Promise<boolean> {
  const until = Date.now() + ms;
  return new Promise((resolve) => {
    const look = () => {
      const button = document.querySelector<HTMLButtonElement>(selector);
      if (button && !button.disabled) {
        button.click();
        resolve(true);
        return;
      }
      if (Date.now() > until) {
        resolve(false);
        return;
      }
      setTimeout(look, 50);
    };
    look();
  });
}

/** Waits for a part of the page to be on screen (up to `ms`), then scrolls it into view. */
function scrollWhenReady(selector: string, ms = 4000): Promise<boolean> {
  const until = Date.now() + ms;
  return new Promise((resolve) => {
    const look = () => {
      const part = document.querySelector<HTMLElement>(selector);
      if (part) {
        part.scrollIntoView({ block: 'start' });
        resolve(true);
        return;
      }
      if (Date.now() > until) {
        resolve(false);
        return;
      }
      setTimeout(look, 50);
    };
    look();
  });
}

/** Opens the page for this step and presses its button. */
export async function runStepAction(action: WeeklyStepAction, goTo: (page: PageId) => void) {
  const target = STEP_TARGETS[action];
  if (target.scorecardsTab) handTabToPerformance(target.scorecardsTab);
  goTo(target.page);
  if (target.press) await pressWhenReady(target.press);
  if (target.scrollTo) await scrollWhenReady(target.scrollTo);
}
