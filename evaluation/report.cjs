const fs = require("node:fs");
const path = require("node:path");
const { fields, keys, summarize } = require("./score.cjs");

function report(dir, refs, method, run) {
  fs.mkdirSync(dir, { recursive: true });
  const file = (name) => path.join(dir, name);
  const write = (name, lines) =>
    fs.writeFileSync(file(name), lines.join("\n") + "\n");
  const runs = {};
  const csv = [
    [
      "field",
      "method",
      "correct",
      "missing",
      "wrong",
      "evaluated",
      "accuracy_percent",
    ],
  ];
  const labels = [...Object.values(fields), "All fields"];
  const columns = {};
  for (const name of ["local", "groq"]) {
    const source = file(name + ".json");
    const data =
      name === method
        ? run
        : fs.existsSync(source) && JSON.parse(fs.readFileSync(source, "utf8"));
    if (
      data &&
      (data.signature !== run.signature || data.engine !== run.engine)
    )
      throw Error(
        "Different extractor or references. Archive the results folder and rerun both methods.",
      );
    if (
      data &&
      (data.rows.length !== refs.length ||
        data.rows.some(
          (row) =>
            row.length !== keys.length ||
            row.some((v) => !["correct", "missing", "wrong"].includes(v)),
        ))
    )
      throw Error("Incomplete results for " + name);
    if (data) runs[name] = data;
    const stats = data ? summarize(data.rows) : [];
    columns[name] = labels.map((label, i) => {
      if (!data) {
        csv.push([label, name, "", "", "", 0, "Not run"]);
        return "Not run";
      }
      const { correct, missing, wrong, n } = stats[i];
      const percent = ((100 * correct) / n).toFixed(1);
      csv.push([label, name, correct, missing, wrong, n, percent]);
      return correct + "/" + n + " (" + percent + "%)";
    });
  }
  write(method + ".json", [JSON.stringify(run, null, 2)]);
  write(
    "accuracy.csv",
    csv.map((row) => row.join(",")),
  );
  const details = [["id", "method", ...keys]];
  for (const [name, data] of Object.entries(runs))
    refs.forEach((ref, i) => details.push([ref.id, name, ...data.rows[i]]));
  write(
    "by-invoice.csv",
    details.map((row) => row.join(",")),
  );
  const lines = [
    "# ExpenseIQ invoice extraction results",
    "",
    refs.length +
      " real GST invoices · " +
      new Set(refs.map((r) => r.vendor)).size +
      " distinct seller names · " +
      refs.length * keys.length +
      " checks per completed method",
    "",
    "| Field | Local OCR + rules | Groq vision |",
    "| --- | ---: | ---: |",
    ...labels.map(
      (label, i) =>
        "| " +
        label +
        " | " +
        columns.local[i] +
        " | " +
        columns.groq[i] +
        " |",
    ),
    "",
    "Each cell shows correct predictions divided by all expected values. Blank fields count as misses. The last row pools field checks across invoices.",
    "",
    ...Object.entries(runs).map(
      ([name, data]) =>
        "- " +
        (name === "local" ? "Local extraction" : "Groq extraction") +
        " using `" +
        data.version +
        "` matched all five fields on " +
        data.rows.filter((row) => row.every((v) => v === "correct")).length +
        " of " +
        refs.length +
        " invoices.",
    ),
    "",
    "These results cover a small pharmacy sample with repeated layouts. The five reference fields were transcribed with AI and await independent human review.",
    "",
    "[Missing and wrong counts](accuracy.csv) · [Per-invoice checks](by-invoice.csv) · [Data, scoring and reproduction](../README.md)",
  ];
  write("README.md", lines);
  return lines.join("\n");
}

module.exports = report;
