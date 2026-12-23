// How to use: the help page. Demo mode and the Help switches sit at the top. Then a row of "jump to" buttons and
// one section per question, with the problems folded up so the page stays short.
// Plain words only (see CLAUDE.md). Pictures are taken in demo mode, so they show made-up people.

import { ExternalLink, ListChecks, Signpost } from 'lucide-react';
import { useState, type ReactNode } from 'react';
import { DISCUSSIONS_URL } from '../../shared/links';
import { Shot } from '../help/HelpParts';
import { PerfExportList } from '../help/whereToGet';
import { Button } from '../ui/button';
import { Chip, type Tone } from '../ui/chip';
import { HelpCards } from './howToUse/HelpCards';
import type { PageId, PageProps } from './types';

interface Section {
  id: string;
  title: string;
  body: ReactNode;
}

interface Problem {
  id: string;
  question: string;
  answer: ReactNode;
}

function Go({ to, children, goTo }: { to: PageId; children: ReactNode; goTo(id: PageId): void }) {
  return (
    <button type="button" className="link-button" onClick={() => goTo(to)}>
      {children}
    </button>
  );
}

function Example({ tone, children }: { tone: Tone; children: string }) {
  return <Chip tone={tone}>{children}</Chip>;
}

function problems(goTo: (id: PageId) => void): Problem[] {
  const go = (to: PageId, text: string) => (
    <Go to={to} goTo={goTo}>
      {text}
    </Go>
  );
  return [
    {
      id: 'file-will-not-open',
      question: 'A file will not open',
      answer: (
        <ul>
          <li>The app says why in a message. Read it: it often names what is missing.</li>
          <li>
            Check you are on the right page for that file. The driver list goes on Associates, and
            the weekly files go on Scorecards, on the Imports tab.
          </li>
          <li>If the file is open in Excel, close it there and try again.</li>
          <li>
            Download the file again. A file that was still downloading, or was saved again by
            another program, may not be readable.
          </li>
          <li>Nothing changes when a file is refused. Your data stays as it was.</li>
        </ul>
      ),
    },
    {
      id: 'id-expiry',
      question: "A driver's ID is about to run out, or has run out",
      answer: (
        <ul>
          <li>
            <Example tone="warn">12d left</Example> means their ID runs out in 12 days.
          </li>
          <li>
            <Example tone="bad">expired</Example> means it has already run out.
          </li>
          <li>Tell your manager. Whether they go out is your call.</li>
          <li>
            Once the new date is in your driver list, download it again and bring it in on{' '}
            {go('associates', 'Associates')}. The warning goes away.
          </li>
        </ul>
      ),
    },
    {
      id: 'wrong-file',
      question: 'I brought in the wrong file',
      answer: (
        <ul>
          <li>Bring in the right one. It replaces the wrong one for that week.</li>
        </ul>
      ),
    },
    {
      id: 'perf-missing',
      question: 'An Imports card says a week or a folder is missing',
      answer: (
        <ul>
          <li>
            <strong>That folder is not there now</strong> means the app cannot find the folder it
            reads that kind of file from. If it is on a USB stick, plug it in. If you moved or
            renamed it, click <strong>Choose folder</strong> on the card and pick it again.
          </li>
          <li>
            <strong>No ... file for 2026-W38</strong> means there is a scorecard for that week, but
            not that kind of file. Download it for that week, save it in its folder, and click{' '}
            <strong>Sync now</strong> on the {go('scorecards', 'Scorecards')} page,{' '}
            <strong>Imports</strong> tab.
          </li>
        </ul>
      ),
    },
    {
      id: 'perf-email',
      question: 'The reports will not email',
      answer: (
        <ul>
          <li>
            Open {go('settings', 'Settings')} and look under <strong>Email</strong>. It should say
            you are signed in with Google. If it says Google signed the app out, click{' '}
            <strong>Sign in with Google</strong> again.
          </li>
          <li>
            Using an app password instead? The send-from address must be filled in, and the app
            password must say <strong>Saved</strong>.
          </li>
          <li>
            The app password is a special Gmail password, not your usual one. If you changed your
            Google password, make a new app password and paste it in again.
          </li>
          <li>
            Click <strong>Send test email</strong> to check it works. The message under it says what
            went wrong, in plain words.
          </li>
          <li>
            Drivers with no email address on the driver list are left out. The app lists them before
            it sends anything.
          </li>
        </ul>
      ),
    },
    {
      id: 'saved-data',
      question: 'The app says it could not open the saved data',
      answer: (
        <ul>
          <li>Close the app and open it again.</li>
          <li>If it keeps happening, ask for help (see "Still stuck?" below).</li>
        </ul>
      ),
    },
    {
      id: 'practise',
      question: 'I want to practise without using my real data',
      answer: (
        <ul>
          <li>
            At the top of this page, turn on <strong>Demo mode</strong>. The app then shows made-up
            drivers.
          </li>
          <li>Your real data is not touched, and nothing you do in demo mode is kept.</li>
          <li>Turn it off to go back to your real data.</li>
        </ul>
      ),
    },
  ];
}

