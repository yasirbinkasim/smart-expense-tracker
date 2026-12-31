import { useCallback, useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { isCancel } from "axios";
import { motion } from "framer-motion";
import {
  ArrowDownRight, ArrowUpRight, Flame, Gauge, LineChart as LineIcon, Loader2, PieChart as PieIcon,
  PiggyBank, Plus, RefreshCw, ScanLine, Scale, TrendingUp, Wallet,
} from "lucide-react";
import api from "../api/axios.js";
import { useAuth } from "../context/AuthContext.jsx";
import { useBudget } from "../context/BudgetContext.jsx";
import { useCurrency } from "../context/CurrencyContext.jsx";
import AdvisorWidget from "../components/AdvisorWidget.jsx";
import { CategoryPie, IncomeExpenseBars, RunwayChart } from "../components/charts/Charts.jsx";
import Alert from "../components/auth/Alert.jsx";
import Card from "../components/ui/Card.jsx";
import { btnGhost, btnPrimary } from "../components/ui/styles.js";
import { getErrorMessage } from "../utils/errors.js";

function Stat({ icon: Icon, label, value, sub, tone = "text-neon", index }) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 14 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: index * 0.06, duration: 0.35 }}
      className="rounded-2xl border border-white/10 bg-white/5 p-5 backdrop-blur-xl"
    >
      <div className="flex items-center justify-between">
        <span className="text-sm text-white/60">{label}</span>
        <span className={`flex h-9 w-9 items-center justify-center rounded-xl bg-white/5 ${tone}`}>
          <Icon size={18} aria-hidden="true" />
        </span>
      </div>
      <p className={`mt-3 text-2xl font-bold ${tone}`}>{value}</p>
      {sub && <p className="mt-1 text-xs text-white/45">{sub}</p>}
    </motion.div>
  );
}

function MiniStat({ label, value, tone = "text-white" }) {
  return (
    <div className="rounded-xl border border-white/10 bg-amethyst/50 px-4 py-3">
      <p className="text-xs text-white/50">{label}</p>
      <p className={`mt-0.5 text-base font-semibold ${tone}`}>{value}</p>
    </div>
  );
}

function EmptyChart({ icon: Icon, children }) {
  return (
    <div className="flex h-56 flex-col items-center justify-center gap-2 text-center text-sm text-white/45">
      <Icon size={28} className="text-white/25" aria-hidden="true" />
      {children}
    </div>
  );
}

const monthLabel = (m) =>
  new Date(`${m}-01T00:00:00Z`).toLocaleDateString(undefined, { month: "short", timeZone: "UTC" });

