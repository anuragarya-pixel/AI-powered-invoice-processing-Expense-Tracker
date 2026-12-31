const fs = require("node:fs");
const path = require("node:path");
const { createHash } = require("node:crypto");
const { execFileSync } = require("node:child_process");
const { extract } = require("../server/ai");
const { score, keys } = require("./score.cjs");
const refs = require("./references.json");

const revision = "f839f1440dbc4ac688d93730a81c1d4d27494c78";
const base =
  "https://huggingface.co/datasets/rajdeepsingh67/indian-pharmacy-invoices/resolve/" +
  revision +
  "/images/";
const cache = path.resolve(__dirname, "../uploads/expenseiq-eval");
const results = path.join(__dirname, "results");
const hash = (data) => createHash("sha256").update(data).digest("hex");
const read = (file) => fs.readFileSync(file, "utf8");
const signature = hash(
  JSON.stringify(refs) +
    read(require.resolve("./score.cjs")).replaceAll("\r", ""),
);
const engine = hash(
  ["ai.js", "reader.py", "domain.js"]
    .map((file) =>
      read(path.join(__dirname, "../server", file)).replaceAll("\r", ""),
    )
    .join("\n"),
);

async function getImage(ref) {
  const name = ref.id + ".jpg";
  const file = path.join(cache, name);
  if (fs.existsSync(file)) {
    const data = fs.readFileSync(file);
    if (hash(data) === ref.sha256) return data;
  }
  const response = await fetch(base + name, {
    signal: AbortSignal.timeout(60000),
  });
  if (!response.ok)
    throw Error(
      "Download failed for " + name + " (HTTP " + response.status + ")",
    );
  const data = Buffer.from(await response.arrayBuffer());
  if (hash(data) !== ref.sha256)
    throw Error("Image checksum failed for " + name);
  fs.writeFileSync(file, data);
  return data;
}

function tesseractVersion() {
  try {
    const run = (arg) => execFileSync("tesseract", [arg], { encoding: "utf8" });
    if (/^eng\s*$/m.test(run("--list-langs")))
      return run("--version").split(/\r?\n/)[0];
  } catch {}
  throw Error(
    "Install Tesseract with English data and add it to PATH. Run tesseract --list-langs to check.",
  );
}

async function main() {
  const args = process.argv.slice(2);
  if (
    args.some(
      (a) => !["--groq", "--one", "--download", "--resume"].includes(a),
    ) ||
    (args.includes("--download") && args.includes("--groq"))
  )
    throw Error(
      "Usage: node evaluation/run.cjs [--groq | --download] [--one] [--resume]",
    );
  const ai = args.includes("--groq");
  const one = args.includes("--one");
  const download = args.includes("--download");
  const env = {
    AI_PROVIDER: "groq",
    GROQ_API_KEY: process.env.GROQ_API_KEY,
    GROQ_MODEL: process.env.GROQ_MODEL || "qwen/qwen3.8-27b",
  };
  if (ai && !env.GROQ_API_KEY?.trim())
    throw Error("Set GROQ_API_KEY in your local .env first.");
  if (ai && !/^[a-zA-Z0-9][a-zA-Z0-9._:/-]*$/.test(env.GROQ_MODEL))
    throw Error("Invalid model name.");
  const method = ai ? "groq" : "local";
  const version = download ? "" : ai ? env.GROQ_MODEL : tesseractVersion();
  const runId = hash([engine, version, signature].join("|")).slice(0, 16);
  fs.mkdirSync(cache, { recursive: true });
  const otherFile = path.join(results, ai ? "local.json" : "groq.json");
  if (!one && !download && fs.existsSync(otherFile)) {
    const other = JSON.parse(read(otherFile));
    if (other.engine !== engine || other.signature !== signature)
      throw Error(
        "Archive the old results folder before comparing a new extractor or reference set.",
      );
  }
  const rows = [];
  for (const ref of one ? refs.slice(0, 1) : refs) {
    if (!/^(bill|hold)-\d\d$/.test(ref.id)) throw Error("Invalid reference ID");
    console.log(download ? "download" : method, ref.id);
    const buffer = await getImage(ref);
    if (download) continue;
    const file = path.join(
      cache,
      method + "-" + runId + "-" + ref.id + ".json",
    );
    // Reuse successful API responses after an interruption. Local OCR resumes only on request.
    let draft;
    if ((ai || args.includes("--resume")) && fs.existsSync(file)) {
      draft = JSON.parse(read(file));
    } else {
      const result = await extract({ buffer, mimetype: "image/jpeg" }, ai, env);
      draft = result.draft;
      fs.writeFileSync(file, JSON.stringify(draft, null, 2));
    }
    const row = score(ref, draft);
    rows.push(row);
    if (one) console.table(Object.fromEntries(keys.map((k, i) => [k, row[i]])));
  }
  if (one || download) return;
  const report = require("./report.cjs");
  console.log(
    report(results, refs, method, { version, engine, signature, rows }),
  );
}

main().catch((error) => {
  console.error(error.message);
  console.error(
    "No new complete result. Resolve the error and rerun the command.",
  );
  process.exitCode = 1;
});
