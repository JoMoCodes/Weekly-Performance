// The short tour of each page: a few tooltips over the real buttons, in plain words.
// Each step points at something on the page by a CSS selector. A step whose thing is not on the
// screen (for example a table with nothing in it) is left out when the tour starts.
//
// Tour names are stored in the settings once a tour has run, so they must stay the same.

import type { PageId } from '../pages/types';

export interface TourStep {
  /** What to point at. Left out: the tooltip sits in the middle of the window. */
  element?: string;
  title: string;
  text: string;
  side?: 'top' | 'right' | 'bottom' | 'left';
}

export interface Tour {
  name: string;
  /** The name people see in the Help menu ("Scorecards: Imports tab"). */
  label: string;
  steps: TourStep[];
}

const ASSOCIATES = '[data-page="associates"]';
const SETTINGS = '[data-page="settings"]';
const SCORECARDS = '[data-page="scorecards"]';
const DASHBOARD = '[data-page="dashboard"]';

export const TOURS: Record<string, Tour> = {
  home: {
    name: 'home',
    label: 'Home',
    steps: [
      {
        element: '.menu-pages',
        title: 'The pages',
        text: 'Each page in this menu does one job. Look at the Dashboard first, and use Scorecards for the details.',
        side: 'right',
      },
      {
        element: '[data-testid="weekly-checklist"]',
        title: 'Your weekly performance',
        text: 'Once a week, this list walks you through the scorecards and the driver reports, step by step.',
        side: 'left',
      },
      {
        element: '[data-testid="help-menu"]',
        title: 'Help is always here',
        text: 'Click Help to see this tour again, or to open How to use.',
        side: 'right',
      },
      {
        element: '.text-size',
        title: 'Text too small?',
        text: 'Use A- and A+ to make the text smaller or bigger.',
        side: 'right',
      },
    ],
  },

  associates: {
    name: 'associates',
    label: 'Associates',
    steps: [
      {
        element: `${ASSOCIATES} [data-testid="import-associates"]`,
        title: 'Bring in your driver list',
        text: 'Click Import Associates and pick the associate file. Do it again when someone starts or leaves.',
        side: 'bottom',
      },
      {
        element: `${ASSOCIATES} [data-testid="import-tenure"]`,
        title: 'How many routes each driver has done',
        text: 'Import Tenure reads the tenure file, so you can see how experienced each driver is.',
        side: 'bottom',
      },
      {
        element: `${ASSOCIATES} [aria-label="Search this table"]`,
        title: 'Find someone',
        text: 'Type a name, ID, email or phone number to find a driver. Their van skills, phones, email and ID expiry date are in the table.',
        side: 'bottom',
      },
      {
        element: `${ASSOCIATES} [data-testid="copy-email"]`,
        title: 'Copy their details',
        text: 'Click a driver, then Copy email or Copy phone. Paste it where you need it.',
        side: 'bottom',
      },
      {
        element: `${ASSOCIATES} [data-testid="associates-tab-lifetime-routes"]`,
        title: 'Lifetime Routes',
        text: 'This tab lists the route count for each driver.',
        side: 'bottom',
      },
    ],
  },

  'scorecards-performance': {
    name: 'scorecards-performance',
    label: 'Scorecards: Performance tab',
    steps: [
      {
        element: `${SCORECARDS} [role="tablist"]`,
        title: 'Three tabs',
        text: 'Performance lists everyone and makes the reports. Reports sets how they look. Imports brings in the weekly files. Phone numbers and emails are on the Associates page.',
        side: 'bottom',
      },
      {
        element: `${SCORECARDS} [data-testid="perf-week-range"]`,
        title: 'Pick the weeks',
        text: 'The scores and the reports cover these weeks. Click a quick pick, or choose the first and last week.',
        side: 'bottom',
      },
      {
        element: `${SCORECARDS} [role="group"][aria-label="Show only"]`,
        title: 'Narrow the list',
        text: 'Show only active drivers, or one tier. It starts on the drivers in the latest scorecard; pick Everyone to see them all.',
        side: 'bottom',
      },
      {
        element: `${SCORECARDS} [data-testid="data-grid"]`,
        title: 'Check a driver',
        text: 'Double-click a driver to open their report. Click a red safety number to see the events. Tick drivers in the first column to act on them.',
        side: 'top',
      },
      {
        element: `${SCORECARDS} [data-testid="perf-generate-selected"]`,
        title: 'Make the reports',
        text: 'Generate for selected saves one PDF for each ticked driver, in a folder you choose.',
        side: 'bottom',
      },
      {
        element: `${SCORECARDS} [data-testid="perf-email-selected"]`,
        title: 'Email the reports',
        text: 'Email selected sends each ticked driver their report. It shows who gets what first. Set up email once in Settings.',
        side: 'bottom',
      },
    ],
  },

  'scorecards-reports': {
    name: 'scorecards-reports',
    label: 'Scorecards: Reports tab',
    steps: [
      {
        element: `${SCORECARDS} [data-testid="perf-use-colour"]`,
        title: 'Colour or black and white',
        text: 'Turn colour off for reports that print well on any printer.',
        side: 'right',
      },
      {
        element: `${SCORECARDS} [data-testid="perf-save-colours"]`,
        title: 'Keep your colours',
        text: 'Change the colours, look at the preview, then click Save colours. Reset puts the old colours back.',
        side: 'top',
      },
      {
        element: `${SCORECARDS} [data-testid="perf-include-snapshot"]`,
        title: 'The weekly snapshot',
        text: 'Two phone-sized pages go at the top of each report email, with the PDF still attached. Turn them off here, or choose a photo for behind them.',
        side: 'right',
      },
      {
        element: `${SCORECARDS} [data-testid="perf-driver-preview"]`,
        title: 'Preview a driver',
        text: "See a driver's report, in your colours, before you send it. The arrows go to the next driver on the Performance tab.",
        side: 'top',
      },
      {
        element: `${SCORECARDS} [data-testid="perf-import-thresholds"]`,
        title: 'The scorecard thresholds',
        text: 'The numbers each tier needs. Bring in a new thresholds file when they change.',
        side: 'top',
      },
    ],
  },

  'scorecards-imports': {
    name: 'scorecards-imports',
    label: 'Scorecards: Imports tab',
    steps: [
      {
        element: `${SCORECARDS} [data-testid="perf-card-thresholds"]`,
        title: 'One card for each file',
        text: 'Each card says where its file comes from, which folder it is read from, and when it was last brought in. The driver list is not here: it comes from Associates.',
        side: 'right',
      },
      {
        element: `${SCORECARDS} [data-testid="perf-choose-scorecards"]`,
        title: 'Choose each folder once',
        text: 'Click Choose folder and pick the folder you save that kind of file in. The app brings in what is there.',
        side: 'bottom',
      },
      {
        element: `${SCORECARDS} [data-testid="perf-sync-now"]`,
        title: 'Every week: Sync now',
        text: 'Sync now brings in every new file from the folders you chose.',
        side: 'bottom',
      },
      {
        element: `${SCORECARDS} label:has([data-testid="perf-auto-import"])`,
        title: 'Or let it happen by itself',
        text: 'Leave this on, and the app brings in new files each time it opens.',
        side: 'bottom',
      },
      {
        title: 'Drag and drop works too',
        text: 'Drop files, or a whole folder, anywhere on this tab. The app works out which kind each file is from its name.',
      },
    ],
  },

  dashboard: {
    name: 'dashboard',
    label: 'Dashboard',
    steps: [
      {
        element: `${DASHBOARD} [data-testid="dashboard-weekbar"]`,
        title: 'Pick the weeks',
        text: 'Everything on the Dashboard covers these weeks. Click a quick pick, or choose the first and last week.',
        side: 'bottom',
      },
      {
        element: `${DASHBOARD} [data-testid="tile-fleet"]`,
        title: 'The week at a glance',
        text: 'The tiles show the average score, the tiers, packages and safety, with the change from the week before.',
        side: 'bottom',
      },
      {
        element: `${DASHBOARD} [data-testid="dashboard-coaching"]`,
        title: 'Who needs a word',
        text: 'Drivers to coach, with the reasons. Click a driver to open them on the Scorecards page or preview their report. ID expiry lists IDs that run out soon.',
        side: 'right',
      },
      {
        element: `${DASHBOARD} [data-testid="dashboard-coaching-explain"]`,
        title: 'Where a number comes from',
        text: 'Click How is this worked out? next to any number to see the rule behind it.',
        side: 'bottom',
      },
      {
        element: `${DASHBOARD} [data-testid="dashboard-customize"]`,
        title: 'Make it yours',
        text: 'Click Customize to move, resize, hide or add sections. The Layout button next to it keeps several arrangements, so you can switch between them.',
        side: 'bottom',
      },
      {
        element: `${DASHBOARD} [data-testid="dashboard-go-imports"]`,
        title: 'No scorecards yet?',
        text: 'Bring in the weekly exports on the Scorecards page, Imports tab, and the Dashboard fills in.',
        side: 'bottom',
      },
    ],
  },

  settings: {
    name: 'settings',
    label: 'Settings',
    steps: [
      {
        element: `${SETTINGS} [data-setting="theme"]`,
        title: 'Colours',
        text: 'Pick Light, Dark or High contrast. High contrast is easiest to read.',
        side: 'right',
      },
      {
        element: `${SETTINGS} [data-setting="text-size"]`,
        title: 'Text size',
        text: 'Make the text bigger or smaller. The app remembers it.',
        side: 'right',
      },
      {
        element: `${SETTINGS} [data-setting="data-folder"]`,
        title: 'Your saved data',
        text: 'Opens the folder on this computer where the app keeps what you saved.',
        side: 'right',
      },
      {
        element: `${SETTINGS} [data-setting="email"]`,
        title: 'Email',
        text: 'The address the app sends from and its app password. Set it up once to email the reports.',
        side: 'right',
      },
    ],
  },
};

/** Has this tour run (or been skipped) before? */
export function tourSeen(seen: readonly string[], name: string): boolean {
  return seen.includes(name);
}

/** The tour for what is on screen: the page, and on Scorecards the open tab. */
export function tourNameFor(page: PageId, openTab: string | null): string | null {
  let name: string = page;
  if (page === 'scorecards') name = `scorecards-${openTab ?? 'performance'}`;
  return TOURS[name] ? name : null;
}

/** Reads which Scorecards tab is open from the page itself ("performance", "imports"). */
export function openScorecardsTab(root: ParentNode = document): string | null {
  const tab = root.querySelector('[data-page="scorecards"] [role="tab"][aria-selected="true"]');
  const id = tab?.getAttribute('id') ?? '';
  return id.startsWith('scorecards-tab-') ? id.slice('scorecards-tab-'.length) : null;
}

/** Every tour name, for "See all the tours again" and for tests. */
export const TOUR_NAMES = Object.keys(TOURS);
