import { useState } from "react";
import {
  Pencil,
  ArrowRight,
  KeyRound,
  LogOut,
  Sparkles,
  Send,
  Check,
  ShieldCheck,
} from "lucide-react";
import { Dialog, useApp, categories, money, monthLabel } from "./common";
export function Policies() {
  const { data, setModal, browse } = useApp();
  return (
    <>
      <div className="policy-note">
        <ShieldCheck size={21} />
        Limits apply to the total including tax. Changes immediately update
        flags on existing records without changing approvals.
      </div>
      <div className="policy-grid">
        {data.policies.map((p) => {
          const [color, Icon] = categories[p.category];
          const rows = data.expenses.filter((r) => r.category === p.category);
          const count = rows.filter((r) => r.flagged).length;
          return (
            <section className="panel policy" key={p.id}>
              <div className="row">
                <span
                  style={{ background: color + "1b", color }}
                  className="bigicon"
                >
                  <Icon size={23} />
                </span>
                <button
                  className="icon"
                  aria-label={"Edit " + p.category}
                  onClick={() => setModal({ type: "limit", row: p })}
                >
                  <Pencil size={17} />
                </button>
              </div>
              <h3>{p.category}</h3>
              <strong>{money(p.limit)}</strong>
              <small> per invoice</small>
              <div className="track">
                <i
                  style={{
                    background: color,
                    width:
                      (rows.length ? (count / rows.length) * 100 : 0) + "%",
                  }}
                />
              </div>
              <button
                className="row"
                onClick={() =>
                  browse({ month: "", category: p.category, flagged: true })
                }
              >
                {count} of {rows.length} flagged · All time{" "}
                <ArrowRight size={16} />
              </button>
            </section>
          );
        })}
      </div>
    </>
  );
}
export function Limit({ row }) {
  const { save, busy } = useApp();
  return (
    <Dialog title={row.category + " limit"}>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          save(
            "/policies/" + row.id,
            "PUT",
            { limit: e.target.limit.value },
            "Spending limit updated",
          );
        }}
      >
        <label className="field">
          Maximum per invoice (₹)
          <input
            type="number"
            name="limit"
            min="0.01"
            step="0.01"
            defaultValue={row.limit}
            required
          />
        </label>
        <button className="btn primary full" disabled={busy}>
          <Check size={16} />
          Update limit
        </button>
      </form>
    </Dialog>
  );
}
export function Account() {
  const {
    data: { info },
    save,
    busy,
  } = useApp();
  return (
    <Dialog title={info.owner ? "Owner workspace" : "Workspace access"}>
      <p>
        {info.persistent
          ? "Connected to PostgreSQL. Changes are saved."
          : "This demo uses synthetic data. Each visitor has a temporary workspace that resets after one hour of inactivity, a restart or a new Streamlit session."}
      </p>
      {info.owner ? (
        <>
          <p>
            {info.provider
              ? info.provider + " is connected for extraction and questions."
              : "Add an API key in server secrets to enable AI."}
          </p>
          <button
            className="btn full"
            onClick={() => save("/session", "DELETE", null, "Signed out")}
            disabled={busy}
          >
            <LogOut size={16} />
            Sign out
          </button>
        </>
      ) : info.configured ? (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            save(
              "/session",
              "POST",
              { password: e.target.password.value },
              "Owner access unlocked",
            );
          }}
        >
          <label className="field">
            Owner password
            <input
              name="password"
              type="password"
              autoComplete="current-password"
              required
            />
          </label>
          <button className="btn primary full" disabled={busy}>
            <KeyRound size={16} />
            Sign in
          </button>
        </form>
      ) : (
        <p>
          For owner access, set OWNER_PASSWORD in Streamlit secrets. Add
          DATABASE_URL to save records in PostgreSQL and GROQ_API_KEY to use AI.
        </p>
      )}
    </Dialog>
  );
}
export function Assistant() {
  const {
    data: { info, analytics: a, expenses },
    run,
    call,
    busy,
    browse,
  } = useApp();
  const [reply, setReply] = useState(""),
    [q, setQ] = useState("");
  const top = a.categories[0];
  const flags = expenses.filter((r) => r.date.startsWith(a.month) && r.flagged);
  const answers = [
    [
      "Summarize the month",
      `${money(a.total)} spent across ${a.invoices - a.statuses[2].count} non-rejected invoices. ${a.statuses[0].count} await review, worth ${money(a.pendingAmount)}.`,
    ],
    [
      "Which category leads?",
      top
        ? `${top.label} leads with ${money(top.total)}, or ${((top.total / a.total) * 100).toFixed(1)}% of spending.`
        : "No spending this month.",
    ],
    [
      "How much went to travel?",
      money(a.categories.find((c) => c.label === "Travel")?.total || 0) +
        " on travel, excluding rejected invoices.",
    ],
    [
      "Which invoices are flagged?",
      flags.length
        ? flags
            .slice(0, 10)
            .map(
              (r) =>
                r.vendor +
                " · " +
                r.invoiceNumber +
                " · " +
                money(r.total - r.limit) +
                " over",
            )
            .join("\n")
        : "No policy flags.",
    ],
  ];
  return (
    <Dialog title="Ask ExpenseIQ">
      <p>
        {monthLabel(a.month)} ·{" "}
        {info.provider || "Quick answers from your records"}
      </p>
      <div className="questions">
        {answers.map(([question, answer]) => (
          <button
            key={question}
            onClick={() => setReply(answer)}
            disabled={busy}
          >
            {question}
            <ArrowRight size={15} />
          </button>
        ))}
      </div>
      {reply && (
        <div className="reply">
          <Sparkles size={19} />
          <span>{reply}</span>
        </div>
      )}
      {flags.length > 0 && (
        <button className="link" onClick={() => browse({ flagged: true })}>
          Review {flags.length} flagged <ArrowRight size={15} />
        </button>
      )}
      {info.provider ? (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            run(async () => {
              setReply(
                (
                  await call("/assistant", "POST", {
                    month: a.month,
                    question: q,
                  })
                ).answer,
              );
              setQ("");
            });
          }}
        >
          <div className="flex">
            <input
              placeholder="Ask about this month…"
              value={q}
              onChange={(e) => setQ(e.target.value)}
              maxLength="400"
              required
            />
            <button aria-label="Ask" className="btn primary" disabled={busy}>
              <Send size={17} />
            </button>
          </div>
          <small>
            Your question and monthly summary go to {info.provider}. Verify AI
            answers.
          </small>
        </form>
      ) : (
        <small>
          Sign in with a configured AI key to ask your own questions.
        </small>
      )}
    </Dialog>
  );
}
