import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import api from "../api/axios.js";
import { useAuth } from "./AuthContext.jsx";
import { useCurrency } from "./CurrencyContext.jsx";

const BudgetContext = createContext(null);

export function BudgetProvider({ children }) {
  const { user } = useAuth();
  const { currency } = useCurrency();
  const [budget, setBudget] = useState(null);
  const requestId = useRef(0);

  const refresh = useCallback(async () => {
    const id = ++requestId.current;
    try {
      const { data } = await api.get("/transactions/budget-status", { params: { currency } });
      if (id === requestId.current) setBudget(data); // ignore out-of-order responses
    } catch {
      /* keep the previous value; the banner is non-critical */
    }
  }, [currency]);

  useEffect(() => {
    if (user?.id) refresh();
    else setBudget(null);
  }, [user?.id, refresh]);

  const value = useMemo(() => ({ budget, refresh }), [budget, refresh]);
  return <BudgetContext.Provider value={value}>{children}</BudgetContext.Provider>;
}

export function useBudget() {
  const ctx = useContext(BudgetContext);
  if (!ctx) throw new Error("useBudget must be used inside <BudgetProvider>");
  return ctx;
}
