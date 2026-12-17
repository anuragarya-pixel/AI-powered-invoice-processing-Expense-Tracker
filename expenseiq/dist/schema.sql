CREATE TABLE IF NOT EXISTS expenseiq_policies (
  id INTEGER PRIMARY KEY,
  category TEXT NOT NULL UNIQUE,
  limit_paise BIGINT NOT NULL CHECK (limit_paise > 0)
);
CREATE TABLE IF NOT EXISTS expenseiq_expenses (
  id INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  vendor TEXT NOT NULL,
  invoice_number TEXT NOT NULL,
  vendor_key TEXT NOT NULL,
  invoice_key TEXT NOT NULL,
  invoice_date DATE NOT NULL,
  category TEXT NOT NULL REFERENCES expenseiq_policies(category),
  tax_paise BIGINT NOT NULL CHECK (tax_paise >= 0),
  total_paise BIGINT NOT NULL CHECK (total_paise > 0 AND tax_paise <= total_paise),
  status TEXT NOT NULL DEFAULT 'Pending' CHECK (status IN ('Pending','Approved','Rejected')),
  UNIQUE(vendor_key, invoice_key)
);
CREATE INDEX IF NOT EXISTS expenseiq_by_date ON expenseiq_expenses(invoice_date DESC, id DESC);

