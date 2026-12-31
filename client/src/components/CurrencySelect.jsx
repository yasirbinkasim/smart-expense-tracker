import { useEffect, useRef, useState } from "react";
import { Check, ChevronDown } from "lucide-react";
import { CURRENCIES, useCurrency } from "../context/CurrencyContext.jsx";

export default function CurrencySelect() {
  const { currency, setCurrency, ratesInfo } = useCurrency();
  const [open, setOpen] = useState(false);
  const ref = useRef(null);
  const current = CURRENCIES.find((c) => c.code === currency) || CURRENCIES[0];

  useEffect(() => {
    if (!open) return undefined;
    const onClick = (e) => !ref.current?.contains(e.target) && setOpen(false);
    const onKey = (e) => e.key === "Escape" && setOpen(false);
    document.addEventListener("mousedown", onClick);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onClick);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  const updated = ratesInfo?.fetchedAt
    ? new Date(ratesInfo.fetchedAt).toLocaleTimeString(undefined, { hour: "2-digit", minute: "2-digit" })
    : null;

  return (
    <div ref={ref} className="relative">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-label={`Display currency: ${current.name}`}
        className="flex items-center gap-2 rounded-xl border border-white/10 bg-white/5 px-3 py-2 text-sm font-semibold transition hover:border-neon/50 focus:outline-none focus-visible:ring-2 focus-visible:ring-neon/40"
      >
        <span aria-hidden="true">{current.flag}</span>
        {current.code}
        <ChevronDown size={16} className={`text-white/60 transition ${open ? "rotate-180" : ""}`} aria-hidden="true" />
      </button>

      {open && (
        <div className="absolute right-0 z-50 mt-2 w-60 overflow-hidden rounded-2xl border border-white/10 bg-[#241942]/95 shadow-[0_12px_40px_rgba(0,0,0,0.45)] backdrop-blur-2xl">
          <ul role="listbox" aria-label="Currency" className="p-1.5">
            {CURRENCIES.map((c) => (
              <li key={c.code} role="option" aria-selected={c.code === currency}>
                <button
                  type="button"
                  onClick={() => {
                    setCurrency(c.code);
                    setOpen(false);
                  }}
                  className={`flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left text-sm transition hover:bg-white/10 ${
                    c.code === currency ? "text-neon" : "text-white"
                  }`}
                >
                  <span className="text-lg" aria-hidden="true">{c.flag}</span>
                  <span className="flex-1">
                    <span className="block font-semibold">{c.code} <span className="text-white/50">{c.symbol}</span></span>
                    <span className="block text-xs text-white/50">{c.name}</span>
                  </span>
                  {c.code === currency && <Check size={16} aria-hidden="true" />}
                </button>
              </li>
            ))}
          </ul>
          <p className="border-t border-white/10 px-4 py-2.5 text-xs text-white/45">
            {ratesInfo
              ? `${ratesInfo.source === "live" ? "Live" : "Fallback"} rates${updated ? ` · ${updated}` : ""}`
              : "Loading rates…"}
          </p>
        </div>
      )}
    </div>
  );
}
