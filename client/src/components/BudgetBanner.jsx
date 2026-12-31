import { useState } from "react";
import { Link } from "react-router-dom";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { AlertTriangle, CheckCircle2, OctagonAlert, PiggyBank, X } from "lucide-react";
import { useBudget } from "../context/BudgetContext.jsx";
import { useCurrency } from "../context/CurrencyContext.jsx";

const THEMES = {
  none: { wrap: "border-white/10 bg-white/5 text-white/80", bar: "bg-neon", icon: PiggyBank, title: "No budget set" },
  ok: { wrap: "border-neon/25 bg-neon/5 text-neon", bar: "bg-neon", icon: CheckCircle2, title: "On track" },
  warning: {
    wrap: "border-amber-400/40 bg-amber-400/10 text-amber-300",
    bar: "bg-amber-400",
    icon: AlertTriangle,
    title: "Approaching your monthly budget",
  },
  exceeded: {
    wrap: "border-coral/50 bg-coral/15 text-coral",
    bar: "bg-coral",
    icon: OctagonAlert,
    title: "Monthly budget exceeded",
  },
};

export default function BudgetBanner() {
  const { budget } = useBudget();
  const { fmt } = useCurrency();
  const reduceMotion = useReducedMotion();
  const [dismissed, setDismissed] = useState(null); // dismissed level; a worse level re-opens the banner

  if (!budget) return null;
  const level = budget.enabled ? budget.level : "none";
  const theme = THEMES[level];
  const Icon = theme.icon;
  const visible = dismissed !== level;
  const urgent = level === "warning" || level === "exceeded";

  return (
    <AnimatePresence mode="wait" initial={false}>
      {visible && (
        <motion.div
          key={level}
          role={level === "exceeded" ? "alert" : "status"}
          initial={{ height: 0, opacity: 0, y: -10 }}
          animate={{ height: "auto", opacity: 1, y: 0 }}
          exit={{ height: 0, opacity: 0, y: -10 }}
          transition={{ duration: 0.35, ease: "easeOut" }}
          className="overflow-hidden"
        >
          <div className={`border-b ${theme.wrap}`}>
            <div className={`mx-auto flex max-w-7xl items-center gap-3 px-4 sm:px-6 ${urgent ? "py-3" : "py-2"}`}>
              <motion.span
                animate={level === "exceeded" && !reduceMotion ? { scale: [1, 1.18, 1] } : undefined}
                transition={{ repeat: Infinity, duration: 1.4 }}
                className="shrink-0"
              >
                <Icon size={urgent ? 22 : 18} aria-hidden="true" />
              </motion.span>

              <div className="min-w-0 flex-1">
                {level === "none" ? (
                  <p className="text-sm">
                    Set a monthly budget to get alerts at 80% and 100%.{" "}
                    <Link to="/profile" className="font-semibold text-neon underline-offset-2 hover:underline">
                      Set budget
                    </Link>
                  </p>
                ) : (
                  <>
                    <p className="text-sm font-semibold">
                      {theme.title}
                      <span className="ml-2 font-normal opacity-90">
                        {fmt(budget.spent, budget.currency)} of {fmt(budget.budget, budget.currency)} ({budget.percent}%)
                        {level !== "exceeded" && ` · ${fmt(budget.remaining, budget.currency)} left`}
                      </span>
                    </p>
                    {urgent && <p className="text-xs opacity-90">{budget.message}</p>}
                    <div className="mt-1.5 h-1.5 w-full max-w-xl overflow-hidden rounded-full bg-white/10">
                      <motion.div
                        className={`h-full rounded-full ${theme.bar}`}
                        initial={{ width: 0 }}
                        animate={{ width: `${Math.min(100, budget.percent)}%` }}
                        transition={{ duration: 0.8, ease: "easeOut" }}
                      />
                    </div>
                  </>
                )}
              </div>

              <button
                type="button"
                onClick={() => setDismissed(level)}
                aria-label="Dismiss budget notice"
                className="shrink-0 rounded-lg p-1.5 opacity-70 transition hover:bg-white/10 hover:opacity-100"
              >
                <X size={16} />
              </button>
            </div>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
