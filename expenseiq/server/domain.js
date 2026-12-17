const limits = {
  Travel: 10000,
  Software: 6000,
  Food: 1500,
  Accommodation: 8500,
  "Office supplies": 5000,
  Other: 3000,
};
const statuses = ["Pending", "Approved", "Rejected"];
class Problem extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}
function check(valid, message, code = 400) {
  if (!valid) throw new Problem(code, message);
}
function text(value, label, maximum = 120) {
  check(
    typeof value === "string" &&
      value.trim() &&
      value.trim().length <= maximum &&
      !/[\u0000-\u001f]/.test(value),
    `Enter a valid ${label} (up to ${maximum} characters).`,
  );
  return value.trim().replace(/\s+/g, " ");
}
function key(value) {
  return value.normalize("NFKC").toLowerCase().replace(/\s/g, "");
}
function paise(value, zero = false) {
  check(
    ["string", "number"].includes(typeof value) &&
      /^\d{1,9}(\.\d{1,2})?$/.test(value),
    "Enter an INR amount with up to two decimal places and nine whole digits.",
  );
  const [rs, part = ""] = String(value).split(".");
  const n = Number(rs) * 100 + Number(part.padEnd(2, "0"));
  check(zero || n > 0, "Amount must be greater than zero.");
  return n;
}
function validDate(v) {
  return (
    typeof v === "string" &&
    /^(19|20)\d\d-\d\d-\d\d$/.test(v) &&
    Number.isFinite(Date.parse(v)) &&
    new Date(v).toISOString().startsWith(v)
  );
}
function validate(v) {
  const vendor = text(v?.vendor, "vendor"),
    invoiceNumber = text(v.invoiceNumber, "invoice number", 70);
  check(validDate(v.date), "Use a valid invoice date between 1900 and 2099.");
  check(
    typeof v.category === "string" && Object.hasOwn(limits, v.category),
    "Select an expense category.",
  );
  const total = paise(v.total),
    tax = paise(v.tax, true);
  check(total >= tax, "Tax cannot exceed the total.");
  return [
    vendor,
    invoiceNumber,
    key(vendor),
    key(invoiceNumber),
    v.date,
    v.category,
    tax,
    total,
  ];
}
function today() {
  return new Date(Date.now() + 19800000).toISOString().slice(0, 10);
}
function shift(month, n) {
  const d = new Date(month + "-01T00:00:00Z");
  d.setUTCMonth(d.getUTCMonth() + n);
  return d.toISOString().slice(0, 7);
}
function monthOf(v = today().slice(0, 7)) {
  check(
    typeof v === "string" && validDate(v + "-01"),
    "Choose a valid month (YYYY-MM).",
  );
  return v;
}
module.exports = {
  limits,
  statuses,
  Problem,
  check,
  text,
  paise,
  validDate,
  validate,
  today,
  shift,
  monthOf,
};
