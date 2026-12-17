const { readFileSync } = require("node:fs");
const { join } = require("node:path");
const { Pool } = require("pg");
const {
  limits,
  validate,
  today,
  shift,
  check,
  statuses,
  validDate,
  monthOf,
} = require("./domain");
const schema = readFileSync(join(__dirname, "schema.sql"), "utf8");

async function postgres(url) {
  const pool = new Pool({
    connectionString: url,
    max: 4,
    connectionTimeoutMillis: 8000,
    statement_timeout: 15000,
  });
  pool.on("error", (e) => console.error("Database connection closed:", e.code));
  const query = async (sql, params = []) =>
    (await pool.query(sql, params)).rows;
  try {
    await pool.query(schema);
    for (const [i, [name, limit]] of Object.entries(limits).entries())
      await query(
        "INSERT INTO expenseiq_policies VALUES ($1,$2,$3) ON CONFLICT DO NOTHING",
        [i + 1, name, limit * 100],
      );
    return { query, close: () => pool.end() };
  } catch (e) {
    await pool.end();
    throw e;
  }
}

// Demo sessions share the SQL queries but never open a production connection.
function demo() {
  const { DatabaseSync } = require("node:sqlite");
  const db = new DatabaseSync(":memory:");
  db.exec(
    schema.replace(
      "INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY",
      "INTEGER PRIMARY KEY AUTOINCREMENT",
    ),
  );
  const query = (sql, params = []) => {
    const ordered = [];
    const stmt = db.prepare(
      sql.replace(/\$(\d+)/g, (_, i) => {
        ordered.push(params[Number(i) - 1]);
        return "?";
      }),
    );
    return stmt.all(...ordered);
  };
  Object.entries(limits).forEach(([name, limit], i) =>
    query("INSERT INTO expenseiq_policies VALUES ($1,$2,$3)", [
      i + 1,
      name,
      limit * 100,
    ]),
  );
  seed(query);
  return { query, close: () => db.close() };
}
const insert = `INSERT INTO expenseiq_expenses(vendor,invoice_number,vendor_key,invoice_key,invoice_date,category,tax_paise,total_paise)
  VALUES ($1,$2,$3,$4,$5,$6,$7,$8) RETURNING id`;
function seed(query) {
  const current = today().slice(0, 7);
  const sample = [
    ["Amazon Business", "Office supplies", 4250],
    ["MakeMyTrip", "Travel", 12500],
    ["Figma", "Software", 2360],
    ["Uber", "Travel", 850],
    ["Swiggy", "Food", 760],
    ["Taj Hotels", "Accommodation", 8950],
    ["Adobe", "Software", 6420],
    ["Zomato", "Food", 1800],
    ["IndiGo", "Travel", 8160],
    ["WeWork", "Other", 1740],
    ["Notion", "Software", 4650],
    ["OYO Rooms", "Accommodation", 7120],
    ["IRCTC", "Travel", 1520],
    ["Blinkit", "Office supplies", 1796],
    ["Blue Tokai", "Food", 460],
    ["Dropbox", "Software", 920],
  ];
  const factors = [0.41, 0.68, 0.53, 0.86, 0.77, 1];
  for (let m = 0; m < 6; m++) {
    const month = shift(current, m - 5),
      day = m === 5 ? Number(today().slice(-2)) : 28;
    for (let i = 47; i >= 0; i--) {
      const [vendor, category, amount] = sample[i % 16];
      const total = Math.round(
        factors[m] *
          (i < 16 ? amount : Math.min(2800, amount) * (i < 32 ? 0.48 : 0.3)),
      );
      const date =
        month +
        "-" +
        String(Math.max(1, day - Math.floor((i * day) / 48))).padStart(2, "0");
      const invoiceNumber = `INV-${month.replace("-", "")}-${1048 - i}`;
      const status = [1, 3, 5, 12, 19, 23, 29].includes(i)
        ? "Pending"
        : [7, 16, 33, 41].includes(i)
          ? "Rejected"
          : "Approved";
      const [{ id }] = query(
        insert,
        validate({
          vendor,
          invoiceNumber,
          date,
          category,
          tax: Math.floor(total * 0.1),
          total,
        }),
      );
      query("UPDATE expenseiq_expenses SET status=$1 WHERE id=$2", [
        status,
        id,
      ]);
    }
  }
}
const from =
  " FROM expenseiq_expenses e JOIN expenseiq_policies p ON p.category=e.category ";