export default function Dashboard() {
  const { user } = useAuth();
  const { currency, fmt } = useCurrency();
  const { budget } = useBudget();
  const navigate = useNavigate();

  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [reloadKey, setReloadKey] = useState(0);

  const load = useCallback(
    (signal) => {
      setLoading(true);
      setError("");
      return api
        .get("/transactions/analytics", { params: { currency }, signal })
        .then(({ data: d }) => {
          setData(d);
          setLoading(false);
        })
        .catch((err) => {
          if (isCancel(err) || err.code === "ERR_CANCELED") return;
          setError(getErrorMessage(err));
          setLoading(false);
        });
    },
    [currency]
  );

  useEffect(() => {
    const ctrl = new AbortController();
    load(ctrl.signal);
    return () => ctrl.abort();
  }, [load, reloadKey]);

  const firstName = user.name.split(" ")[0];
  const s = data?.summary;
  const f = data?.forecast;
  const monthly = data?.monthly.map((m) => ({ ...m, label: monthLabel(m.month) })) ?? [];
  const hasMonthly = monthly.some((m) => m.income > 0 || m.expense > 0);

  const budgetStat =
    budget?.enabled
      ? {
          value: `${budget.percent}%`,
          sub: `${fmt(budget.spent, budget.currency)} of ${fmt(budget.budget, budget.currency)}`,
          tone: budget.level === "exceeded" ? "text-coral" : budget.level === "warning" ? "text-amber-300" : "text-neon",
        }
      : { value: "Not set", sub: "Add one in your profile", tone: "text-white/70" };

  return (
    <div className="space-y-6">
      {/* Hero */}
      <section className="relative overflow-hidden rounded-3xl border border-white/10 bg-white/5 p-6 sm:p-8">
        <img
          src="https://images.unsplash.com/photo-1554224155-6726b3ff858f?w=1400&q=60"
          alt=""
          loading="lazy"
          className="pointer-events-none absolute inset-0 h-full w-full object-cover opacity-[0.09]"
        />
        <div className="pointer-events-none absolute inset-0 bg-gradient-to-r from-amethyst via-amethyst/70 to-transparent" />
        <div className="relative flex flex-col gap-5 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <p className="text-sm text-neon">Financial overview</p>
            <h1 className="mt-1 text-3xl font-extrabold tracking-tight">Welcome back, {firstName}</h1>
            <p className="mt-1.5 text-sm text-white/60">Everything below is shown in {currency}.</p>
          </div>
          <div className="flex flex-wrap gap-2">
            <button type="button" className={btnGhost} onClick={() => navigate("/transactions", { state: { action: "scan" } })}>
              <ScanLine size={16} aria-hidden="true" />
              Scan receipt
            </button>
            <button type="button" className={btnPrimary} onClick={() => navigate("/transactions", { state: { action: "new" } })}>
              <Plus size={16} aria-hidden="true" />
              Add transaction
            </button>
            <button
              type="button"
              className={btnGhost}
              onClick={() => setReloadKey((k) => k + 1)}
              disabled={loading}
              aria-label="Refresh dashboard"
            >
              <RefreshCw size={16} className={loading ? "animate-spin" : ""} aria-hidden="true" />
            </button>
          </div>
        </div>
      </section>

      {error && (
        <Alert type="error">
          {error}{" "}
          <button type="button" className="font-semibold underline" onClick={() => setReloadKey((k) => k + 1)}>
            Retry
          </button>
        </Alert>
      )}

      {loading && !data ? (
        <div className="flex h-64 items-center justify-center">
          <Loader2 size={30} className="animate-spin text-neon" aria-label="Loading analytics" />
        </div>
      ) : (
        data && (
          <>
            {!data.hasData && (
              <Card>
                <div className="flex flex-col items-center gap-3 py-6 text-center">
                  <PiggyBank size={36} className="text-neon" aria-hidden="true" />
                  <h2 className="text-lg font-semibold">No transactions yet</h2>
                  <p className="max-w-md text-sm text-white/60">
                    Add your first income or expense, or scan a receipt, and your charts and forecast will appear here.
                  </p>
                  <Link to="/transactions" state={{ action: "new" }} className={btnPrimary}>
                    <Plus size={16} aria-hidden="true" />
                    Add your first transaction
                  </Link>
                </div>
              </Card>
            )}

            <div className={`grid gap-4 sm:grid-cols-2 xl:grid-cols-4 ${loading ? "opacity-70" : ""}`}>
              <Stat index={0} icon={ArrowUpRight} label="Income this month" value={fmt(s.monthIncome)} tone="text-neon" />
              <Stat index={1} icon={ArrowDownRight} label="Expenses this month" value={fmt(s.monthExpense)} tone="text-coral" />
              <Stat
                index={2}
                icon={Scale}
                label="Net this month"
                value={fmt(s.monthNet)}
                tone={s.monthNet >= 0 ? "text-neon" : "text-coral"}
              />
              <Stat index={3} icon={Gauge} label="Budget used" value={budgetStat.value} sub={budgetStat.sub} tone={budgetStat.tone} />
            </div>

            <div className="grid gap-6 lg:grid-cols-5">
              <Card title="Spending by category" icon={PieIcon} className="lg:col-span-2">
                {data.categories.length ? (
                  <CategoryPie data={data.categories} format={(v) => fmt(v)} />
                ) : (
                  <EmptyChart icon={PieIcon}>No expenses recorded this month.</EmptyChart>
                )}
              </Card>
              <Card title="Income vs expenses" icon={TrendingUp} className="lg:col-span-3">
                {hasMonthly ? (
                  <IncomeExpenseBars data={monthly} format={(v) => fmt(v)} />
                ) : (
                  <EmptyChart icon={TrendingUp}>No activity in the last 6 months.</EmptyChart>
                )}
              </Card>
            </div>

            <Card title="Financial runway forecast" icon={LineIcon} accent="text-coral">
              <div className="mb-5 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
                <MiniStat label="Tracked balance" value={fmt(f.balance)} tone={f.balance >= 0 ? "text-neon" : "text-coral"} />
                <MiniStat label="Avg. daily spending" value={fmt(f.dailyExpense)} />
                <MiniStat
                  label="Net daily trend"
                  value={`${f.dailyNet >= 0 ? "+" : "−"}${fmt(Math.abs(f.dailyNet))}`}
                  tone={f.dailyNet >= 0 ? "text-neon" : "text-coral"}
                />
                <MiniStat
                  label="Runway at current trend"
                  value={
                    f.runwayDays == null
                      ? "Sustainable"
                      : f.runwayDays === 0
                        ? "Depleted"
                        : `${f.runwayDays} days`
                  }
                  tone={f.runwayDays == null ? "text-neon" : f.runwayDays < 60 ? "text-coral" : "text-amber-300"}
                />
              </div>

              {data.hasData ? (
                <RunwayChart points={f.points} today={f.today} format={(v) => fmt(v)} />
              ) : (
                <EmptyChart icon={Flame}>Add transactions to see your burn-rate forecast.</EmptyChart>
              )}

              <p className="mt-4 text-xs text-white/45">
                <Wallet size={12} className="mr-1 inline" aria-hidden="true" />
                Balance is the income minus expenses you've recorded here, not your bank balance. The forecast extends your
                last 30 days' average for the next 90 days
                {f.noIncomeRunwayDays != null && `; with no income at all, it would last about ${f.noIncomeRunwayDays} days`}.
              </p>
            </Card>

            <AdvisorWidget />
          </>
        )
      )}
    </div>
  );
}
