// The "?" notes on the weekly checklist: where to get each file, step by step, with a picture.
// Pictures of the app are taken in demo mode. Pictures of the websites the files come from need a
// real account, so a drawn box stands in for them until they are taken (with no real names).

import type { ReactNode } from 'react';
import {
  PERF_KINDS,
  PERF_KIND_WORDS,
  SINGLE_FILE_KINDS,
  type PerfKind,
} from '../../shared/performance';
import { Modal } from '../pages/dataPages/Modal';
import { Shot, ShotToCome, type ShotName } from './HelpParts';
import type { WeeklyStepId } from './weeklySteps';

interface NoteStep {
  text: ReactNode;
  /** Something under the words that cannot sit in a sentence (a list). */
  extra?: ReactNode;
  shot?: { name: ShotName; caption: string };
  toCome?: { name: string; what: string };
}

interface Note {
  title: string;
  lead: string;
  steps: NoteStep[];
}

/** Where the driver list comes from, step by step. */
const DRIVER_LIST_STEPS: NoteStep[] = [
  {
    text: (
      <>
        In Cortex, open the <strong>Administration</strong> menu and click{' '}
        <strong>Associates</strong>.
      </>
    ),
    toCome: { name: 'cortex-associates-menu', what: 'the Administration menu in Cortex' },
  },
  {
    text: (
      <>
        On the <strong>My associates</strong> tab, click the download button on the right. The file
        goes to your Downloads folder.
      </>
    ),
    toCome: {
      name: 'cortex-associates-download',
      what: 'the download button on My associates',
    },
  },
  {
    text: (
      <>
        In this app, open <strong>Associates</strong>, click <strong>Import Associates</strong> and
        pick the file.
      </>
    ),
    shot: {
      name: 'associates',
      caption: 'The Associates page, with Import Associates at the top',
    },
  },
  {
    text: 'Do this again when someone starts or leaves.',
  },
];

/** The nine weekly exports: what each is called on the Imports tab, and where it comes from. */
export function PerfExportList({ kinds = PERF_KINDS }: { kinds?: readonly PerfKind[] }) {
  return (
    <ul className="m-0 mt-1 list-disc pl-5" data-testid="perf-export-list">
      {kinds.map((kind) => (
        <li key={kind} data-export={kind}>
          <strong>{PERF_KIND_WORDS[kind].title}</strong>
          {SINGLE_FILE_KINDS.includes(kind) ? ' (one file)' : ' (a folder, one file a week)'}:{' '}
          {PERF_KIND_WORDS[kind].whereFrom}
        </li>
      ))}
    </ul>
  );
}