export function HowToUsePage({
  goTo,
  help,
  version,
  settings,
  changeSettings,
  dataSource,
}: PageProps) {
  const [linkProblem, setLinkProblem] = useState<string | null>(null);
  const go = (to: PageId, text: string) => (
    <Go to={to} goTo={goTo}>
      {text}
    </Go>
  );

  async function ask() {
    setLinkProblem(await help.openLink(DISCUSSIONS_URL));
  }

  const sections: Section[] = [
    {
      id: 'see',
      title: 'Make the app easier to see',
      body: (
        <ul>
          <li>
            Use <strong>A-</strong> and <strong>A+</strong> at the bottom of the left menu to make
            the text smaller or bigger. The middle button puts it back to normal.
          </li>
          <li>
            Open {go('settings', 'Settings')} to pick Light, Dark or High contrast. High contrast is
            the easiest to read.
          </li>
          <li>The app remembers your choices.</li>
        </ul>
      ),
    },
    {
      id: 'weekly',
      title: 'Weekly performance',
      body: (
        <>
          <p>
            Once a week, after the new scorecards are out, the app turns Amazon&apos;s weekly
            exports into a score for every driver, a Dashboard, and a PDF report you can email to
            each driver. The weekly checklist on {go('home', 'Home')} walks you through it.
          </p>

          <h3>Once, before the first week</h3>
          <ol className="help-steps">
            <li>
              Used the older Weekly Performance App? The first time you open this app, it offers to
              bring its data over. Click <strong>Yes</strong>.
            </li>
            <li>
              Bring in your driver list on {go('associates', 'Associates')}, if you have not
              already. The Scorecards page uses the same list, so there is only one to keep up to
              date.
            </li>
            <li>
              On the {go('scorecards', 'Scorecards')} page, open the <strong>Imports</strong> tab.
              There is a card for each of the nine kinds of weekly export.
            </li>
            <li>
              Keep each kind in its own folder on your computer. On each card, click{' '}
              <strong>Choose folder</strong> (or <strong>Choose file</strong>) once and pick it. The
              app brings in what is there straight away.
            </li>
            <li>To email the reports, set up email once. See &quot;Email setup&quot; below.</li>
          </ol>
          <Shot name="perf-imports" caption="The Imports tab, with a card for each export" />

          <h3>Where to get each file</h3>
          <p>
            All nine are downloaded from Amazon&apos;s websites for delivery partners. Ask your
            manager if you are not sure where. Save each one into its own folder.
          </p>
          <PerfExportList />

          <h3>Every week, step by step</h3>
          <ol className="help-steps">
            <li>Download the new week&apos;s files and save each one into its folder.</li>
            <li>
              On the <strong>Imports</strong> tab, click <strong>Sync now</strong>. The app brings
              in every file it has not seen before and says what it brought in. Leave{' '}
              <strong>Bring in new files each time the app opens</strong> on, and it does this by
              itself. You can also drop files, or a whole folder, on the tab.
            </li>
            <li>
              Open {go('dashboard', 'Dashboard')}. The tiles show the average score, the tiers,
              packages and safety. <strong>Who needs a word</strong> lists drivers to coach, and{' '}
              <strong>ID expiry</strong> lists IDs that run out soon. Click{' '}
              <strong>How is this worked out?</strong> to see the rule behind a number.
            </li>
            <li>
              The Dashboard is yours to arrange. Click <strong>Customize</strong> to move, resize,
              hide or add sections, and to set a target for a tile. Click a driver and choose{' '}
              <strong>Add to the watch list</strong> to keep an eye on them. The{' '}
              <strong>Layout</strong> button keeps several arrangements, and{' '}
              <strong>Reset to the usual layout</strong> puts everything back.
            </li>
            <li>
              To check a driver, open the <strong>Performance</strong> tab. Pick the weeks at the
              top. Double-click a driver to open their report. Click a red safety number to see the
              events. Next to the weeks, <strong>What changed since last week</strong> counts who
              moved tier and who had new safety events. Click a count to see the names, and click a
              name to jump to that driver.
            </li>
            <li>
              Right-click a driver and choose <strong>Explain this score</strong> to see the points
              each metric lost. Pick another week at the top, or click a bar in the chart.
            </li>
            <li>
              Want to see the reports first? On the <strong>Reports</strong> tab, the{' '}
              <strong>Report colours</strong> card shows each driver&apos;s report in the colours
              you pick. The preview has <strong>Fit width</strong>, <strong>100%</strong> and zoom
              buttons. The <strong>Settings</strong> button there holds the wording of the report
              emails.
            </li>
            <li>
              On the <strong>Performance</strong> tab, tick the drivers (or click{' '}
              <strong>Select all shown</strong>). Click <strong>Generate for selected</strong> to
              save their PDF reports in a folder you choose. The app counts up as it makes them.
              When it is done, click <strong>Show in folder</strong> to open that folder.
            </li>
            <li>
              Click <strong>Email selected</strong> to email each one their report, or{' '}
              <strong>Email everyone shown</strong> for every driver in the list. The app first
              shows who would get what, and who has no email address. Nothing is sent until you say
              yes. While it sends, it counts up: &quot;Emailing 3 of 12...&quot;.
            </li>
          </ol>
          <Shot name="dashboard" caption="The Dashboard with made-up weekly data" />
          <Shot name="perf-drivers" caption="The Performance tab with made-up drivers" />
          <Shot name="perf-reports" caption="The Reports tab: colours and a preview" />

          <h3>Email setup</h3>
          <ol className="help-steps">
            <li>
              The reports are sent from your own Gmail address. In {go('settings', 'Settings')},
              under <strong>Email</strong>, click <strong>Sign in with Google</strong>.
            </li>
            <li>
              Your web browser opens. Pick your account and say yes to letting the app send email.
              Then go back to the app. The app never sees your Google password, and it cannot read
              your mail.
            </li>
            <li>
              Click <strong>Send test email</strong> to check it works.
            </li>
          </ol>

          <h3>If you cannot sign in with Google</h3>
          <ol className="help-steps">
            <li>
              Use an <strong>App password</strong> instead: a special Gmail password, not your usual
              one. It is in the same place, under <strong>Use an app password instead</strong>.
            </li>
            <li>
              Sign in to your Google Account. Turn on <strong>2-Step Verification</strong>. Then
              search for <strong>App passwords</strong>, make one called &quot;Weekly
              Performance&quot;, and copy the 16 letters.
            </li>
            <li>
              In {go('settings', 'Settings')}, under <strong>Email</strong>, fill in{' '}
              <strong>Send from</strong> and click <strong>Save email settings</strong>. Paste the
              app password and click <strong>Save password</strong>.
            </li>
            <li>
              The computer keeps the password locked away. The app never shows it again, and it is
              never written into a file you can read.
            </li>
            <li>
              Click <strong>Send test email</strong> to check it works.
            </li>
          </ol>

          <h3>The check file</h3>
          <p>
            <strong>Export selected</strong> and <strong>Export shown</strong> on the{' '}
            <strong>Performance</strong> tab save a check file: a spreadsheet of every number the
            app read, for the ticked or shown drivers. Open it to compare the app&apos;s numbers
            with the scorecard, or to check a driver&apos;s numbers by hand. Click{' '}
            <strong>Show in folder</strong> after it is saved to see the file.
          </p>
        </>
      ),
    },
    {
      id: 'colors',
      title: 'What the colours mean',
      body: (
        <ul>
          <li>
            On {go('associates', 'Associates')}, an ID is amber when it runs out within 45 days, and
            red once it has run out. Grey rows are people who are not active.
          </li>
          <li>
            On the <strong>Performance</strong> tab, a red safety number means there were events
            that count. Click it to see them.
          </li>
          <li>
            A blue bar at the top of the window that says <strong>Demo mode is on</strong> means you
            are looking at made-up drivers.
          </li>
        </ul>
      ),
    },
    {
      id: 'keys',
      title: 'Shortcuts and dragging files',
      body: (
        <>
          <p>These keys work while no question box is open.</p>
          <ul className="help-keys" data-testid="help-shortcuts">
            <li>
              <kbd>Ctrl</kbd>+<kbd>I</kbd> brings in the driver list, from any page. It opens the{' '}
              <strong>Associates</strong> page and does <strong>Import Associates</strong>.
            </li>
            <li>
              <kbd>Esc</kbd> closes a question box, or skips a tour.
            </li>
            <li>
              <kbd>Enter</kbd> goes to the next step of a tour.
            </li>
            <li>
              <kbd>Tab</kbd> moves from button to button. The arrow keys move around a table.
            </li>
          </ul>
          <p>
            You can also drag a file from your computer and drop it on the page that uses it. For
            example, drop the driver list on <strong>Associates</strong>, or the weekly files on the{' '}
            <strong>Imports</strong> tab. The page lights up when it can take the file.
          </p>
          <p data-testid="help-new-window">
            Want two things on screen at once? Right-click a page in the left menu, or a tab such as{' '}
            <strong>Reports</strong>, and choose <strong>Open in new window</strong>. The new window
            shows just that page. Every window shows the same data, so a change in one shows in the
            others straight away. Closing the main window closes them all.
          </p>
        </>
      ),
    },
    {
      id: 'problems',
      title: 'If something goes wrong',
      body: (
        <div data-testid="help-problems">
          {problems(goTo).map((problem) => (
            <details key={problem.id} data-problem={problem.id}>
              <summary>{problem.question}</summary>
              {problem.answer}
            </details>
          ))}
        </div>
      ),
    },
    {
      id: 'guides',
      title: 'The checklist and the tours',
      body: (
        <>
          <ul>
            <li>
              The <strong>weekly checklist</strong> on Home shows the five steps of the weekly
              performance reports. It hides itself once they are all done.
            </li>
            <li>
              Each page has a short <strong>tour</strong> that shows its buttons. It runs the first
              time you open the page. Click <strong>Help</strong> at the bottom of the left menu,
              then <strong>Take the tour of this page</strong>, to see it again.
            </li>
            <li>
              You can turn the tours off at the top of this page, under <strong>Help</strong>.
            </li>
          </ul>
          <div className="row-of-buttons">
            <Button
              data-testid="show-weekly-checklist-again"
              onClick={() => {
                help.showWeekly();
                goTo('home');
              }}
            >
              <ListChecks aria-hidden="true" />
              Show the weekly checklist again
            </Button>
            <Button
              data-testid="tour-home-again"
              onClick={() => {
                goTo('home');
                window.setTimeout(() => help.takeTour('home'), 300);
              }}
            >
              <Signpost aria-hidden="true" />
              Take the tour of Home
            </Button>
          </div>
        </>
      ),
    },
    {
      id: 'stuck',
      title: 'Still stuck?',
      body: (
        <>
          <p>
            Ask on the app's help forum. Someone will answer, and the answer stays there for the
            next person with the same problem.
          </p>
          <p className="help-warning" role="note" data-testid="forum-warning">
            <strong>Anyone on the internet can read the forum.</strong> Describe the problem in
            words. Never post a driver list, a screenshot or an exported file. Never post driver
            names, Transporter IDs, phone numbers or email addresses.
          </p>
          <p>When you ask, say:</p>
          <ul>
            <li>what you clicked,</li>
            <li>what you expected to happen,</li>
            <li>what happened instead, and the words of any message (with no names in them),</li>
            <li>
              your version of the app: <strong>{version || 'see Settings'}</strong>.
            </li>
          </ul>
          <p>You need a free GitHub account to post.</p>
          <div className="row-of-buttons">
            <Button variant="primary" data-testid="ask-a-question" onClick={() => void ask()}>
              <ExternalLink aria-hidden="true" />
              Ask a question
            </Button>
          </div>
          {linkProblem ? (
            <p role="alert" className="problem" data-testid="ask-problem">
              {linkProblem}
            </p>
          ) : null}
        </>
      ),
    },
  ];

  return (
    <section className="page" data-page="how-to-use" aria-labelledby="title-how-to-use">
      <h1 id="title-how-to-use">How to use</h1>
      <HelpCards
        settings={settings}
        changeSettings={changeSettings}
        dataSource={dataSource}
        help={help}
      />
      <p className="lede">
        Everything you need for the weekly reports, and what to do when something goes wrong.
      </p>

      <nav className="help-jump" aria-label="Jump to a part of this page">
        <span>Jump to:</span>
        {sections.map((section) => (
          <Button
            key={section.id}
            size="sm"
            data-jump={section.id}
            onClick={() =>
              document
                .getElementById(`help-${section.id}`)
                ?.scrollIntoView({ block: 'start', behavior: 'smooth' })
            }
          >
            {section.title}
          </Button>
        ))}
      </nav>

      {sections.map((section) => (
        <section
          key={section.id}
          id={`help-${section.id}`}
          className="help-section"
          aria-labelledby={`help-title-${section.id}`}
        >
          <h2 id={`help-title-${section.id}`}>{section.title}</h2>
          {section.body}
        </section>
      ))}
    </section>
  );
}
