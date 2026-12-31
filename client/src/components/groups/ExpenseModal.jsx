import { useState } from "react";
import { Wand2 } from "lucide-react";
import api from "../../api/axios.js";
import Alert from "../auth/Alert.jsx";
import Avatar from "../ui/Avatar.jsx";
import Modal from "../ui/Modal.jsx";
import { btnGhost, btnPrimary, inputCls } from "../ui/styles.js";
import { CURRENCIES, useCurrency } from "../../context/CurrencyContext.jsx";
import { getErrorMessage } from "../../utils/errors.js";
import { todayInput } from "../../utils/format.js";

// Even percentages that always total exactly 100
function evenly(ids) {
  if (!ids.length) return {};
  const base = Math.floor(10000 / ids.length) / 100;
  const out = {};
  ids.forEach((id, i) => {
    out[id] = String(i === ids.length - 1 ? Math.round((100 - base * (ids.length - 1)) * 100) / 100 : base);
  });
  return out;
}

function Label({ htmlFor, children, error }) {
  return (
    <label htmlFor={htmlFor} className="mb-1.5 block text-sm font-medium text-white/80">
      {children}
      {error && <span role="alert" className="ml-2 text-xs font-normal text-coral">{error}</span>}
    </label>
  );
}

function ExpenseForm({ groupId, members, userId, onClose, onSaved }) {
  const { currency: displayCurrency, fmt } = useCurrency();
  const allIds = members.map((m) => m.id);

  const [form, setForm] = useState({
    description: "",
    amount: "",
    currency: displayCurrency,
    paidBy: userId,
    splitType: "equal",
    date: todayInput(),
  });
  const [participants, setParticipants] = useState(allIds);
  const [pct, setPct] = useState(() => evenly(allIds));
  const [errors, setErrors] = useState({});
  const [formError, setFormError] = useState("");
  const [saving, setSaving] = useState(false);

  const set = (key) => (e) => setForm((f) => ({ ...f, [key]: e.target.value }));
  const amountNum = Number(form.amount) || 0;
  const pctTotal = participants.reduce((s, id) => s + (Number(pct[id]) || 0), 0);
  const pctOk = Math.abs(pctTotal - 100) <= 0.001;

  const shareFor = (id) =>
    form.splitType === "equal" ? amountNum / (participants.length || 1) : (amountNum * (Number(pct[id]) || 0)) / 100;

  function toggle(id) {
    const next = participants.includes(id) ? participants.filter((x) => x !== id) : [...participants, id];
    setParticipants(next);
    setPct(evenly(next)); // keep percentages valid when the participant list changes
  }

  function validate() {
    const e = {};
    if (!form.description.trim()) e.description = "Required";
    if (!form.amount || !Number.isFinite(amountNum) || amountNum < 0.01) e.amount = "Enter at least 0.01";
    else if (amountNum > 1_000_000_000) e.amount = "Too large";
    if (!form.date) e.date = "Pick a date";
    else if (new Date(form.date).getTime() > Date.now() + 24 * 3600 * 1000) e.date = "Can't be in the future";
    if (!participants.length) e.participants = "Pick at least one person";
    if (form.splitType === "percentage" && participants.length && !pctOk)
      e.percentages = `Percentages total ${Math.round(pctTotal * 100) / 100}, they must total 100`;
    return e;
  }

  async function onSubmit(ev) {
    ev.preventDefault();
    if (saving) return;
    const found = validate();
    setErrors(found);
    setFormError("");
    if (Object.keys(found).length) return;

    const payload = {
      description: form.description.trim(),
      amount: amountNum,
      currency: form.currency,
      splitType: form.splitType,
      paidBy: form.paidBy,
      participants,
      date: form.date,
    };
    if (form.splitType === "percentage") {
      payload.percentages = Object.fromEntries(participants.map((id) => [id, Number(pct[id]) || 0]));
    }

    setSaving(true);
    try {
      const { data } = await api.post(`/groups/${groupId}/expenses`, payload);
      onSaved(data.expense);
    } catch (err) {
      setFormError(getErrorMessage(err));
      setSaving(false);
    }
  }

  return (
    <form onSubmit={onSubmit} noValidate className="space-y-4">
      {formError && <Alert type="error">{formError}</Alert>}

      <div>
        <Label htmlFor="ge-desc" error={errors.description}>Description</Label>
        <input id="ge-desc" className={inputCls} maxLength={200} placeholder="Dinner, groceries, taxi…" autoFocus
          value={form.description} onChange={set("description")} />
      </div>

      <div className="grid grid-cols-3 gap-3">
        <div className="col-span-2">
          <Label htmlFor="ge-amount" error={errors.amount}>Amount</Label>
          <input id="ge-amount" type="number" step="0.01" min="0.01" inputMode="decimal" placeholder="0.00"
            className={inputCls} value={form.amount} onChange={set("amount")} />
        </div>
        <div>
          <Label htmlFor="ge-cur">Currency</Label>
          <select id="ge-cur" className={inputCls} value={form.currency} onChange={set("currency")}>
            {CURRENCIES.map((c) => <option key={c.code} value={c.code}>{c.code}</option>)}
          </select>
        </div>
      </div>

      <div className="grid gap-3 sm:grid-cols-2">
        <div>
          <Label htmlFor="ge-paid">Paid by</Label>
          <select id="ge-paid" className={inputCls} value={form.paidBy} onChange={set("paidBy")}>
            {members.map((m) => <option key={m.id} value={m.id}>{m.id === userId ? `${m.name} (you)` : m.name}</option>)}
          </select>
        </div>
        <div>
          <Label htmlFor="ge-date" error={errors.date}>Date</Label>
          <input id="ge-date" type="date" className={inputCls} value={form.date} onChange={set("date")} />
        </div>
      </div>

      <div role="group" aria-label="Split type" className="grid grid-cols-2 gap-1 rounded-xl border border-white/10 bg-amethyst/60 p-1">
        {[["equal", "Split equally"], ["percentage", "By percentage"]].map(([key, label]) => (
          <button key={key} type="button" aria-pressed={form.splitType === key}
            onClick={() => setForm((f) => ({ ...f, splitType: key }))}
            className={`rounded-lg py-2 text-sm font-semibold transition ${
              form.splitType === key ? "bg-neon text-amethyst" : "text-white/60 hover:text-white"
            }`}>
            {label}
          </button>
        ))}
      </div>

      <div>
        <div className="mb-2 flex items-center justify-between">
          <p className="text-sm font-medium text-white/80">
            Split between
            {errors.participants && <span role="alert" className="ml-2 text-xs font-normal text-coral">{errors.participants}</span>}
          </p>
          {form.splitType === "percentage" && (
            <button type="button" onClick={() => setPct(evenly(participants))}
              className="inline-flex items-center gap-1 text-xs text-neon hover:underline">
              <Wand2 size={13} aria-hidden="true" /> Split evenly
            </button>
          )}
        </div>
        <ul className="space-y-1.5">
          {members.map((m) => {
            const on = participants.includes(m.id);
            return (
              <li key={m.id} className={`flex items-center gap-3 rounded-xl border px-3 py-2 transition ${on ? "border-neon/30 bg-neon/5" : "border-white/10 bg-white/[0.03]"}`}>
                <input id={`p-${m.id}`} type="checkbox" checked={on} onChange={() => toggle(m.id)}
                  className="h-4 w-4 accent-[#00f2fe]" />
                <label htmlFor={`p-${m.id}`} className="flex min-w-0 flex-1 cursor-pointer items-center gap-2">
                  <Avatar user={m} size={26} />
                  <span className="truncate text-sm">{m.id === userId ? `${m.name} (you)` : m.name}</span>
                </label>
                {on && form.splitType === "percentage" && (
                  <span className="flex items-center gap-1">
                    <input aria-label={`Percentage for ${m.name}`} type="number" min="0" max="100" step="0.01"
                      className={`${inputCls} w-20 py-1.5 text-right`} value={pct[m.id] ?? ""}
                      onChange={(e) => setPct((p) => ({ ...p, [m.id]: e.target.value }))} />
                    <span className="text-xs text-white/50">%</span>
                  </span>
                )}
                {on && amountNum > 0 && (
                  <span className="w-24 text-right text-xs text-white/60">{fmt(shareFor(m.id), form.currency)}</span>
                )}
              </li>
            );
          })}
        </ul>
        {form.splitType === "percentage" && (
          <p className={`mt-2 text-xs ${pctOk ? "text-neon" : "text-coral"}`} role="status">
            Total: {Math.round(pctTotal * 100) / 100}% {pctOk ? "✓" : "(must be 100%)"}
          </p>
        )}
        {errors.percentages && <p role="alert" className="mt-1 text-xs text-coral">{errors.percentages}</p>}
      </div>

      <div className="flex justify-end gap-2 pt-1">
        <button type="button" className={btnGhost} onClick={onClose} disabled={saving}>Cancel</button>
        <button type="submit" className={btnPrimary} disabled={saving}>{saving ? "Saving…" : "Add expense"}</button>
      </div>
    </form>
  );
}

export default function ExpenseModal({ open, groupId, members, userId, onClose, onSaved }) {
  return (
    <Modal open={open} onClose={onClose} title="Add a shared expense" maxWidth="max-w-xl">
      {open && <ExpenseForm groupId={groupId} members={members} userId={userId} onClose={onClose} onSaved={onSaved} />}
    </Modal>
  );
}
