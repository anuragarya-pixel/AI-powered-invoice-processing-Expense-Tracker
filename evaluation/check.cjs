const { test } = require("node:test");
const assert = require("node:assert/strict");
const refs = require("./references.json");
const { compare, score, summarize } = require("./score.cjs");
const report = require("./report.cjs");
const fs = require("node:fs");
const path = require("node:path");
const os = require("node:os");

test("30 distinct scans and complete references", () => {
  assert.equal(refs.length, 30);
  for (const key of ["id", "sha256"])
    assert.equal(new Set(refs.map((r) => r[key])).size, 30);
  for (const r of refs) {
    assert.match(r.sha256, /^[0-9a-f]{64}$/);
    assert.equal(new Date(r.date).toISOString().slice(0, 10), r.date);
    assert.ok(r.vendor && r.invoiceNumber && +r.total > +r.tax && +r.tax > 0);
    assert.deepEqual(score(r, r), Array(5).fill("correct"));
  }
});

test("case and spacing are ignored, meaningful characters and paise count", () => {
  assert.equal(
    compare("vendor", " Aarchi   DISTRIBUTOR ", "Aarchi Distributor"),
    "correct",
  );
  assert.equal(compare("invoiceNumber", "1904", "0001904"), "wrong");
  assert.equal(compare("invoiceNumber", "T55187", "T-55187"), "wrong");
  assert.equal(compare("total", "439", "439.00"), "correct");
  assert.equal(compare("tax", "47.03", "47.04"), "wrong");
  assert.equal(compare("date", "2022-12-01", "2022-01-12"), "wrong");
});

test("blanks stay in denominator, including when zero was expected", () => {
  assert.equal(compare("tax", null, "0.00"), "missing");
  const stats = summarize([score(refs[0], {}), score(refs[0], refs[0])]);
  assert.deepEqual(stats.at(-1), { correct: 5, missing: 5, wrong: 0, n: 10 });
});

test("report pairs the same invoices, rejects partial or stale runs", (t) => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "expenseiq-"));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  const run = {
    version: "test",
    engine: "test",
    signature: "a",
    rows: refs.map((r) => score(r, r)),
  };
  report(dir, refs, "local", run);
  const csv = () => fs.readFileSync(path.join(dir, "accuracy.csv"), "utf8");
  assert.match(csv(), /Not run/);
  assert.throws(
    () => report(dir, refs, "groq", { ...run, rows: [] }),
    /Incomplete/,
  );
  assert.throws(
    () => report(dir, refs, "groq", { ...run, signature: "b" }),
    /Different/,
  );
  report(dir, refs, "groq", run);
  assert.match(csv(), /All fields,groq,150,0,0,150,100.0/);
  assert.doesNotMatch(csv(), /Not run/);
});
