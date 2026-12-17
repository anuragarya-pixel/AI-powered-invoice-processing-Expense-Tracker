import { useState } from "react";
import {
  Chart as ChartJS,
  CategoryScale,
  LinearScale,
  PointElement,
  LineElement,
  ArcElement,
  Tooltip,
  Filler,
  BarElement,
} from "chart.js";
import { Line, Doughnut, Bar } from "react-chartjs-2";
import {
  Wallet,
  Files,
  Clock3,
  ShieldAlert,
  ArrowUpRight,
  ArrowRight,
  ChartNoAxesColumn,
  ChartSpline,
  TrendingUp,
  TrendingDown,
} from "lucide-react";
import {
  useApp,
  money,
  monthLabel,
  Table,
  Brand,
  categories,
  Empty,
  Status,
} from "./common";
ChartJS.register(
  CategoryScale,
  LinearScale,
  PointElement,
  LineElement,
  BarElement,
  ArcElement,
  Tooltip,
  Filler,
);
ChartJS.defaults.font.family = "DM, sans-serif";
ChartJS.defaults.color = "#71807f";
function Trend() {
  const {
    data: { analytics: a },
    browse,
  } = useApp();
  const [bar, setBar] = useState(false);
  const points = a.monthly.map((r) => r.total);
  const data = {
    labels: a.monthly.map((r) => monthLabel(r.month, true)),
    datasets: [
      {
        data: points,
        tension: 0.38,
        cubicInterpolationMode: "monotone",
        fill: true,
        borderColor: "#12967b",
        borderWidth: bar ? 0 : 2.8,
        pointBackgroundColor: "white",
        pointRadius: 4,
        pointHoverRadius: 6,
        pointBorderWidth: 2.4,
        pointBorderColor: "#13977b",
        pointHitRadius: 15,
        borderRadius: 7,
        maxBarThickness: 38,
        backgroundColor: (ctx) => {
          if (bar) return ctx.dataIndex === 5 ? "#128b70" : "#a6e5d4";
          const { ctx: c, chartArea: area } = ctx.chart;
          if (!area) return "#dcf6ec";
          const grad = c.createLinearGradient(0, area.top, 0, area.bottom);
          grad.addColorStop(0, "rgba(27,191,142,0.33)");
          grad.addColorStop(1, "rgba(27,191,142,0.01)");
          return grad;
        },
      },
    ],
  };
  const options = {
    maintainAspectRatio: false,
    animation: { duration: 450 },
    layout: { padding: { right: 12, top: 6 } },
    onClick: (_, parts) => {
      if (parts.length) browse({ month: a.monthly[parts[0].index].month });
    },
    interaction: { mode: "index", intersect: false },
    scales: {
      x: {
        border: { display: false },
        grid: { display: false },
        ticks: { padding: 8 },
      },
      y: {
        beginAtZero: true,
        suggestedMax: Math.max(...points) ? undefined : 1000,
        border: { display: false, dash: [4, 4] },
        grid: { color: "#e6edeb", drawTicks: false },
        ticks: {
          maxTicksLimit: 6,
          padding: 10,
          callback: (n) => "₹" + (n >= 1000 ? n / 1000 + "k" : n),
        },
      },
    },
    plugins: {
      tooltip: {
        backgroundColor: "#143b34",
        padding: 12,
        displayColors: false,
        callbacks: { label: (c) => money(c.raw) },
      },
    },
  };
  const Chart = bar ? Bar : Line;
  return (
    <section className="panel trend">
      <div className="row">
        <h2>Spending trend</h2>
        <div className="flex">
          <small>Last 6 months</small>
          <div className="toggle">
            {[ChartSpline, ChartNoAxesColumn].map((Icon, i) => (
              <button
                key={i}
                aria-label={i ? "Bar chart" : "Line chart"}
                aria-pressed={bar === !!i}
                onClick={() => setBar(!!i)}
              >
                <Icon size={16} />
              </button>
            ))}
          </div>
        </div>
      </div>
      <div className="plot">
        <Chart data={data} options={options} aria-label="Spending by month" />
      </div>
    </section>
  );
}
function Breakdown() {
  const {
    data: { analytics: a },
    browse,
  } = useApp();
  const cats = a.categories;
  const [hover, setHover] = useState(-1);
  const selected = cats[hover];
  const chart = {
    labels: cats.map((c) => c.label),
    datasets: [
      {
        data: cats.map((c) => c.total),
        backgroundColor: cats.map((c) => categories[c.label][0]),
        borderWidth: 3,
        borderRadius: 5,
        hoverOffset: 5,
      },
    ],
  };
  return (
    <section className="panel breakdown">
      <h2>Spending by category</h2>
      {!cats.length ? (
        <Empty />
      ) : (
        <div className="donut-wrap">
          <div className="donut">
            <Doughnut
              data={chart}
              options={{
                cutout: "73%",
                maintainAspectRatio: false,
                layout: { padding: 4 },
                plugins: { tooltip: { enabled: false } },
                onHover: (_, el) => setHover(el[0]?.index ?? -1),
                onClick: (_, el) => {
                  if (el.length)
                    browse({ category: cats[el[0].index].label, active: true });
                },
              }}
              onMouseLeave={() => setHover(-1)}
            />
            <div className="center">
              <strong>{money(selected?.total ?? a.total)}</strong>
              <small>{selected?.label ?? "Total spend"}</small>
            </div>
          </div>
          <div className="legend">
            {cats.map((c, i) => (
              <button
                key={c.label}
                onMouseEnter={() => setHover(i)}
                onMouseLeave={() => setHover(-1)}
                onClick={() => browse({ category: c.label, active: true })}
              >
                <i style={{ background: categories[c.label][0] }} />
                {c.label}
                <b>{+((100 * c.total) / a.total).toFixed(1)}%</b>
              </button>
            ))}
          </div>
        </div>
      )}
    </section>
  );
}
function Metrics() {
  const {
    data: { analytics: a },
    browse,
  } = useApp();
  const prev = a.monthly[4].total,
    change = prev ? ((a.total - prev) / prev) * 100 : 0;
  const Direction = change < 0 ? TrendingDown : TrendingUp;
  const [pending, approved] = a.statuses;
  const cards = [
    [
      Wallet,
      "Total expenses",
      money(a.total),
      prev ? (
        <>
          <b>
            <Direction size={14} />
            {Math.abs(change).toFixed(1)}%
          </b>
          vs {monthLabel(a.monthly[4].month, true)}
        </>
      ) : (
        "Excludes rejected invoices"
      ),
      { active: true },
    ],
    [Files, "Invoices processed", a.invoices, `${approved.count} approved`, {}],
    [
      Clock3,
      "Pending review",
      pending.count,
      money(pending.total) + " pending",
      { status: "Pending" },
    ],
    [
      ShieldAlert,
      "Policy violations",
      a.flagged,
      a.flagged ? "View flagged invoices" : "Within policy",
      { flagged: true },
    ],
  ];
  return (
    <div className="metrics">
      {cards.map(([Icon, title, value, note, query], i) => (
        <button
          key={title}
          className={"panel metric m" + i}
          onClick={() => browse(query)}
        >
          {i === 0 && (
            <svg
              className="waves"
              viewBox="0 0 250 150"
              preserveAspectRatio="none"
            >
              {Array.from({ length: 18 }, (_, n) => (
                <path
                  key={n}
                  fill="none"
                  stroke="#83f4ce"
                  strokeWidth=".8"
                  opacity={0.1 + n * 0.014}
                  d={`M ${60 + n * 5} 166 C 175 ${105 + n * 3}, 137 ${100 - n * 4}, 270 ${7 + n * 6}`}
                />
              ))}
            </svg>
          )}
          <span className="metric-label">
            <span className="mini">
              <Icon size={18} />
            </span>
            {title}
            <ArrowUpRight size={16} />
          </span>
          <strong>{value}</strong>
          <span className="note">
            {note}
            {i === 3 && !!a.flagged && <ArrowRight size={14} />}
          </span>
        </button>
      ))}
    </div>
  );
}
export function Dashboard() {
  const {
    data: { analytics: a, expenses },
    browse,
  } = useApp();
  const recent = expenses.filter((r) => r.date.startsWith(a.month)).slice(0, 5);
  return (
    <>
      <Metrics />
      <div className="charts">
        <Trend />
        <Breakdown key={a.month} />
      </div>
      <section className="panel table">
        <div className="row">
          <h2>Recent invoices</h2>
          <button className="link" onClick={() => browse()}>
            View all <ArrowRight size={16} />
          </button>
        </div>
        <Table rows={recent} />
      </section>
      <div className="charts">
        <section className="panel">
          <h2>Top vendors</h2>
          {a.vendors.length ? (
            a.vendors.map((v) => (
              <button
                className="vendor"
                key={v.label}
                onClick={() => browse({ vendor: v.label, active: true })}
              >
                <Brand name={v.label} />
                <b>{v.label}</b>
                <span className="track">
                  <i
                    style={{
                      width: (v.total / a.vendors[0].total) * 100 + "%",
                    }}
                  />
                </span>
                {money(v.total)}
              </button>
            ))
          ) : (
            <Empty />
          )}
        </section>
        <section className="panel">
          <h2>Approval status</h2>
          <div className="stack">
            {a.statuses.map((s) => (
              <div
                key={s.label}
                className={s.label}
                style={{ width: (s.count / (a.invoices || 1)) * 100 + "%" }}
              />
            ))}
          </div>
          {a.statuses.map((s) => (
            <button
              key={s.label}
              className="row approval"
              onClick={() => browse({ status: s.label })}
            >
              <Status value={s.label} />
              <small>{s.count} invoices</small>
              <b>{money(s.total)}</b>
            </button>
          ))}
        </section>
      </div>
      <p className="foot">
        Spending includes approved and pending invoices. Counts and policy flags
        include all statuses.
      </p>
    </>
  );
}
