import { useState, useRef } from "react";
import {
  Search,
  Download,
  ChevronLeft,
  ChevronRight,
  ArrowUpDown,
  X,
  ShieldAlert,
  Check,
  Trash2,
  PencilLine,
  CloudUpload,
  ScanLine,
  FileText,
  ArrowRight,
  Eye,
  ArrowLeft,
} from "lucide-react";
import {
  useApp,
  Table,
  Brand,
  Dialog,
  Status,
  money,
  dateLabel,
  categories,
  monthLabel,
} from "./common";
import sample from "../samples/example-invoice.pdf";

function download(rows) {
  const headers = [
    "vendor",
    "invoiceNumber",
    "date",
    "category",
    "tax",
    "total",
    "status",
    "flagged",
  ];
  function cell(v) {
    const value = String(v).replaceAll('"', '""');
    return '"' + (/^[=+@\-\t\r]/.test(value) ? "'" : "") + value + '"';
  }
  const csv = [
    headers.join(","),
    ...rows.map((row) => headers.map((k) => cell(row[k])).join(",")),
  ].join("\r\n");
  const a = document.createElement("a");
  a.href = URL.createObjectURL(
    new Blob(["\uFEFF" + csv], { type: "text/csv;charset=utf-8;" }),
  );
  a.download = "expenseiq.csv";
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}
export function Records() {
  const { data, filters, setFilters } = useApp();
  const [page, setPage] = useState(0);
  function change(values, replace = false) {
    setPage(0);
    setFilters({ ...(!replace ? filters : {}), ...values });
  }
  const {
    search = "",
    month = "",
    category = "",
    status = "",
    flagged = false,
    active,
    vendor,
    order = "Newest first",
  } = filters;
  const list = data.expenses.filter(
    (r) =>
      (!vendor || r.vendor === vendor) &&
      (!active || r.status !== "Rejected") &&
      (!month || r.date.startsWith(month)) &&
      (!category || r.category === category) &&
      (!status || r.status === status) &&
      (!flagged || r.flagged) &&
      (r.vendor + " " + r.invoiceNumber)
        .toLowerCase()
        .includes(search.trim().toLowerCase()),
  );
  if (order === "Oldest first") list.reverse();
  if (order === "Highest amount") list.sort((a, b) => b.total - a.total);
  if (order === "Lowest amount") list.sort((a, b) => a.total - b.total);
  const pages = Math.ceil(list.length / 10),
    p = Math.min(page, Math.max(0, pages - 1));
  return (
    <section className="panel table records">
      <div className="filters">
        <label className="search">
          <Search size={17} />
          <input
            aria-label="Search expenses"
            placeholder="Search vendor or invoice…"
            value={search}
            onChange={(e) => change({ search: e.target.value })}
          />
        </label>
        <select
          aria-label="Filter month"
          value={month}
          onChange={(e) => change({ month: e.target.value })}
        >
          <option value="">All months</option>
          {[
            ...new Set([
              month,
              ...data.expenses.map((r) => r.date.slice(0, 7)),
            ]),
          ]
            .filter(Boolean)
            .sort()
            .reverse()
            .map((m) => (
              <option key={m} value={m}>
                {monthLabel(m)}
              </option>
            ))}
        </select>
        <select
          aria-label="Filter category"
          value={category}
          onChange={(e) => change({ category: e.target.value })}
        >
          <option value="">All categories</option>
          {Object.keys(categories).map((k) => (
            <option key={k}>{k}</option>
          ))}
        </select>
        <select
          aria-label="Filter status"
          value={active ? "Active" : status}
          onChange={(e) =>
            change({
              active: e.target.value === "Active",
              status: e.target.value === "Active" ? "" : e.target.value,
            })
          }
        >
          <option value="">All statuses</option>
          <option value="Active">Excl. rejected</option>
          {data.analytics.statuses.map((s) => (
            <option key={s.label}>{s.label}</option>
          ))}
        </select>
        <button
          className={"btn " + (flagged ? "marked" : "")}
          onClick={() => change({ flagged: !flagged })}
          aria-pressed={flagged}
        >
          <ShieldAlert size={16} />
          Flagged
        </button>
        {vendor && (
          <button className="btn" onClick={() => change({ vendor: "" })}>
            {vendor}
            <X size={15} />
          </button>
        )}
        <button className="link" onClick={() => change({}, true)}>
          Clear all
        </button>
      </div>
      <div className="row">
        <b>{list.length} invoices</b>
        <div className="flex">
          <ArrowUpDown size={14} />
          <select
            className="plain"
            aria-label="Sort invoices"
            value={order}
            onChange={(e) => change({ order: e.target.value })}
          >
            {[
              "Newest first",
              "Oldest first",
              "Highest amount",
              "Lowest amount",
            ].map((o) => (
              <option key={o}>{o}</option>
            ))}
          </select>
          <button
            className="link"
            disabled={!list.length}
            onClick={() => download(list)}
          >
            <Download size={16} />
            CSV
          </button>
        </div>
      </div>
      <Table rows={list.slice(p * 10, p * 10 + 10)} />
      {pages > 0 && (
        <div className="row pager">
          <small>
            Page {p + 1} of {pages}
          </small>
          <div className="flex">
            <button
              className="icon"
              aria-label="Previous page"
              onClick={() => setPage(p - 1)}
              disabled={p === 0}
            >
              <ChevronLeft />
            </button>
            <button
              className="icon"
              aria-label="Next page"
              disabled={p + 1 >= pages}
              onClick={() => setPage(p + 1)}
            >
              <ChevronRight />
            </button>
          </div>
        </div>
      )}
    </section>
  );
}
function FlagNote({ limit, total }) {
  return total > limit ? (
    <div className="warn">
      <ShieldAlert size={19} />
      Over the {money(limit)} limit by {money(total - limit)}. This invoice will
      be flagged.
    </div>
  ) : null;
}
export function Review({ row }) {
  const { busy, save, setModal } = useApp();
  const [confirm, setConfirm] = useState(false);
  const path = "/expenses/" + row.id;
  return (
    <Dialog title={confirm ? "Delete this invoice?" : "Invoice details"}>
      <div className="invoice-head">
        <Brand name={row.vendor} />
        <div>
          <h3>{row.vendor}</h3>
          <small>{row.invoiceNumber}</small>
        </div>
        <Status value={row.status} />
      </div>
      {confirm ? (
        <>
          <p>This permanently removes {money(row.total)} from your records.</p>
          <div className="end">
            <button className="btn" onClick={() => setConfirm(false)}>
              Cancel
            </button>
            <button
              className="btn danger"
              disabled={busy}
              onClick={() => save(path, "DELETE", null, "Invoice deleted")}
            >
              Delete invoice
            </button>
          </div>
        </>
      ) : (
        <>
          <dl>
            {Object.entries({
              "Invoice date": dateLabel(row.date),
              Category: row.category,
              "Included tax": money(row.tax),
              "Total amount": money(row.total),
            }).map(([k, v]) => (
              <div key={k} className="row">
                <dt>{k}</dt>
                <dd>{v}</dd>
              </div>
            ))}
          </dl>
          <FlagNote limit={row.limit} total={row.total} />
          <label className="field">
            Review status
            <select
              value={row.status}
              disabled={busy}
              onChange={(e) =>
                save(
                  path + "/status",
                  "PATCH",
                  { status: e.target.value },
                  "Review status updated",
                )
              }
            >
              {["Pending", "Approved", "Rejected"].map((s) => (
                <option key={s}>{s}</option>
              ))}
            </select>
          </label>
          <div className="row">
            <button
              className="link red"
              disabled={busy}
              onClick={() => setConfirm(true)}
            >
              <Trash2 size={16} />
              Delete
            </button>
            <button
              className="btn"
              disabled={busy}
              onClick={() => setModal({ type: "edit", row })}
            >
              <PencilLine size={16} />
              Edit invoice
            </button>
          </div>
        </>
      )}
    </Dialog>
  );
}
export function Fields({ initial, back }) {
  const { busy, save, data } = useApp();
  const [form, setForm] = useState(
    initial || {
      vendor: "",
      invoiceNumber: "",
      date: data.info.today,
      category: "",
      tax: "0",
      total: "",
    },
  );
  const set = (k) => ({
    value: form[k],
    required: true,
    onChange: (e) => setForm({ ...form, [k]: e.target.value }),
  });
  const limit = data.policies.find((p) => p.category === form.category)?.limit;
  const edit = !!form.id;
  return (
    <form
      className="fields"
      onSubmit={(e) => {
        e.preventDefault();
        save(
          edit ? "/expenses/" + form.id : "/expenses",
          edit ? "PUT" : "POST",
          form,
          edit ? "Saved and returned to pending" : "Invoice saved for review",
          !edit,
        );
      }}
    >
      <label className="field wide">
        Vendor name
        <input
          maxLength="120"
          placeholder="e.g. Copper Kettle"
          {...set("vendor")}
        />
      </label>
      <label className="field">
        Invoice number
        <input maxLength="70" placeholder="CK-2048" {...set("invoiceNumber")} />
      </label>
      <label className="field">
        Invoice date
        <input type="date" min="1900-01-01" max="2099-12-31" {...set("date")} />
      </label>
      <label className="field wide">
        Category
        <select {...set("category")}>
          <option value="">Choose category</option>
          {Object.keys(categories).map((k) => (
            <option key={k}>{k}</option>
          ))}
        </select>
      </label>
      <label className="field">
        Tax included (₹)
        <input
          type="number"
          min="0"
          step="0.01"
          placeholder="0.00"
          {...set("tax")}
        />
      </label>
      <label className="field">
        Total amount (₹)
        <input
          type="number"
          min="0.01"
          step="0.01"
          placeholder="0.00"
          {...set("total")}
        />
      </label>
      <div className="wide">
        {limit && Number(form.total) > limit ? (
          <FlagNote limit={limit} total={Number(form.total)} />
        ) : (
          <small>
            {edit
              ? "Edits return this expense to pending."
              : "New expenses start as pending."}
            {limit ? " Limit per invoice is " + money(limit) + "." : ""}
          </small>
        )}
      </div>
      <div className="row wide">
        <button type="button" className="link" onClick={back} disabled={busy}>
          <ArrowLeft size={16} />
          Back
        </button>
        <button className="btn primary" disabled={busy}>
          <Check size={16} />
          {edit ? "Save changes" : "Save expense"}
        </button>
      </div>
    </form>
  );
}
export function Upload() {
  const {
    data: { info },
    call,
    run,
    busy,
    notify,
  } = useApp();
  const input = useRef();
  const [file, setFile] = useState(null),
    [drag, setDrag] = useState(false),
    [mode, setMode] = useState(info.provider ? "ai" : "local"),
    [result, setResult] = useState(null);
  function choose(f) {
    if (!f) return;
    if (
      !["application/pdf", "image/jpeg", "image/png"].includes(f.type) ||
      f.size > 5242880
    )
      return notify("Choose a PDF, PNG or JPG up to 5 MB.", true);
    const reader = new FileReader();
    reader.onload = () =>
      setFile({ url: reader.result, type: f.type, name: f.name });
    reader.readAsDataURL(f);
  }
  function read() {
    run(async () => {
      const r = await call("/invoices/extract", "POST", {
        type: file.type,
        data: file.url.split(",")[1],
        mode,
      });
      setResult(r);
    });
  }
  return (
    <div className="upload-layout">
      <section className="panel upload">
        <div className="row">
          <h2>Invoice document</h2>
          {file && (
            <button
              className="link"
              disabled={busy}
              onClick={() => {
                setFile(null);
                setResult(null);
              }}
            >
              Remove <X size={15} />
            </button>
          )}
        </div>
        <input
          ref={input}
          type="file"
          hidden
          accept=".pdf,.png,.jpg,.jpeg"
          onChange={(e) => {
            choose(e.target.files[0]);
            e.target.value = "";
          }}
        />
        {!file ? (
          <button
            className={"drop " + (drag ? "drag" : "")}
            onDragOver={(e) => {
              e.preventDefault();
              setDrag(true);
            }}
            onDragLeave={() => setDrag(false)}
            onDrop={(e) => {
              e.preventDefault();
              setDrag(false);
              choose(e.dataTransfer.files[0]);
            }}
            onClick={() => input.current.click()}
          >
            <span className="bigicon">
              <CloudUpload />
            </span>
            <b>Drop your receipt here</b>
            <span>PDF, JPG or PNG · Up to 5 MB · 1–3 pages</span>
            <strong className="btn">Browse files</strong>
          </button>
        ) : (
          <>
            <div className="file-name">
              <FileText size={18} />
              {file.name}
            </div>
            {file.type === "application/pdf" ? (
              <PDFPreview file={file} pages={result?.previews} />
            ) : (
              <img className="preview" alt="Uploaded invoice" src={file.url} />
            )}
          </>
        )}
        {!file && (
          <button
            className="sample"
            onClick={() => {
              setFile({
                url: sample,
                name: "example-invoice.pdf",
                type: "application/pdf",
              });
              setMode("local");
            }}
          >
            <FileText size={20} />
            <span>
              Try a sample invoice<small>Copper Kettle · PDF</small>
            </span>
            <ArrowRight size={17} />
          </button>
        )}
      </section>
      <section className="panel upload">
        <h2>{result ? "Verify invoice details" : "Extract details"}</h2>
        {result ? (
          <>
            {result.source && (
              <p className="success">
                <Eye size={17} />
                {result.source} draft · Check all fields before saving.
              </p>
            )}
            {result.notice && <p className="warn">{result.notice}</p>}
            <Fields initial={result.draft} back={() => setResult(null)} />
          </>
        ) : (
          <>
            <p>
              Read the document, then check the details before saving it to your
              records.
            </p>
            {info.provider && (
              <label className="radio">
                <input
                  type="radio"
                  checked={mode === "ai"}
                  onChange={() => setMode("ai")}
                />
                <span>
                  {info.provider} AI
                  <small>
                    Send invoice images to {info.provider} for extraction.
                  </small>
                </span>
              </label>
            )}
            <label className="radio">
              <input
                type="radio"
                checked={mode === "local"}
                onChange={() => setMode("local")}
              />
              <span>
                Local reader
                <small>
                  Reads text and common invoice labels on the app server. No AI
                  key required.
                </small>
              </span>
            </label>
            {!info.provider && (
              <p className="muted">
                AI extraction is available to the owner with a configured Groq
                or Gemini key.
              </p>
            )}
            <button
              className="btn primary full"
              disabled={!file || busy}
              onClick={read}
            >
              <ScanLine size={18} />
              {busy ? "Reading invoice…" : "Extract details"}
            </button>
            <button
              className="btn full"
              disabled={busy}
              onClick={() => setResult({})}
            >
              <PencilLine size={16} />
              Enter manually
            </button>
            <small>
              Use sample or redacted invoices for the demo. Only verified fields
              are added to your records.
            </small>
          </>
        )}
      </section>
    </div>
  );
}
function PDFPreview({ file, pages }) {
  const [page, setPage] = useState(0);
  const url = useRef(null);
  const [source, setSource] = useState("");
  const attach = useRef((el) => {
    if (!el) {
      if (url.current) URL.revokeObjectURL(url.current);
      return;
    }
    const bytes = Uint8Array.from(atob(file.url.split(",")[1]), (x) =>
      x.charCodeAt(0),
    );
    url.current = URL.createObjectURL(
      new Blob([bytes], { type: "application/pdf" }),
    );
    setSource(url.current);
  });
  return (
    <div ref={attach.current}>
      {source && (
        <>
          {pages?.length ? (
            <>
              <img
                src={"data:image/jpeg;base64," + pages[page]}
                alt="Invoice page"
                className="preview"
              />
              {pages.length > 1 && (
                <div className="row">
                  <button
                    className="icon"
                    aria-label="Previous PDF page"
                    disabled={!page}
                    onClick={() => setPage(page - 1)}
                  >
                    <ChevronLeft />
                  </button>
                  <small>
                    Page {page + 1} of {pages.length}
                  </small>
                  <button
                    className="icon"
                    aria-label="Next PDF page"
                    disabled={page === pages.length - 1}
                    onClick={() => setPage(page + 1)}
                  >
                    <ChevronRight />
                  </button>
                </div>
              )}
            </>
          ) : (
            <object
              data={source + "#toolbar=0&view=FitH"}
              type="application/pdf"
              className="preview"
            >
              <p>Open the PDF to view it in your browser.</p>
            </object>
          )}
          <a className="link" href={source} target="_blank" rel="noreferrer">
            Open PDF in a new tab
          </a>
        </>
      )}
    </div>
  );
}
