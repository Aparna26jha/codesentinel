import type { Metadata } from "next";
import { AUTHOR, ENGINE } from "@/lib/constants";

export const metadata: Metadata = { title: "About" };

export default function AboutPage() {
  return (
    <article className="prose">
      <p className="kicker">About</p>
      <h1>Made by {AUTHOR.name}</h1>
      <p className="file" style={{ color: "var(--color-accent)", fontSize: 18 }}>
        {AUTHOR.roll}
      </p>
      <p>
        CodeSentinel is a malicious-code detection project. You give it a script, a note, or a small binary. It returns a score, a
        verdict, and the indicators that produced them. The point of the project is that the judgment is visible. Every point can be
        traced to a rule.
      </p>

      <h2>Stack</h2>
      <ul>
        <li>Next.js and React for the interface and the scan API.</li>
        <li>TypeScript for the engine, so the report shape is explicit.</li>
        <li>SQLite, through sql.js, for the scan archive on a normal computer. No database server to install.</li>
        <li>Optional MongoDB when the app is hosted on Vercel and a shared archive is wanted.</li>
      </ul>

      <h2>Where to look in the code</h2>
      <ul>
        <li>
          <code>src/lib/engine/analyze.ts</code> — entropy, rules, combinations, verdict.
        </li>
        <li>
          <code>src/lib/engine/rules.ts</code> — the catalog and the weights.
        </li>
        <li>
          <code>src/lib/store.ts</code> — SQLite, with MongoDB if configured.
        </li>
        <li>
          <code>scripts/self-check.ts</code> — the fixture checks behind <code>npm test</code>.
        </li>
      </ul>

      <h2>What this project refuses to do</h2>
      <p>
        It does not execute uploads. It does not ship live malware for “realism”. The lab fixtures are synthetic and, if someone runs
        them anyway, they only print a marker. Detection strings live in the catalog so the scanner can recognize them.
      </p>
      <p>
        Engine {ENGINE.version}. {ENGINE.model}.
      </p>
    </article>
  );
}
