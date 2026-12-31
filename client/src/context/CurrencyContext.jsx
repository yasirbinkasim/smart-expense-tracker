import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import api from "../api/axios.js";
import { useAuth } from "./AuthContext.jsx";

export const CURRENCIES = [
  { code: "USD", symbol: "$", name: "US Dollar", flag: "🇺🇸", locale: "en-US" },
  { code: "INR", symbol: "₹", name: "Indian Rupee", flag: "🇮🇳", locale: "en-IN" },
  { code: "EUR", symbol: "€", name: "Euro", flag: "🇪🇺", locale: "en-IE" },
];
const CODES = CURRENCIES.map((c) => c.code);

const formatters = new Map();
function formatter(code) {
  let f = formatters.get(code);
  if (!f) {
    const meta = CURRENCIES.find((c) => c.code === code) || CURRENCIES[0];
    f = new Intl.NumberFormat(meta.locale, { style: "currency", currency: meta.code });
    formatters.set(code, f);
  }
  return f;
}

const CurrencyContext = createContext(null);

export function CurrencyProvider({ children }) {
  const { user, setUser } = useAuth();
  const [currency, setCurrencyState] = useState("USD");
  const [ratesInfo, setRatesInfo] = useState(null);

  // Adopt the saved preference when someone signs in
  useEffect(() => {
    const saved = user?.preferredCurrency;
    if (saved && CODES.includes(saved)) setCurrencyState(saved);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user?.id]);

  useEffect(() => {
    if (!user?.id) {
      setRatesInfo(null);
      return undefined;
    }
    let active = true;
    api
      .get("/fx/rates")
      .then(({ data }) => active && setRatesInfo(data))
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [user?.id]);

  // Switch instantly in the UI, then persist. If saving fails the choice still applies this session.
  const setCurrency = useCallback(
    async (code) => {
      if (!CODES.includes(code)) return;
      setCurrencyState(code);
      try {
        const { data } = await api.patch("/profile", { preferredCurrency: code });
        setUser(data.user);
      } catch {
        /* non-fatal */
      }
    },
    [setUser]
  );

  const rates = ratesInfo?.rates;

  const convert = useCallback(
    (amount, from, to = currency) => {
      if (from === to) return amount;
      if (!rates?.[from] || !rates?.[to]) return amount;
      return (amount / rates[from]) * rates[to];
    },
    [rates, currency]
  );

  const fmt = useCallback((amount, code = currency) => formatter(code).format(amount ?? 0), [currency]);

  const value = useMemo(
    () => ({ currency, setCurrency, rates, ratesInfo, ratesReady: Boolean(rates), convert, fmt }),
    [currency, setCurrency, rates, ratesInfo, convert, fmt]
  );

  return <CurrencyContext.Provider value={value}>{children}</CurrencyContext.Provider>;
}

export function useCurrency() {
  const ctx = useContext(CurrencyContext);
  if (!ctx) throw new Error("useCurrency must be used inside <CurrencyProvider>");
  return ctx;
}
