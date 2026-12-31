// Evaluate the final draft a user sees, before any manual corrections.
const fields = {
  vendor: "Vendor name",
  invoiceNumber: "Invoice number",
  date: "Invoice date",
  tax: "Tax amount",
  total: "Total amount",
};
const keys = Object.keys(fields);

function compare(key, actual, expected) {
  const clean = (s) => String(s ?? "").trim().replace(/\s+/g, " ").toLowerCase();
  const value = clean(actual);
  if (!value) return "missing";
  if (key === "tax" || key === "total") {
    const paise = (s) => Math.round(Number(s) * 100);
    return /^\d+(\.\d{1,2})?$/.test(value) && paise(value) === paise(expected)
      ? "correct" : "wrong";
  }
  return value === clean(expected) ? "correct" : "wrong";
}

function score(ref, draft) {
  return keys.map((key) => compare(key, draft[key], ref[key]));
}

function summarize(rows) {
  const columns = keys.map((_, i) => rows.map((row) => row[i]));
  columns.push(rows.flat());
  return columns.map((values) => ({
    correct: values.filter((v) => v === "correct").length,
    missing: values.filter((v) => v === "missing").length,
    wrong: values.filter((v) => v === "wrong").length,
    n: values.length,
  }));
}

module.exports = { fields, keys, compare, score, summarize };
