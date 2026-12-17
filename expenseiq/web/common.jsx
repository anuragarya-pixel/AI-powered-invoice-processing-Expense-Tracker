import { createContext, useContext, useRef, useEffect } from "react";
import {
  X,
  ChevronRight,
  Flag,
  ShoppingBag,
  Plane,
  Utensils,
  Hotel,
  Blocks,
  Ellipsis,
  Car,
  PenTool,
  PackageOpen,
} from "lucide-react";
export const Workspace = createContext();
export const useApp = () => useContext(Workspace);
export const categories = {
  Travel: ["#129c81", Plane],
  Software: ["#8173df", Blocks],
  Accommodation: ["#f2b24c", Hotel],
  "Office supplies": ["#609ee9", ShoppingBag],
  Food: ["#f28270", Utensils],
  Other: ["#95b7b0", Ellipsis],
};
export const money = (n) =>
  "₹" +
  Number(n).toLocaleString("en-IN", {
    minimumFractionDigits: Number(n) % 1 ? 2 : 0,
    maximumFractionDigits: 2,
  });
export const dateLabel = (d, style = "short") =>
  new Date(d + "T12:00:00").toLocaleDateString("en-GB", {
    day: "numeric",
    month: style,
    year: "numeric",
  });
export const monthLabel = (m, short = false) =>
  new Date(m + "-01T12:00:00").toLocaleDateString(
    "en-GB",
    short ? { month: "short" } : { month: "long", year: "numeric" },
  );
export function Category({ name }) {
  const [color, Icon] = categories[name] || categories.Other;
  return (
    <span className="cat">
      <Icon size={15} color={color} />
      {name}
    </span>
  );
}
export function Brand({ name }) {
  const [fg, bg, Icon] = {
    "Amazon Business": ["#ec9419", "#fff2dd", ShoppingBag],
    MakeMyTrip: ["#d64c52", "#feecee", Plane],
    Figma: ["#7955c0", "#f0e9ff", PenTool],
    Uber: ["#222f33", "#e9eff0", Car],
    Swiggy: ["#ea722c", "#fff2e7", Utensils],
    "Taj Hotels": ["#9a7928", "#faf0db", Hotel],
  }[name] || ["#17836f", "#e2f5ef", null];
  return (
    <span
      aria-hidden="true"
      className="brand"
      style={{ color: fg, background: bg }}
    >
      {Icon ? <Icon size={17} /> : name.slice(0, 1).toUpperCase()}
    </span>
  );
}
export function Status({ value }) {
  return (
    <span className={"badge " + value}>
      <i />
      {value}
    </span>
  );
}
export function Empty({
  title = "No invoices here",
  message = "Try a different month or add an invoice.",
}) {
  return (
    <div className="empty">
      <PackageOpen size={30} />
      <b>{title}</b>
      {message}
    </div>
  );
}
export function Table({ rows }) {
  const { setModal } = useApp();
  if (!rows.length)
    return <Empty message="Try a different filter or add an invoice." />;
  return (
    <div className="table-wrap">
      <table>
        <thead>
          <tr>
            {[
              "Vendor",
              "Invoice number",
              "Date",
              "Category",
              "Amount",
              "Status",
              "",
            ].map((h) => (
              <th key={h}>{h}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => (
            <tr key={r.id} onClick={() => setModal({ type: "review", row: r })}>
              <td>
                <button className="row-name">
                  <Brand name={r.vendor} />
                  <span>{r.vendor}</span>
                </button>
              </td>
              <td>{r.invoiceNumber}</td>
              <td>{dateLabel(r.date)}</td>
              <td>
                <Category name={r.category} />
              </td>
              <td className="num">
                {r.flagged && (
                  <span title={"Exceeds " + money(r.limit) + " limit"}>
                    <Flag
                      fill="currentColor"
                      size={13}
                      aria-label="Over limit"
                    />
                  </span>
                )}
                {money(r.total)}
              </td>
              <td>
                <Status value={r.status} />
              </td>
              <td>
                <ChevronRight size={15} />
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
export function Dialog({ title, children }) {
  const { setModal, busy, notice } = useApp(),
    ref = useRef();
  useEffect(() => {
    const el = ref.current;
    el.showModal();
    return () => el.close();
  }, []);
  return (
    <dialog
      ref={ref}
      onCancel={(e) => {
        e.preventDefault();
        if (!busy) setModal(null);
      }}
      onClick={(e) => {
        if (e.target === ref.current && !busy) setModal(null);
      }}
      aria-label={title}
    >
      <div className="dialog-body">
        <div className="row">
          <h2>{title}</h2>
          <button
            className="icon"
            aria-label="Close"
            onClick={() => setModal(null)}
            disabled={busy}
          >
            <X size={19} />
          </button>
        </div>
        {children}
        {notice?.error && (
          <p role="alert" className="warn">
            {notice.message}
          </p>
        )}
      </div>
    </dialog>
  );
}
