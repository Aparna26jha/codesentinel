# CodeSentinel

Static detection for malicious code.

Made by **Maahi Ramteke** · **1ST24CY015**

CodeSentinel reads a script, a note, or a small binary and returns a score, a verdict, and the indicators behind them. The file is never executed. Nothing is sent to an outside antivirus. The same project runs on your laptop and can be deployed on Vercel.

## What you can show

- Drag a file in, or paste source, and get a report with SHA-256, Shannon entropy, and a 0–100 score.
- Open any lab fixture. The clean utility stays at 0. The hidden script crosses into malicious and shows a decode preview that was not run.
- Read the rule catalog. Every indicator has a weight, a severity, and a short reason.
- Open the archive. On your machine that archive is a real SQLite database.
- Print a report or export it as JSON.

Verdicts:

| Score | Verdict | Meaning |
| --- | --- | --- |
| 0–29 | Clean | No strong static indicators |
| 30–64 | Suspicious | Real clues, under the malicious bar |
| 65–100 | Malicious | High-severity indicators, outside comments |

A clean result is not a promise that a file is safe. A malicious result is a static judgment, not proof of a crime.

## Run it on your machine

You need Node.js 20 or newer. There is no database server to install.

```bash
npm install
npm test
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

`npm test` scans the lab fixtures and checks the expected verdicts. The first real scan creates `data/codesentinel.sqlite`. That file is your database. It is not committed, so your scans stay on your computer. Delete the file if you want an empty archive.

To run the production build locally:

```bash
npm run build
npm start
```

Then open [http://localhost:3000](http://localhost:3000) again.

## Suggested demonstration

1. Start on the overview. Point out that files are not executed, and that the archive is SQLite.
2. Open the scanner and run **Clean utility**. The report should be green and the score should be 0.
3. Go back and run **Hidden script**. The report should be red. Show `eval`, `atob`, the combination bonus, and the decode preview. Say clearly that the preview was decoded and not run.
4. Run **Miner strings**. The verdict should be suspicious. That is the middle state: real clues, not enough to call it malicious.
5. Open the rule catalog and search for `eval` or entropy.
6. Open Method if someone asks how the score is calculated.
7. Optional, in a terminal: `npm test`.

The fixtures live in `public/samples`. They are synthetic. The scripted ones only print a marker if someone runs them by mistake. This repository does not contain working shells, stealers, or encryptors.

## How the score is built

```text
raw   = sum of indicator weights + combination bonuses
score = min(100, raw)
```

Comment-only matches keep 35% of their weight. Combination bonuses, such as obfuscation together with execution, are added only when the clues are in live code. The full write-up is on the Method page inside the app, and the weights are in `src/lib/engine/rules.ts`.

Entropy is Shannon entropy over the raw bytes, from 0 to 8. Ordinary source sits lower. Packed or encoded bytes sit higher. Entropy alone does not decide the verdict.

## Project layout

```text
src/app                  pages and API routes
src/lib/engine           detector
src/lib/store.ts         SQLite archive, MongoDB if configured
public/samples           lab fixtures
scripts/self-check.ts    npm test
data/                    created locally, holds codesentinel.sqlite
```

## Deploy on Vercel

1. Push this repository to GitHub.
2. On [vercel.com](https://vercel.com), choose **Add New… → Project** and import the repository.
3. Framework preset: **Next.js**. Leave the build command as `npm run build` and the output as Next.js default.
4. You do not need environment variables for the scanner to work.
5. Deploy, then open the URL Vercel gives you.

Vercel does not keep a writable disk, so the SQLite file cannot be the shared database there. Each browser keeps the scans it has made, which is enough for a live demo. If you want one archive for every visitor, create a free MongoDB Atlas database and add this environment variable in the Vercel project, then redeploy:

```text
MONGODB_URI=mongodb+srv://USER:PASSWORD@CLUSTER/codesentinel
MONGODB_DB=codesentinel
```

A copy of the variable names is in `.env.example`. Do not commit a real connection string.

## For someone cloning this repository

```bash
git clone <repository-url>
cd <repository-folder>
npm install
npm test
npm run dev
```

Open [http://localhost:3000](http://localhost:3000). Node.js 20 or newer is enough. No MySQL, Postgres, or MongoDB is required for the local run.

## License

MIT. Copyright 2026 Maahi Ramteke (1ST24CY015).