const over = "e.total_paise>p.limit_paise";
async function records(db, q = {}, id) {
  const args = [],
    where = [];
  function filter(sql, value) {
    args.push(value);
    where.push(sql.replaceAll("?", "$" + args.length));
  }
  if (id) filter("e.id=?", id);
  if (q.month) {
    const m = monthOf(q.month);
    filter("e.invoice_date>=?", m + "-01");
    filter("e.invoice_date<?", shift(m, 1) + "-01");
  }
  for (const name of ["from", "to"]) {
    if (q[name]) {
      check(validDate(q[name]), "Invalid date filter.");
      filter(
        name === "from" ? "e.invoice_date>=?" : "e.invoice_date<=?",
        q[name],
      );
    }
  }
  if (q.status) {
    check(statuses.includes(q.status), "Invalid status.");
    filter("e.status=?", q.status);
  }
  if (q.category) {
    check(Object.hasOwn(limits, q.category), "Invalid category.");
    filter("e.category=?", q.category);
  }
  if (q.flagged === "true") where.push(over);
  if (q.search) {
    check(
      typeof q.search === "string" && q.search.length <= 120,
      "Invalid search.",
    );
    filter(
      `(lower(e.vendor) LIKE ? ESCAPE '!' OR lower(e.invoice_number) LIKE ? ESCAPE '!')`,
      "%" + q.search.toLowerCase().replace(/[!%_]/g, "!$&") + "%",
    );
  }
  const rows = await db.query(
    `SELECT e.*,CAST(e.invoice_date AS TEXT) AS day,p.limit_paise` +
      from +
      (where.length ? " WHERE " + where.join(" AND ") : "") +
      " ORDER BY e.invoice_date DESC,e.id DESC",
    args,
  );
  return rows.map((r) => ({
    id: r.id,
    vendor: r.vendor,
    invoiceNumber: r.invoice_number,
    date: r.day,
    category: r.category,
    tax: r.tax_paise / 100,
    total: r.total_paise / 100,
    status: r.status,
    limit: r.limit_paise / 100,
    flagged: Number(r.total_paise) > Number(r.limit_paise),
  }));
}
async function policies(db) {
  return (await db.query("SELECT * FROM expenseiq_policies ORDER BY id")).map(
    (r) => ({ id: r.id, category: r.category, limit: r.limit_paise / 100 }),
  );
}
async function analytics(db, month) {
  const start = month + "-01",
    end = shift(month, 1) + "-01";
  const period = " WHERE e.invoice_date >= $1 AND e.invoice_date < $2";
  const monthQuery = (sql) => db.query(sql, [start, end]);
  const spend = `CASE WHEN e.status <> 'Rejected' THEN e.total_paise ELSE 0 END`;
  const [summary] =
    await monthQuery(`SELECT COUNT(*) AS invoices, SUM(${spend}) AS total,
    SUM(CASE WHEN ${over} THEN 1 ELSE 0 END) AS flagged,
    SUM(CASE WHEN e.status='Pending' THEN e.total_paise ELSE 0 END) AS pending
    ${from} ${period}`);
  const series = await db.query(
    `SELECT substr(CAST(e.invoice_date AS TEXT),1,7) AS month, SUM(${spend}) AS total,
    COUNT(*) AS count ${from} ${period} GROUP BY 1 ORDER BY 1`,
    [shift(month, -5) + "-01", end],
  );
  const monthly = Array.from({ length: 6 }, (_, i) => {
    const key = shift(month, i - 5),
      row = series.find((r) => r.month === key);
    return {
      month: key,
      total: (row?.total || 0) / 100,
      count: Number(row?.count || 0),
    };
  });
  const by = async (field, tail = "") =>
    (
      await monthQuery(`SELECT ${field} AS label, SUM(e.total_paise) AS total, COUNT(*) AS count
   ${from} ${period} ${tail} GROUP BY 1 ORDER BY 2 DESC,1`)
    ).map((r) => ({
      label: r.label,
      total: r.total / 100,
      count: Number(r.count),
    }));
  const active = "AND e.status<>'Rejected'";
  const status = await by("e.status");
  return {
    month,
    total: (summary.total || 0) / 100,
    invoices: Number(summary.invoices),
    flagged: Number(summary.flagged || 0),
    pendingAmount: (summary.pending || 0) / 100,
    monthly,
    categories: await by("e.category", active),
    vendors: (await by("e.vendor", active)).slice(0, 5),
    statuses: statuses.map(
      (label) =>
        status.find((s) => s.label === label) || { label, count: 0, total: 0 },
    ),
  };
}
module.exports = { postgres, demo, records, insert, policies, analytics };
