// Two small things the weekly checklist remembers: whether it was put away, and whether the
// Dashboard has been opened. For the real data they are kept in the settings file
// (`weeklyChecklistHidden`, `dashboardSeenOnce`), so they stay after the app closes. In demo mode
// nothing is kept: they last until demo mode is switched off, or the app closes.

import { useCallback, useEffect, useState } from 'react';
import type { AppSettings, SettingsPatch } from '../../shared/settings';
import type { PageId } from '../pages/types';

export interface WeeklyMemory {
  hidden: boolean;
  dashboardSeen: boolean;
  setHidden(hidden: boolean): void;
}

/** The two flags for the data on screen. Opening the Dashboard notes it as seen. */
export function useWeeklyMemory({
  settings,
  changeSettings,
  page,
}: {
  settings: AppSettings | null;
  changeSettings(patch: SettingsPatch): Promise<void>;
  page: PageId;
}): WeeklyMemory {
  const demo = settings?.demoMode ?? false;
  // Demo mode's own pair, for this run only. A fresh demo run starts them again.
  const [demoRun, setDemoRun] = useState({ demo, hidden: false, seen: false });
  if (demoRun.demo !== demo) setDemoRun({ demo, hidden: false, seen: false });
  // The checklist's "Look at the Dashboard" step, in demo mode.
  if (demo && page === 'dashboard' && settings && !demoRun.seen) {
    setDemoRun({ ...demoRun, seen: true });
  }

  // The checklist's "Look at the Dashboard" step, with the real data: kept in the settings file.
  const seenSaved = settings?.dashboardSeenOnce ?? false;
  const ready = settings !== null;
  useEffect(() => {
    if (page === 'dashboard' && ready && !demo && !seenSaved) {
      void changeSettings({ dashboardSeenOnce: true });
    }
  }, [page, demo, seenSaved, ready, changeSettings]);

  const setHidden = useCallback(
    (hidden: boolean) => {
      if (demo) setDemoRun((now) => ({ ...now, hidden }));
      else void changeSettings({ weeklyChecklistHidden: hidden });
    },
    [demo, changeSettings],
  );

  return demo
    ? { hidden: demoRun.hidden, dashboardSeen: demoRun.seen, setHidden }
    : {
        hidden: settings?.weeklyChecklistHidden ?? false,
        dashboardSeen: seenSaved,
        setHidden,
      };
}
