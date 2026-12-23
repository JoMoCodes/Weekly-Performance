# Weekly Performance

**What it does, in one sentence:** you give it Amazon's weekly scorecard files, and it works out how every driver is doing, shows it all on one Dashboard, and makes a PDF report for each driver that you can email to them.

This is the weekly performance part of [Loadout Builder](https://github.com/JoMoCodes/Loadout-Builder), as an app of its own. It has no rosters, vans or route sheets.

---

## Install (Windows)

> **There is no download yet.** The first one appears after the first release is published (see [Releasing a new version](#releasing-a-new-version)).

1. **Download the app.** Go to the [latest release](https://github.com/JoMoCodes/Weekly-Performance/releases/latest). Under **Assets**, click the file whose name starts with `Weekly-Performance-Setup` and ends in `.exe`.
2. **Open the file you downloaded.** You'll usually find it in your **Downloads** folder.
3. **If Windows shows a blue "Windows protected your PC" box,** click **More info**, then **Run anyway**. This appears because the app isn't registered with Microsoft (that costs money), not because anything is wrong.
4. **Follow the installer.** Keep the default choices and click **Next** / **Install**, then **Finish**. On the **Shortcuts** step, leave **Create a desktop shortcut** ticked if you want one on your desktop (untick it if not). The app is always added to the Start menu, as **Weekly Performance**.

That's it. From now on the app **updates itself**: when a new version is out, a green **Restart to update** button appears at the bottom-left of the app. Click it and the update installs quietly in the background (no setup screens), keeping your shortcuts and data, and the app opens again by itself. The first time you open the new version, a **What's new** window tells you what changed. You can read every note again on the **Features log** page.

> **Can't install programs on this computer?** On the same release page, download the file ending in `-portable.exe` instead. Double-click it and the app runs straight away, with no installing. It won't update itself, though, so you'll need to download the newest one yourself now and then.

---

## The weekly routine

Home has a checklist for this, and each page has a short tour.

1. **Once:** bring in your driver list on **Associates**. Then, on the **Scorecards** page, open the **Imports** tab and choose the folder for each kind of export. There is a card for each of the nine.
2. **Every week:** save the new files into their folders, then click **Sync now**. The app also does this by itself each time it opens.
3. **Look at the Dashboard.** It shows the scores, the tiers, who needs a word, and whose ID runs out soon. Click **Customize** to move, resize, hide or add sections, and use the **Layout** button to keep more than one arrangement.
4. **Make and email the reports.** On the **Performance** tab, tick the drivers and click **Generate for selected** or **Email selected**. The app shows who gets what before it sends anything.

**Where the files come from:** all nine are downloaded from Amazon's websites for delivery partners, once a week. Each card on the **Imports** tab says which file it wants, and so does **How to use**.

**Emailing:** the reports go out from your own Gmail address. You set it up once in **Settings**, under **Email**: click **Sign in with Google** and say yes on Google's page. The app can only send email from your account; it cannot read your mail. If you can't sign in that way, use a Gmail **app password** (a special password just for this app) in the same place. Either one is kept sealed by the computer's own safe storage. It never goes in a file you can read.

**Used the older Weekly Performance App?** The first time you open this one, it offers to bring the old app's data over. Click **Yes**. It never writes over data you already have.

**Used the weekly reports inside Loadout Builder?** This app keeps its own saved data and does not read Loadout Builder's. Bring in your driver list and choose your export folders once, and it reads every weekly file that is still in them.

---

## Where your data lives

Everything stays **on your computer**, in `%APPDATA%\Weekly Performance\data`. Click **Open data folder** in **Settings** to see it. The app never uploads drivers or files anywhere. It only ever contacts GitHub, to check whether a newer version of the app is out, and Google, when you sign in and when you email the weekly reports.

---

## Try it without your own data

Open **How to use** and turn on **Demo mode**. The app fills itself with made-up drivers and weekly scorecards, so you can look around or train someone. Your real data is not touched, and nothing you do in demo mode is kept. The app always starts with demo mode off.

---

## Asking a question

Click **Help** at the bottom of the left menu, then **Ask a question**. It opens the [help forum](https://github.com/JoMoCodes/Weekly-Performance/discussions) in your browser.

**Please read this first: the help forum is public. Anyone on the internet can read it.**

- **Describe the problem in words.** Say what you clicked and what the app said.
- **Never post a driver list, a screenshot, an export file, or any driver's name, ID, phone number or email address.** Not even a little bit, and not even if you cover part of it.
- If you are not sure whether something is private, leave it out.

---

## For whoever maintains the app

### Releasing a new version

Nothing is published by itself.

1. Open `apps/desktop/package.json` and bump `"version"` (for example `1.0.0` → `1.0.1`). The first release needs no bump.
2. Add a short entry for that version at the top of `packages/core/src/releaseNotes.ts`, in plain words (see `CLAUDE.md`). The tests fail if you forget.
3. Merge to `main`.
4. On the repository's **Actions** page, open **Build Windows app**, click **Run workflow**, tick **Publish this version as a release**, and run it on `main`.

GitHub then checks for private data, tests the app, starts it once on Windows, builds it, and publishes the release. Installed copies pick it up within a few hours, or the next time they open.

Updates only work while this repository is **public**, because the app downloads updates without logging in.

### Sign in with Google

The button only shows in copies of the app built with a Google client ID. [docs/GOOGLE-SIGN-IN.md](docs/GOOGLE-SIGN-IN.md) says how to get one, where to put it, and what Google has to approve. Without it the app still works, with the app password only.

### Working on the code

```bash
npm install        # one-time setup (also installs the commit check, see below)
npm start          # open the app for development
npm test           # run the automated checks (uses made-up data)
npm run lint       # check the code style
npm run typecheck  # check the types
npm run dist       # build the Windows installer and portable .exe (run this on Windows)
npm run scan       # run the privacy scan over every file
npm run smoke -w @weekly/desktop     # start the real app and click through every page
npm run test:ui -w @weekly/desktop   # check the screens in a browser
```

| Folder | What it holds |
|---|---|
| `apps/desktop/` | The Windows app: the window and its screens (Electron + React + TypeScript) |
| `packages/performance/` | The weekly file reading and the numbers worked out from them |
| `packages/core/` | The driver list, its file reading, and the release notes |
| `packages/storage/` | The saved data (SQLite), and the one-time copy from the old app's database |
| `packages/fixtures/` | Made-up export files shaped like the real ones, and the script that makes them |
| `scripts/parity/wpa/` | What the older Weekly Performance App worked out from the made-up files; the tests compare against it |
| `docs/` | How the pages are put together, and how the numbers were checked against the older app |

The database still has the empty tables Loadout Builder uses for rosters, vans and route sheets. They are kept so both apps' databases have the same shape.

### Keeping real driver data out of the repo

Real names, Transporter IDs, VINs, phone numbers, emails and the station code must never be in this repo (rules in `CLAUDE.md`).

- **Real files stay outside the repo.** `.gitignore` blocks data files everywhere except `packages/fixtures/`.
- **Before every commit**, a check runs on the files you are about to save and stops the commit if it finds something real. It is installed by `npm install`. It fails on emails, phone numbers, the station code, IDs and VINs that are not made up, and any name on your private list.
- **On every push**, the same check runs in GitHub over the whole repo, and the build waits for it. The station code is not in the repo, so give GitHub a repository secret named `LB_STATION_CODE` (the station code, and optionally the DSP name, separated by commas). Without it that one check is skipped.
- **Your private lists** live in `.private/` (ignored by git, never uploaded). Set them up once on each computer that commits:
  1. Put the station code (and DSP code and name), one per line, in `.private/station.txt`.
  2. Run `node scripts/make-real-names.mjs "<path to the real associate export>"`. It builds `.private/real-names.txt`, the list of names the check must never let through.
- **Test files are made, never copied.** `packages/fixtures/README.md` explains how `npm run fixtures` turns real exports into made-up ones. Use names from `packages/fixtures/manifest.json` in examples.
- If the check fails, take the real data out. Do not change the check to get past it.
