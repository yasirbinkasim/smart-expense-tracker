import { useState } from "react";
import { ScanLine } from "lucide-react";
import api from "../../api/axios.js";
import Alert from "../auth/Alert.jsx";
import Modal from "../ui/Modal.jsx";
import { btnGhost, btnPrimary, inputCls } from "../ui/styles.js";
import { CURRENCIES, useCurrency } from "../../context/CurrencyContext.jsx";
import { getErrorMessage } from "../../utils/errors.js";
import { todayInput, toDateInput } from "../../utils/format.js";

function Label({ htmlFor, children, error }) {
  return (
    <label htmlFor={htmlFor} className="mb-1.5 block text-sm font-medium text-white/80">
      {children}
      {error && <span role="alert" className="ml-2 text-xs font-normal text-coral">{error}</span>}
    </label>
  );
}

function TransactionForm({ mode, initial, scanMeta, categories, onClose, onSaved }) {
  const { currency: displayCurrency } = useCurrency();
  const [form, setForm] = useState(() => ({
    type: initial?.type ?? "expense",
    amount: initial?.amount != null ? String(initial.amount) : "",
    currency: initial?.currency ?? displayCurrency,
    category: initial?.category ?? "Other",
    merchant: initial?.merchant ?? "",
    description: initial?.description ?? "",
    date: initial?.date ? toDateInput(initial.date) : todayInput(),
  }));
  const [errors, setErrors] = useState({});
  const [formError, setFormError] = useState("");
  const [saving, setSaving] = useState(false);

  const set = (key) => (e) => setForm((f) => ({ ...f, [key]: e.target.value }));
  const list = categories[form.type] ?? [];
  const options = list.includes(form.category) ? list : [form.category, ...list];

  function switchType(type) {
    setForm((f) => {
      const allowed = categories[type] ?? [];
      return { ...f, type, category: allowed.includes(f.category) ? f.category : "Other" };
    });
  }

  function validate() {
    const e = {};
    const amount = Number(form.amount);
    if (!form.amount || !Number.isFinite(amount) || amount < 0.01) e.amount = "Enter an amount of at least 0.01";
    else if (amount > 1_000_000_000) e.amount = "Amount is too large";
    if (!form.date) e.date = "Pick a date";
    else if (new Date(form.date).getTime() > Date.now() + 24 * 3600 * 1000) e.date = "Date can't be in the future";
    if (!form.category.trim()) e.category = "Choose a category";
    if (form.merchant.length > 120) e.merchant = "Max 120 characters";
    return e;
  }

  async function onSubmit(e) {
    e.preventDefault();
    if (saving) return;
    const found = validate();
    setErrors(found);
    setFormError("");
    if (Object.keys(found).length) return;

    const payload = {
      type: form.type,
      amount: Number(form.amount),
      currency: form.currency,
      category: form.category.trim(),
      merchant: form.merchant.trim(),
      description: form.description.trim(),
      date: form.date,
    };

    setSaving(true);
    try {
      const { data } =
        mode === "edit"
          ? await api.patch(`/transactions/${initial.id}`, payload)
          : await api.post("/transactions", payload);
      onSaved(data, mode === "edit" ? "updated" : "added");
    } catch (err) {
      setFormError(getErrorMessage(err));
      setSaving(false);
    }
  }

  return (
    <form onSubmit={onSubmit} noValidate className="space-y-4">
      {scanMeta && (
        <Alert type="info">
          <span className="flex items-center gap-1.5 font-medium text-neon">
            <ScanLine size={15} aria-hidden="true" /> Auto-filled from your receipt
            {scanMeta.confidence != null && ` (${Math.round(scanMeta.confidence * 100)}% confidence)`}
          </span>
          <span className="mt-1 block text-white/70">Please check every field before saving.</span>
          {scanMeta.missing?.length > 0 && (
            <span className="mt-1 block text-amber-300">Couldn't read: {scanMeta.missing.join(", ")}. Fill these in.</span>
          )}
          {scanMeta.mocked && <span className="mt-1 block text-white/50">Demo data: OCR is running in mock mode.</span>}
        </Alert>
      )}
      {formError && <Alert type="error">{formError}</Alert>}

      <div role="group" aria-label="Transaction type" className="grid grid-cols-2 gap-1 rounded-xl border border-white/10 bg-amethyst/60 p-1">
        {["expense", "income"].map((t) => (
          <button
            key={t}
            type="button"
            onClick={() => switchType(t)}
            aria-pressed={form.type === t}
            className={`rounded-lg py-2 text-sm font-semibold capitalize transition ${
              form.type === t ? (t === "expense" ? "bg-coral text-white" : "bg-neon text-amethyst") : "text-white/60 hover:text-white"
            }`}
          >
            {t}
          </button>
        ))}
      </div>

      <div className="grid grid-cols-3 gap-3">
        <div className="col-span-2">
          <Label htmlFor="tx-amount" error={errors.amount}>Amount</Label>
          <input id="tx-amount" className={inputCls} inputMode="decimal" type="number" step="0.01" min="0.01" placeholder="0.00"
            value={form.amount} onChange={set("amount")} autoFocus />
        </div>
        <div>
          <Label htmlFor="tx-currency">Currency</Label>
          <select id="tx-currency" className={inputCls} value={form.currency} onChange={set("currency")}>
            {CURRENCIES.map((c) => <option key={c.code} value={c.code}>{c.code}</option>)}
          </select>
        </div>
      </div>

      <div className="grid gap-3 sm:grid-cols-2">
        <div>
          <Label htmlFor="tx-date" error={errors.date}>Date</Label>
          <input id="tx-date" type="date" className={inputCls} value={form.date} onChange={set("date")} />
        </div>
        <div>
          <Label htmlFor="tx-category" error={errors.category}>Category</Label>
          <select id="tx-category" className={inputCls} value={form.category} onChange={set("category")}>
            {options.map((c) => <option key={c} value={c}>{c}</option>)}
          </select>
        </div>
      </div>

      <div>
        <Label htmlFor="tx-merchant" error={errors.merchant}>
          {form.type === "income" ? "Source" : "Merchant"} <span className="text-white/40">(optional)</span>
        </Label>
        <input id="tx-merchant" className={inputCls} maxLength={120} placeholder={form.type === "income" ? "Employer or client" : "Where did you spend?"}
          value={form.merchant} onChange={set("merchant")} />
      </div>

      <div>
        <Label htmlFor="tx-description">Note <span className="text-white/40">(optional)</span></Label>
        <textarea id="tx-description" rows={2} maxLength={500} className={`${inputCls} resize-none`}
          value={form.description} onChange={set("description")} />
      </div>

      <div className="flex justify-end gap-2 pt-2">
        <button type="button" className={btnGhost} onClick={onClose} disabled={saving}>Cancel</button>
        <button type="submit" className={btnPrimary} disabled={saving}>
          {saving ? "Saving…" : mode === "edit" ? "Save changes" : "Add transaction"}
        </button>
      </div>
    </form>
  );
}

export default function TransactionFormModal({ state, categories, onClose, onSaved }) {
  return (
    <Modal open={Boolean(state)} onClose={onClose} title={state?.mode === "edit" ? "Edit transaction" : "Add transaction"}>
      {state && (
        <TransactionForm
          mode={state.mode}
          initial={state.initial}
          scanMeta={state.scanMeta}
          categories={categories}
          onClose={onClose}
          onSaved={onSaved}
        />
      )}
    </Modal>
  );
}
