import type { Metadata } from "next";
import { AUTHOR, THRESHOLDS } from "@/lib/constants";
import { RULE_COUNT } from "@/lib/engine/rules";

export const metadata: Metadata = { title: "Method" };

export default function MethodologyPage() {
  return (
    <article className="prose">
      <p className="kicker">Method</p>
      <h1>How a file becomes a verdict</h1>
      <p>
        CodeSentinel is a static analyzer. Static means the file is treated as data. The engine hashes it, measures how random the
        bytes look, and searches the text for indicators. It does not start the file, open it in an interpreter, or emulate a CPU.
      </p>
      <p>
        That choice is deliberate. A class demo should be safe to click. It also makes every point on the score explainable: a
        professor can ask why a file scored 66, and the report answers with the exact indicators.
      </p>

      <h2>Pipeline</h2>
      <ol>
        <li>Read the bytes and compute SHA-256. The original content is not kept in the archive, only the hash, the score, and short excerpts.</li>
        <li>Guess a language from the extension, a shebang, a PHP open tag, or an MZ / ELF header.</li>
        <li>Compute Shannon entropy and a few structural traits: double extensions, long base64 spans, dense hex escapes, null bytes in a script.</li>
        <li>Run the {RULE_COUNT} catalog rules that apply to that language. A hit inside a comment keeps 35% of its weight.</li>
        <li>Add combination bonuses only when the supporting clues are outside comments. Obfuscation plus execution is the important one.</li>
        <li>Cap the sum at 100 and pick a verdict.</li>
      </ol>

      <h2>Entropy</h2>
      <p>Shannon entropy over the raw bytes, in bits per byte:</p>
      <pre className="formula">{`H = − Σ p(x) log2 p(x)

p(x) = (count of byte x) / (file length)
H is between 0 and 8`}</pre>
      <p>
        Plain source usually lands well below 6. A long run of compressed or encoded bytes pushes the value toward 8. Entropy is a
        clue, not a verdict. A packed installer can be legitimate. A short ransom note can be low-entropy and still score high
        because of its wording.
      </p>

      <h2>The score</h2>
      <pre className="formula">{`raw    = Σ (weight × comment factor) + combination bonuses
score  = min(100, raw)

0–${THRESHOLDS.suspicious - 1}     clean
${THRESHOLDS.suspicious}–${THRESHOLDS.malicious - 1}    suspicious
${THRESHOLDS.malicious}–100   malicious, and only if a high or critical clue is outside a comment`}</pre>
      <p>
        The model is linear and hand-weighted. It is not a trained classifier. Shipping a real malware corpus with a student project
        is a bad idea, and a neural net would hide the reason for a score. The catalog is the model. You can read every weight in the
        rule catalog.
      </p>
      <p>
        ATT&CK technique IDs on a finding are teaching labels. They point at a public technique name. They are not a full incident
        mapping.
      </p>

      <h2>Decode preview</h2>
      <p>
        If the file contains a quoted base64 literal that decodes to readable text, the report shows that text. The preview uses a
        decode, not <code>eval</code>. The hidden lab script is the example: the preview reads <code>console.log(...)</code>, and
        the engine still refuses to run it. The high score is for the pattern of hiding code, not for what the string happens to say.
      </p>

      <h2>What a verdict is not</h2>
      <ul>
        <li>Clean does not mean safe. Unknown malware with no matching strings will pass.</li>
        <li>Malicious does not mean a court-ready conclusion. It means the static clues crossed a threshold.</li>
        <li>A security write-up that merely names a tool should stay under the line. One medium-weight mention is not enough.</li>
        <li>An extortion note can score as malicious from language alone. The report says so when no encrypting code was found.</li>
      </ul>

      <h2>Archive</h2>
      <p>
        On your own machine the reports go into a SQLite database at <code>data/codesentinel.sqlite</code>. SQLite is embedded, so
        there is no separate database server to install. On a serverless host the disk does not keep files, so the browser also
        stores the reports it has seen. Set <code>MONGODB_URI</code> when you want one shared archive in the cloud.
      </p>

      <h2>Lab fixtures</h2>
      <p>
        The files in <code>public/samples</code> are synthetic. The scripted ones print a fixed message if someone runs them by
        mistake. They contain the strings the detector is supposed to notice. They are not live malware, and the repository does not
        include working shells, stealers, or encryptors.
      </p>
      <p>
        <code>npm test</code> scans those fixtures and checks the expected verdicts, including the rule that a comment-only{" "}
        <code>eval</code> stays clean.
      </p>

      <h2>Limits, said plainly</h2>
      <ul>
        <li>No dynamic analysis, no sandbox detonation, no memory dump.</li>
        <li>No reputation lookup. The app works offline after install, which also means a brand-new hash has no prior history.</li>
        <li>Packed binaries are only inspected for strings and headers. A custom packer with no known marker can hide.</li>
        <li>Rules can false-positive on teaching notes and false-negative on novel code.</li>
      </ul>
      <p>
        A next version could add a YARA-style rule file, a real disassembler for PE imports, and a trained model once a lab has a
        legal dataset. This version is the explainable baseline.
      </p>
      <p>
        Made by {AUTHOR.name} · {AUTHOR.roll}
      </p>
    </article>
  );
}