export const WEEKLY_WHERE_TO_GET: Record<WeeklyStepId, Note> = {
  'perf-roster': {
    title: 'Where to get the driver list',
    lead: 'The driver list is the associate file (AssociateData.csv) from Cortex. You bring it in once, on Associates, and the Scorecards page uses the same list.',
    steps: DRIVER_LIST_STEPS,
  },
  'perf-folders': {
    title: 'Where to keep the weekly exports',
    lead: 'There are nine kinds of weekly export. Keep each kind in its own folder, and choose that folder once.',
    steps: [
      {
        text: (
          <>
            Make a folder for each kind on your computer, for example in Downloads. Save each
            week&apos;s file into its folder. The nine kinds are:
          </>
        ),
        extra: <PerfExportList />,
        toCome: { name: 'perf-exports-download', what: 'where the weekly exports are downloaded' },
      },
      {
        text: (
          <>
            On the <strong>Imports</strong> tab, click <strong>Choose folder</strong> on each card
            and pick its folder. The app brings in what is there straight away.
          </>
        ),
        shot: { name: 'perf-imports', caption: 'The Imports tab, with a card for each export' },
      },
      {
        text: 'If a folder is on a USB stick that is unplugged, the card says so. Plug it in, or choose the folder again.',
      },
    ],
  },
  'perf-sync': {
    title: 'How to bring in a new week',
    lead: 'Save the new files into their folders, then let the app bring them in.',
    steps: [
      {
        text: (
          <>
            On the <strong>Imports</strong> tab, click <strong>Sync now</strong>. The app brings in
            every file it has not seen before, and says how many weeks it updated.
          </>
        ),
        shot: { name: 'perf-imports', caption: 'The Imports tab, with Sync now at the top' },
      },
      {
        text: (
          <>
            Leave <strong>Bring in new files each time the app opens</strong> on, and the app does
            this by itself when you open it.
          </>
        ),
      },
      {
        text: 'No folders chosen? Drop the files, or a whole folder, anywhere on the Imports tab. The app works out which kind each file is from its name.',
      },
    ],
  },
  'perf-dashboard': {
    title: 'How to read the Dashboard',
    lead: 'No file to download for this one.',
    steps: [
      {
        text: (
          <>
            Open <strong>Dashboard</strong>. The tiles at the top show the fleet average score, the
            tiers, packages and safety events, with the change from the week before.
          </>
        ),
        shot: { name: 'dashboard', caption: 'The Dashboard with made-up weekly data' },
      },
      {
        text: (
          <>
            <strong>Who needs a word</strong> lists drivers to coach, with the reasons.{' '}
            <strong>ID expiry</strong> lists IDs that run out soon. Click a driver to open them on
            the Scorecards page or preview their report.
          </>
        ),
      },
      {
        text: (
          <>
            Click <strong>Customize</strong> to make the page yours. Drag a section by its name to
            move it, pick a size to make it wider or taller, or hide it.{' '}
            <strong>Add a section</strong> brings one back, adds the <strong>Watch list</strong>, or
            makes a tile of your own from any scorecard number.
          </>
        ),
      },
      {
        text: (
          <>
            The <strong>Layout</strong> button keeps several arrangements, for example one for
            Monday morning and one for a review. <strong>Reset to the usual layout</strong> puts
            everything back.
          </>
        ),
      },
      {
        text: (
          <>
            Not sure what a number means? Click <strong>How is this worked out?</strong> next to it.
          </>
        ),
      },
    ],
  },
  'perf-reports': {
    title: 'How to make and email the reports',
    lead: 'No file to download for this one. Emailing needs setting up once.',
    steps: [
      {
        text: (
          <>
            Set up email once: open <strong>Settings</strong>, go to <strong>Email</strong>, and
            click <strong>Sign in with Google</strong>. No such button, or it will not work? Use a
            Gmail <strong>App password</strong> there instead (a special password, not your usual
            one).
          </>
        ),
      },
      {
        text: (
          <>
            On the <strong>Scorecards</strong> page, <strong>Performance</strong> tab, tick the
            drivers. Click <strong>Generate for selected</strong> to save their PDF reports, or{' '}
            <strong>Email selected</strong> to send them. The app shows who would get what before it
            sends anything.
          </>
        ),
        shot: { name: 'perf-drivers', caption: 'The Performance tab with made-up drivers' },
      },
      {
        text: (
          <>
            Want to see a report first? Double-click a driver, or look at the preview in{' '}
            <strong>Report colours</strong> on the <strong>Reports</strong> tab. The{' '}
            <strong>Weekly snapshot</strong> card under it shows the two phone-sized pages that go
            at the top of each email, and lets you pick a photo for behind them.
          </>
        ),
        shot: { name: 'perf-reports', caption: 'The Reports tab: colours and a preview' },
      },
    ],
  },
};

/** The "?" window for one step of the checklist. */
export function WhereToGetDialog({ step, onClose }: { step: WeeklyStepId; onClose: () => void }) {
  const note = WEEKLY_WHERE_TO_GET[step];
  return (
    <Modal
      name="where-to-get"
      title={note.title}
      lead={note.lead}
      confirmLabel="Close"
      onConfirm={onClose}
      wide
    >
      <ol className="help-note-steps">
        {note.steps.map((item, index) => (
          <li key={index}>
            <p>{item.text}</p>
            {item.extra}
            {item.shot ? <Shot name={item.shot.name} caption={item.shot.caption} /> : null}
            {item.toCome ? <ShotToCome name={item.toCome.name} what={item.toCome.what} /> : null}
          </li>
        ))}
      </ol>
    </Modal>
  );
}
