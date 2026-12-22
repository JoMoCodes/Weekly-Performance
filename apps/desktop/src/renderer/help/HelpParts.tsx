// Small pieces the help uses: a picture of the app, and a drawn stand-in where a picture of
// another website will go. Every picture of the app is taken in demo mode, so it only ever shows
// made-up drivers.

import { ImageOff } from 'lucide-react';
import associates from './shot-associates.png';
import dashboard from './shot-dashboard.png';
import perfDrivers from './shot-perf-drivers.png';
import perfImports from './shot-perf-imports.png';
import perfReports from './shot-perf-reports.png';

export const SHOTS = {
  associates,
  dashboard,
  'perf-drivers': perfDrivers,
  'perf-imports': perfImports,
  'perf-reports': perfReports,
} as const;

export type ShotName = keyof typeof SHOTS;

/** A picture of the app, with words under it that say what it shows. */
export function Shot({ name, caption }: { name: ShotName; caption: string }) {
  return (
    <figure className="help-shot" data-shot={name}>
      <img src={SHOTS[name]} alt={caption} loading="lazy" />
      <figcaption>{caption}</figcaption>
    </figure>
  );
}

/**
 * A drawn box where a picture of another website (Cortex) will go. Those pictures
 * can only be taken on a real account, so they are added later with no real names on screen.
 */
export function ShotToCome({ name, what }: { name: string; what: string }) {
  return (
    <div className="help-shot-to-come" data-screenshot-to-come={name} role="note">
      <ImageOff aria-hidden="true" />
      <span>Screenshot to come: {what}</span>
    </div>
  );
}
