import { useState, useEffect, useRef } from "react";
import { createRoot } from "react-dom/client";
import {
  LayoutDashboard,
  FileUp,
  ReceiptText,
  ShieldCheck,
  Sparkles,
  ChevronDown,
  CalendarDays,
  Plus,
  ArrowUpRight,
  Menu,
  X,
  ChevronLeft,
  ChevronRight,
  ChevronsUpDown,
  CheckCircle2,
  CircleAlert,
  ArrowRight,
  KeyRound,
} from "lucide-react";
import { Workspace, monthLabel, Dialog, useApp } from "./common";
import { connection } from "./transport";
import { Dashboard } from "./dashboard";
import { Records, Upload, Review, Fields } from "./expenses";
import { Policies, Limit, Account, Assistant } from "./settings";
import style from "./style.css";
import dm from "@fontsource-variable/dm-sans/files/dm-sans-latin-wght-normal.woff2";
import manrope from "@fontsource-variable/manrope/files/manrope-latin-wght-normal.woff2";

const pages = [
  ["Dashboard", LayoutDashboard, "An overview of your spending and reviews."],
  [
    "Upload invoice",
    FileUp,
    "Upload a document or enter the details manually.",
  ],
  ["Expense records", ReceiptText, "Search, edit and review your invoices."],
  ["Expense policies", ShieldCheck, "Set a spending limit for each category."],
];
function Logo() {
  return (
    <span className="logo">
      <svg
        width="34"
        height="34"
        viewBox="0 0 36 36"
        fill="none"
        aria-hidden="true"
      >
        <rect width="36" height="36" rx="11" fill="#08775f" />
        <path d="M7 13 18 7l11 6-11 6z" fill="#bdffdc" />
        <path
          d="m7 18 11 6 11-6M7 23l11 6 11-6"
          stroke="white"
          strokeWidth="2.5"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
      Expense<span>IQ</span>
    </span>
  );
}
function MonthPicker() {
  const { data, selectMonth, busy } = useApp();
  const month = data.analytics.month;
  const [year, setYear] = useState(+month.slice(0, 4)),
    [open, setOpen] = useState(false);
  const ref = useRef();
  useEffect(() => {
    function hide(e) {
      if (!e.composedPath().includes(ref.current) || e.key === "Escape")
        setOpen(false);
    }
    document.addEventListener("pointerdown", hide);
    document.addEventListener("keydown", hide);
    return () => {
      document.removeEventListener("pointerdown", hide);
      document.removeEventListener("keydown", hide);
    };
  }, []);
  function select(m) {
    setOpen(false);
    selectMonth(m);
  }
  return (
    <div className="month" ref={ref}>
      <button
        className="btn"
        aria-expanded={open}
        onClick={() => {
          setYear(+month.slice(0, 4));
          setOpen(!open);
        }}
        disabled={busy}
      >
        <CalendarDays size={16} />
        {monthLabel(month)}
        <ChevronDown size={15} />
      </button>
      {open && (
        <div className="picker panel">
          <div className="row">
            <button
              className="icon"
              aria-label="Previous year"
              disabled={year <= 1900}
              onClick={() => setYear(year - 1)}
            >
              <ChevronLeft />
            </button>
            <b>{year}</b>
            <button
              className="icon"
              aria-label="Next year"
              disabled={year >= 2099}
              onClick={() => setYear(year + 1)}
            >
              <ChevronRight />
            </button>
          </div>
          <div>
            {Array.from({ length: 12 }, (_, i) => {
              const m = year + "-" + String(i + 1).padStart(2, "0");
              return (
                <button
                  className={m === month ? "chosen" : ""}
                  key={m}
                  onClick={() => select(m)}
                >
                  {monthLabel(m, true)}
                </button>
              );
            })}
          </div>
          <button
            className="link"
            onClick={() => select(data.info.today.slice(0, 7))}
          >
            This month
          </button>
        </div>
      )}
    </div>
  );
}
function Shell() {
  const {
    page,
    go,
    data: { info },
    setModal,
  } = useApp();
  const [menu, setMenu] = useState(false);
  function jump(i) {
    go(i);
    setMenu(false);
  }
  function pop(type) {
    setMenu(false);
    setModal({ type });
  }
  return (
    <>
      <div className="mobile row">
        <Logo />
        <button
          className="icon"
          aria-label="Menu"
          onClick={() => setMenu(true)}
        >
          <Menu />
        </button>
      </div>
      {menu && <div className="scrim" onClick={() => setMenu(false)} />}
      <aside className={menu ? "open" : ""}>
        <div className="row">
          <Logo />
          <button
            aria-label="Close menu"
            className="icon mobile"
            onClick={() => setMenu(false)}
          >
            <X />
          </button>
        </div>
        <h4>Workspace</h4>
        <nav>
          {pages.map(([name, Icon], i) => (
            <button
              key={i}
              onClick={() => jump(i)}
              className={i === page ? "selected" : ""}
            >
              <Icon size={19} />
              {name}
            </button>
          ))}
        </nav>
        <div className="spacer" />
        <button className="ask-card" onClick={() => pop("ask")}>
          <div className="row">
            <Sparkles size={22} />
            <ArrowUpRight size={17} />
          </div>
          <b>Ask ExpenseIQ</b>
          <span>Explore your spending</span>
        </button>
        <button className="account" onClick={() => pop("account")}>
          <span className="avatar">{info.owner ? "OW" : "DW"}</span>
          <span>
            <b>{info.owner ? "Owner" : "Demo"} workspace</b>
            <small>
              {info.persistent
                ? "PostgreSQL"
                : info.owner
                  ? "Temporary data"
                  : "Sample data"}
            </small>
          </span>
          <ChevronsUpDown size={16} />
        </button>
      </aside>
      <main>
        <header className="row">
          <div>
            <h1>{pages[page][0]}</h1>
            <p>{pages[page][2]}</p>
          </div>
          <div className="flex">
            {page === 0 && <MonthPicker />}
            {(page === 0 || page === 2) && (
              <button className="btn primary" onClick={() => jump(1)}>
                <Plus size={19} />
                Add invoice
              </button>
            )}
            {page === 3 && (
              <button className="btn" onClick={() => jump(2)}>
                View records
                <ArrowRight size={16} />
              </button>
            )}
          </div>
        </header>
        {[<Dashboard />, <Upload />, <Records />, <Policies />][page]}
      </main>
    </>
  );
}
function App({ call }) {
  const [data, setData] = useState(null),
    [page, setPage] = useState(0),
    [filters, setFilters] = useState({}),
    [modal, setModal] = useState(null);
  const [busy, setBusy] = useState(false),
    [notice, setNotice] = useState(null);
  const timer = useRef(),
    main = useRef();
  function notify(message, error = false) {
    clearTimeout(timer.current);
    setNotice({ message, error });
    timer.current = setTimeout(() => setNotice(null), error ? 7500 : 3200);
  }
  async function run(work) {
    if (busy) return;
    setBusy(true);
    setNotice(null);
    try {
      await work();
    } catch (e) {
      notify(e.message, true);
    } finally {
      setBusy(false);
    }
  }
  async function load(m) {
    const result = await call("/workspace" + (m ? "?month=" + m : ""));
    setData(result);
  }
  useEffect(() => {
    run(() => load());
  }, []);
  function go(p, f = {}) {
    setFilters(f);
    setModal(null);
    setPage(p);
    main.current?.scrollIntoView({ block: "start" });
  }
  const browse = (f = {}) => go(2, { month: data.analytics.month, ...f });
  const selectMonth = (m) => run(() => load(m));
  function save(path, method, body, note, created = false) {
    run(async () => {
      const result = await call(path, method, body);
      const account = path === "/session";
      await load(
        account
          ? null
          : created
            ? result.date.slice(0, 7)
            : data.analytics.month,
      );
      setModal(null);
      if (account) go(0);
      if (created)
        go(2, { search: result.invoiceNumber, month: result.date.slice(0, 7) });
      notify(note);
    });
  }
  const ctx = {
    call,
    run,
    go,
    browse,
    page,
    save,
    data,
    busy,
    setModal,
    filters,
    setFilters,
    selectMonth,
    notify,
    notice,
  };
  return (
    <Workspace.Provider value={ctx}>
      <div className="app" ref={main}>
        {!data ? (
          <div className="loading">
            <Logo />
            {busy ? (
              "Loading workspace…"
            ) : (
              <button className="btn" onClick={() => run(() => load())}>
                Retry connection
              </button>
            )}
          </div>
        ) : data.locked ? (
          <div className="loading">
            <Logo />
            <button
              className="btn primary"
              onClick={() => setModal({ type: "account" })}
            >
              <KeyRound size={17} />
              Owner sign in
            </button>
          </div>
        ) : (
          <Shell />
        )}
        {modal?.type === "review" && <Review row={modal.row} />}
        {modal?.type === "edit" && (
          <Dialog title="Edit invoice">
            <Fields
              initial={modal.row}
              back={() => setModal({ ...modal, type: "review" })}
            />
          </Dialog>
        )}
        {modal?.type === "limit" && <Limit row={modal.row} />}
        {modal?.type === "account" && <Account />}
        {modal?.type === "ask" && <Assistant />}
        {notice && (
          <div
            role="status"
            className={"toast " + (notice.error ? "error" : "")}
          >
            {notice.error ? (
              <CircleAlert size={18} />
            ) : (
              <CheckCircle2 size={18} />
            )}
            {notice.message}
          </div>
        )}
        {busy && <div className="progress" />}
      </div>
    </Workspace.Provider>
  );
}
export default function mount(component) {
  const parent = component.parentElement;
  if (!parent.expense) {
    for (const [name, url] of [
      ["DM", dm],
      ["Manrope", manrope],
    ]) {
      const face = new FontFace(name, "url(" + url + ")", {
        weight: "100 900",
      });
      document.fonts.add(face);
      face.load();
    }
    const sheet = document.createElement("style");
    sheet.textContent = style;
    const el = document.createElement("div");
    parent.append(sheet, el);
    parent.expense = connection();
    createRoot(el).render(<App call={parent.expense.call} />);
  }
  parent.expense.update(component);
}
