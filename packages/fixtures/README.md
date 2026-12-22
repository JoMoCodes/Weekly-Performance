# Fixtures: made-up test files

Everything in this folder is **made up**. Each file is shaped exactly like a real export, but every
driver name, Transporter ID, VIN, email and phone number has been swapped for an invented one, and
the station code is `XXX1`.

`manifest.json` lists every invented name, ID and VIN, and where each file came from. It came over
whole from Loadout Builder, so it also lists files that are only there. **When you need a name for
an example, a test, a comment or a help page, pick one from `manifest.json`.** The privacy scan only
lets invented IDs and VINs through if they are listed there.

`associates/` (the driver list) and `tenure/` (lifetime routes) were made in Loadout Builder with
`anonymise.mjs`. That script is kept because the one below uses its helpers. Never copy a real file
in here by hand.

## The Weekly Performance files

`performance/` holds made-up copies of the weekly exports the old Weekly Performance App read:
the driver roster, the scorecard thresholds, and ten weeks each of scorecards, CDF, DSB, PSB,
DCR, DCR totals and Safety files, plus the POD reports. The weeks are the newest ten that have a
scorecard; a kind with no file in those weeks (the PSB exports stop earlier) gets its own newest
ten weeks instead, and the script says so when it runs. The station code in the file names is
`XXX1`, and the files line up with each other: the same made-up driver has the same name and ID
in every one of them (but not the same as in the other fixture folders, which were made with a
different seed).

| Folder | What it holds |
| --- | --- |
| `performance/roster/`, `performance/thresholds/` | The driver list and the scorecard thresholds |
| `performance/scorecards/` | One weekly scorecard per week |
| `performance/cdf/`, `performance/dsb/`, `performance/psb/` | Customer feedback, delivery-scan and pickup exports |
| `performance/dcr/`, `performance/dcr-totals/` | Returned-package rows and the weekly totals |
| `performance/safety/` | Safety events (made-up VINs, links to example.com) |
| `performance/pod/` | POD reports, drawn from scratch as PDFs with the same layout as the real ones |

To remake them, list the real files in `.private/sources-performance.json` (ignored by git), have
the POD rows written to `.private/pod-rows.json`, then run from the repo root:

```bash
npm run fixtures
```

It writes the made-up copies, merges the new files, people, IDs and VINs into `manifest.json`
without touching what is already there, and checks its own work (same headers and row counts as
the real files, no real value left, privacy scan passed). It prints counts only. Its seed lives in
`.private/seed-performance.txt`, separate from the one the other fixtures used. Tracking numbers,
event, stop and group IDs become made-up values of the same shape; free-text notes become one
generic sentence; the real POD PDFs are never copied, only their row layout is reused.
