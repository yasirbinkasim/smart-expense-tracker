import { useCallback, useEffect, useMemo, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { isCancel } from "axios";
import { AnimatePresence, motion } from "framer-motion";
import {
  AlertTriangle, ArrowDown, ArrowUp, CheckCircle2, ChevronLeft, ChevronRight, ChevronsUpDown,
  FileSearch, FilterX, Loader2, Pencil, Plus, ScanLine, Search, Trash2, XCircle,
} from "lucide-react";
import api from "../api/axios.js";
import { useBudget } from "../context/BudgetContext.jsx";
import { useCurrency } from "../context/CurrencyContext.jsx";
import Alert from "../components/auth/Alert.jsx";
import Card from "../components/ui/Card.jsx";
import Modal from "../components/ui/Modal.jsx";
import { btnDanger, btnGhost, btnPrimary, inputCls } from "../components/ui/styles.js";
import ExportMenu from "../components/transactions/ExportMenu.jsx";
import ReceiptScannerModal from "../components/transactions/ReceiptScannerModal.jsx";
import TransactionFormModal from "../components/transactions/TransactionFormModal.jsx";
import { getErrorMessage } from "../utils/errors.js";
import { clean, formatDate } from "../utils/format.js";

const EMPTY_FILTERS = { type: "", category: "", from: "", to: "" };

function SortTh({ label, field, sortBy, order, onSort, className = "" }) {
  const active = sortBy === field;
  const Icon = !active ? ChevronsUpDown : order === "asc" ? ArrowUp : ArrowDown;
  return (
    <th scope="col" aria-sort={active ? (order === "asc" ? "ascending" : "descending") : "none"} className={`px-4 py-3 font-medium ${className}`}>
      <button type="button" onClick={() => onSort(field)} className="inline-flex items-center gap-1 transition hover:text-neon">
        {label}
        <Icon size={14} className={active ? "text-neon" : "text-white/30"} aria-hidden="true" />
      </button>
    </th>
  );
}

function pageWindow(page, total) {
  const pages = [...new Set([1, total, page - 1, page, page + 1])]
    .filter((p) => p >= 1 && p <= total)
    .sort((a, b) => a - b);
  const out = [];
  pages.forEach((p, i) => {
    if (i && p - pages[i - 1] > 1) out.push(`gap-${p}`);
    out.push(p);
  });
  return out;
}

export default function Transactions() {
  const { currency, fmt, convert, ratesReady } = useCurrency();
  const { refresh: refreshBudget } = useBudget();
  const location = useLocation();
  const navigate = useNavigate();

  const [items, setItems] = useState([]);
  const [pagination, setPagination] = useState({ page: 1, limit: 20, total: 0, totalPages: 1 });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(20);
  const [sortBy, setSortBy] = useState("date");
  const [order, setOrder] = useState("desc");
  const [q, setQ] = useState("");
  const [debouncedQ, setDebouncedQ] = useState("");
  const [filters, setFilters] = useState(EMPTY_FILTERS);
  const [reloadKey, setReloadKey] = useState(0);

  const [categories, setCategories] = useState({ expense: [], income: [] });
  const [formState, setFormState] = useState(null);
  const [scannerOpen, setScannerOpen] = useState(false);
  const [deleting, setDeleting] = useState(null);
  const [deleteBusy, setDeleteBusy] = useState(false);
  const [notice, setNotice] = useState(null);

  const rangeError = filters.from && filters.to && filters.from > filters.to ? "“From” must be on or before “To”." : "";
  const hasFilters = Boolean(q || filters.type || filters.category || filters.from || filters.to);
  const allCategories = useMemo(
    () => [...new Set([...categories.expense, ...categories.income])].sort((a, b) => a.localeCompare(b)),
    [categories]
  );
  const exportParams = useMemo(() => clean({ q: debouncedQ, ...filters }), [debouncedQ, filters]);

  // Debounce search
  useEffect(() => {
    const t = setTimeout(() => {
      setDebouncedQ(q.trim());
      setPage(1);
    }, 350);
    return () => clearTimeout(t);
  }, [q]);

  // Auto-dismiss notices
  useEffect(() => {
    if (!notice) return undefined;
    const t = setTimeout(() => setNotice(null), 6000);
    return () => clearTimeout(t);
  }, [notice]);

  const loadCategories = useCallback(() => {
    api.get("/transactions/categories").then(({ data }) => setCategories(data)).catch(() => {});
  }, []);
  useEffect(loadCategories, [loadCategories]);

  // Open a modal when arriving from a dashboard shortcut
  useEffect(() => {
    const action = location.state?.action;
    if (!action) return;
    if (action === "scan") setScannerOpen(true);
    if (action === "new") setFormState({ mode: "create", initial: null, scanMeta: null });
    navigate(location.pathname, { replace: true, state: null });
  }, [location.state, location.pathname, navigate]);

  // Server-side pagination / sorting / filtering
  useEffect(() => {
    if (rangeError) return undefined;
    const ctrl = new AbortController();
    setLoading(true);
    setError("");
    api
      .get("/transactions", {
        params: clean({ page, limit, sortBy, order, q: debouncedQ, ...filters }),
        signal: ctrl.signal,
      })
      .then(({ data }) => {
        if (data.items.length === 0 && page > 1) {
          setPage(data.pagination.totalPages); // the last row of this page was removed
          return;
        }
        setItems(data.items);
        setPagination(data.pagination);
        setLoading(false);
      })
      .catch((err) => {
        if (isCancel(err) || err.code === "ERR_CANCELED") return;
        setError(getErrorMessage(err));
        setLoading(false);
      });
    return () => ctrl.abort();
  }, [page, limit, sortBy, order, debouncedQ, filters, reloadKey, rangeError]);

  function changeFilter(key, value) {
    setFilters((f) => ({ ...f, [key]: value }));
    setPage(1);
  }

  function clearFilters() {
    setQ("");
    setDebouncedQ("");
    setFilters(EMPTY_FILTERS);
    setPage(1);
  }

  function onSort(field) {
    if (field === sortBy) setOrder((o) => (o === "asc" ? "desc" : "asc"));
    else {
      setSortBy(field);
      setOrder(field === "category" ? "asc" : "desc");
    }
    setPage(1);
  }

  function handleScanResult(result) {
    const f = result.fields;
    setScannerOpen(false);
    setFormState({
      mode: "create",
      initial: {
        type: "expense",
        amount: f.amount ?? "",
        currency: f.currency || currency,
        date: f.date || "",
        merchant: f.merchant || "",
        category: f.category || "Other",
        description: "",
      },
      scanMeta: { confidence: result.confidence, missing: result.missing, mocked: result.mocked },
    });
  }

  function handleSaved(data, verb) {
    setFormState(null);
    setReloadKey((k) => k + 1);
    refreshBudget();
    loadCategories();
    setNotice(
      data.alert
        ? { type: "warning", text: `Transaction ${verb}. ${data.alert.message}` }
        : { type: "success", text: `Transaction ${verb}.` }
    );
  }

  async function confirmDelete() {
    setDeleteBusy(true);
    try {
      await api.delete(`/transactions/${deleting.id}`);
      setDeleting(null);
      setReloadKey((k) => k + 1);
      refreshBudget();
      setNotice({ type: "success", text: "Transaction deleted." });
    } catch (err) {
      setDeleting(null);
      setNotice({ type: "error", text: getErrorMessage(err) });
    } finally {
      setDeleteBusy(false);
    }
  }

  const first = pagination.total === 0 ? 0 : (pagination.page - 1) * pagination.limit + 1;
  const last = Math.min(pagination.page * pagination.limit, pagination.total);

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-sm text-neon">Records</p>
          <h1 className="text-3xl font-extrabold tracking-tight">Transactions</h1>
          <p className="mt-1 text-sm text-white/60">{pagination.total.toLocaleString()} matching records</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <ExportMenu params={exportParams} currency={currency} disabled={Boolean(rangeError)} />
          <button type="button" className={btnGhost} onClick={() => setScannerOpen(true)}>
            <ScanLine size={16} aria-hidden="true" /> Scan receipt
          </button>
          <button type="button" className={btnPrimary} onClick={() => setFormState({ mode: "create", initial: null, scanMeta: null })}>
            <Plus size={16} aria-hidden="true" /> Add transaction
          </button>
        </div>
      </div>

      <AnimatePresence>
        {notice && (
          <motion.div
            initial={{ opacity: 0, y: -8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            className={`flex items-start gap-2.5 rounded-xl border px-4 py-3 text-sm ${
              notice.type === "success"
                ? "border-neon/30 bg-neon/10 text-neon"
                : notice.type === "warning"
                  ? "border-amber-400/40 bg-amber-400/10 text-amber-300"
                  : "border-coral/30 bg-coral/10 text-coral"
            }`}
            role={notice.type === "error" ? "alert" : "status"}
          >
            {notice.type === "success" ? <CheckCircle2 size={18} /> : notice.type === "warning" ? <AlertTriangle size={18} /> : <XCircle size={18} />}
            <span className="flex-1">{notice.text}</span>
            <button type="button" onClick={() => setNotice(null)} aria-label="Dismiss" className="opacity-70 hover:opacity-100">
              <XCircle size={16} />
            </button>
          </motion.div>
        )}
      </AnimatePresence>

      <Card>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-6">
          <div className="relative lg:col-span-2">
            <Search size={16} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-white/40" aria-hidden="true" />
            <input
              className={`${inputCls} pl-10`}
              placeholder="Search merchant, note, category…"
              value={q}
              maxLength={100}
              onChange={(e) => setQ(e.target.value)}
              aria-label="Search transactions"
            />
          </div>
          <select className={inputCls} value={filters.type} onChange={(e) => changeFilter("type", e.target.value)} aria-label="Filter by type">
            <option value="">All types</option>
            <option value="expense">Expenses</option>
            <option value="income">Income</option>
          </select>
          <select className={inputCls} value={filters.category} onChange={(e) => changeFilter("category", e.target.value)} aria-label="Filter by category">
            <option value="">All categories</option>
            {allCategories.map((c) => <option key={c} value={c}>{c}</option>)}
          </select>
          <input type="date" className={inputCls} value={filters.from} max={filters.to || undefined}
            onChange={(e) => changeFilter("from", e.target.value)} aria-label="From date" />
          <input type="date" className={inputCls} value={filters.to} min={filters.from || undefined}
            onChange={(e) => changeFilter("to", e.target.value)} aria-label="To date" />
        </div>
        {(hasFilters || rangeError) && (
          <div className="mt-3 flex items-center justify-between gap-3">
            <p className="text-xs text-coral" role="alert">{rangeError}</p>
            <button type="button" onClick={clearFilters} className="inline-flex items-center gap-1.5 text-sm text-white/70 transition hover:text-neon">
              <FilterX size={15} aria-hidden="true" /> Clear filters
            </button>
          </div>
        )}
      </Card>

      {error && <Alert type="error">{error}</Alert>}

      <div className="overflow-hidden rounded-2xl border border-white/10 bg-white/5 backdrop-blur-xl">
        <div className="relative overflow-x-auto">
          {loading && items.length > 0 && (
            <div className="absolute inset-0 z-10 flex items-center justify-center bg-amethyst/40">
              <Loader2 size={26} className="animate-spin text-neon" aria-label="Loading" />
            </div>
          )}
          <table className="w-full min-w-[760px] text-left text-sm">
            <thead className="border-b border-white/10 bg-white/[0.03] text-xs uppercase tracking-wide text-white/50">
              <tr>
                <SortTh label="Date" field="date" sortBy={sortBy} order={order} onSort={onSort} />
                <th scope="col" className="px-4 py-3 font-medium">Merchant / note</th>
                <SortTh label="Category" field="category" sortBy={sortBy} order={order} onSort={onSort} />
                <SortTh label="Amount" field="amount" sortBy={sortBy} order={order} onSort={onSort} className="text-right" />
                <th scope="col" className="px-4 py-3 text-right font-medium">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/5">
              {loading && items.length === 0 &&
                Array.from({ length: 6 }).map((_, i) => (
                  <tr key={i}>
                    <td colSpan={5} className="px-4 py-4"><div className="h-4 animate-pulse rounded bg-white/10" /></td>
                  </tr>
                ))}

              {items.map((tx) => {
                const income = tx.type === "income";
                return (
                  <tr key={tx.id} className="transition hover:bg-white/[0.04]">
                    <td className="whitespace-nowrap px-4 py-3.5 text-white/70">{formatDate(tx.date)}</td>
                    <td className="max-w-xs px-4 py-3.5">
                      <p className="truncate font-medium">{tx.merchant || tx.description || "—"}</p>
                      {tx.merchant && tx.description && <p className="truncate text-xs text-white/45">{tx.description}</p>}
                    </td>
                    <td className="px-4 py-3.5">
                      <span className="rounded-full border border-white/10 bg-white/5 px-2.5 py-1 text-xs text-white/75">{tx.category}</span>
                    </td>
                    <td className="whitespace-nowrap px-4 py-3.5 text-right">
                      <span className={`font-semibold ${income ? "text-neon" : "text-coral"}`}>
                        {income ? "+" : "−"}{fmt(tx.amount, tx.currency)}
                      </span>
                      {tx.currency !== currency && ratesReady && (
                        <span className="block text-xs text-white/45">≈ {fmt(convert(tx.amount, tx.currency))}</span>
                      )}
                    </td>
                    <td className="px-4 py-3.5">
                      <div className="flex justify-end gap-1">
                        <button type="button" aria-label={`Edit ${tx.merchant || tx.category} transaction`}
                          onClick={() => setFormState({ mode: "edit", initial: tx, scanMeta: null })}
                          className="rounded-lg p-2 text-white/60 transition hover:bg-white/10 hover:text-neon">
                          <Pencil size={16} />
                        </button>
                        <button type="button" aria-label={`Delete ${tx.merchant || tx.category} transaction`}
                          onClick={() => setDeleting(tx)}
                          className="rounded-lg p-2 text-white/60 transition hover:bg-coral/10 hover:text-coral">
                          <Trash2 size={16} />
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>

          {!loading && items.length === 0 && !error && (
            <div className="flex flex-col items-center gap-3 px-4 py-16 text-center">
              <FileSearch size={34} className="text-white/25" aria-hidden="true" />
              <p className="font-semibold">{hasFilters ? "No transactions match your filters" : "No transactions yet"}</p>
              {hasFilters ? (
                <button type="button" className={btnGhost} onClick={clearFilters}>Clear filters</button>
              ) : (
                <button type="button" className={btnPrimary} onClick={() => setFormState({ mode: "create", initial: null, scanMeta: null })}>
                  <Plus size={16} aria-hidden="true" /> Add your first transaction
                </button>
              )}
            </div>
          )}
        </div>

        <div className="flex flex-col gap-3 border-t border-white/10 px-4 py-3 text-sm sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-3 text-white/60">
            <span>Showing {first}–{last} of {pagination.total.toLocaleString()}</span>
            <label className="flex items-center gap-2">
              <span className="sr-only">Rows per page</span>
              <select className={`${inputCls} w-auto py-1.5`} value={limit}
                onChange={(e) => { setLimit(Number(e.target.value)); setPage(1); }}>
                {[10, 20, 50, 100].map((n) => <option key={n} value={n}>{n} / page</option>)}
              </select>
            </label>
          </div>

          <nav aria-label="Pagination" className="flex items-center gap-1">
            <button type="button" className={`${btnGhost} px-2.5 py-1.5`} disabled={!pagination.hasPrev && pagination.page <= 1}
              onClick={() => setPage((p) => Math.max(1, p - 1))} aria-label="Previous page">
              <ChevronLeft size={16} />
            </button>
            {pageWindow(pagination.page, pagination.totalPages).map((p) =>
              typeof p === "number" ? (
                <button key={p} type="button" onClick={() => setPage(p)} aria-current={p === pagination.page ? "page" : undefined}
                  className={`min-w-[2.25rem] rounded-lg px-2.5 py-1.5 text-sm font-medium transition ${
                    p === pagination.page ? "bg-neon text-amethyst" : "text-white/70 hover:bg-white/10"
                  }`}>
                  {p}
                </button>
              ) : (
                <span key={p} className="px-1 text-white/40">…</span>
              )
            )}
            <button type="button" className={`${btnGhost} px-2.5 py-1.5`} disabled={!pagination.hasNext}
              onClick={() => setPage((p) => p + 1)} aria-label="Next page">
              <ChevronRight size={16} />
            </button>
          </nav>
        </div>
      </div>

      <TransactionFormModal state={formState} categories={categories} onClose={() => setFormState(null)} onSaved={handleSaved} />
      <ReceiptScannerModal open={scannerOpen} onClose={() => setScannerOpen(false)} onResult={handleScanResult} />

      <Modal open={Boolean(deleting)} onClose={() => setDeleting(null)} title="Delete transaction?" maxWidth="max-w-md" closeDisabled={deleteBusy}>
        {deleting && (
          <div className="space-y-5">
            <p className="text-sm text-white/70">
              This permanently removes <strong className="text-white">{deleting.merchant || deleting.category}</strong> (
              {fmt(deleting.amount, deleting.currency)} on {formatDate(deleting.date)}). It can't be undone.
            </p>
            <div className="flex justify-end gap-2">
              <button type="button" className={btnGhost} onClick={() => setDeleting(null)} disabled={deleteBusy}>Cancel</button>
              <button type="button" className={btnDanger} onClick={confirmDelete} disabled={deleteBusy}>
                {deleteBusy ? "Deleting…" : "Delete"}
              </button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
