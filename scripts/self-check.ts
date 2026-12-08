import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { analyzeFile } from "../src/lib/engine/analyze";
import { SAMPLES } from "../src/lib/samples";
import { openSqliteAt } from "../src/lib/store";

const root = path.join(__dirname, "..");

function scanSample(fileName: string) {
  const bytes = fs.readFileSync(path.join(root, "public", "samples", fileName));
  return analyzeFile({
    id: `check_${fileName}`,
    fileName,
    bytes,
    scannedAt: "2026-01-01T00:00:00.000Z",
  });
}

for (const sample of SAMPLES) {
  const report = scanSample(sample.file);
  const ruleIds = report.findings.map((finding) => finding.ruleId).join(", ");
  console.log(
    `${sample.file.padEnd(22)} ${report.verdict.padEnd(11)} ${String(report.score).padStart(3)}  ${ruleIds}`,
  );
  assert.equal(report.verdict, sample.expect, `${sample.file} should be ${sample.expect}`);
}

const clean = scanSample("clean-utils.js");
assert.equal(clean.findings.length, 0, "clean utility should have no findings");
assert.ok(clean.entropy > 0 && clean.entropy < 6.2, `unexpected entropy ${clean.entropy}`);

const hidden = scanSample("obfuscated-lab.js");
assert.ok(hidden.decodedPreviews.some((item) => item.preview.includes("console.log")));
assert.ok(hidden.findings.some((finding) => finding.ruleId === "COMBO-OBF-EXEC"));

const php = scanSample("lab-loader.php");
assert.ok(php.decodedPreviews.some((item) => item.preview.includes("echo")));

const commentOnly = analyzeFile({
  id: "check_comment",
  fileName: "notes.js",
  bytes: Buffer.from('// eval(atob("Y29uc29sZS5sb2coImhpIik="))\nfunction add(a, b) { return a + b; }\n'),
  scannedAt: "2026-01-01T00:00:00.000Z",
});
assert.equal(commentOnly.verdict, "clean");
assert.ok(commentOnly.findings.length > 0, "comment matches should still be listed");
assert.ok(commentOnly.findings.every((finding) => finding.inComment));
assert.ok(commentOnly.score < hidden.score);

async function checkArchive() {
  const dbPath = path.join(os.tmpdir(), `codesentinel-check-${Date.now()}.sqlite`);
  const archive = await openSqliteAt(dbPath, true);
  await archive.save(clean);
  const listed = await archive.list();
  assert.equal(listed.length, 1);
  assert.equal(listed[0]?.sha256, clean.sha256);
  const loaded = await archive.get(clean.id);
  assert.equal(loaded?.fileName, clean.fileName);
  await archive.remove(clean.id);
  assert.equal((await archive.list()).length, 0);
  fs.rmSync(dbPath, { force: true });
}

checkArchive()
  .then(() => {
    console.log("\nAll checks passed.");
  })
  .catch((error: unknown) => {
    console.error(error);
    process.exit(1);
  });
