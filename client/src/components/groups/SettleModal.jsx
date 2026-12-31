import { useState } from "react";
import { ArrowDownLeft, ArrowUpRight } from "lucide-react";
import api from "../../api/axios.js";
import Alert from "../auth/Alert.jsx";
import Modal from "../ui/Modal.jsx";
import { btnGhost, btnPrimary, inputCls } from "../ui/styles.js";
import { useCurrency } from "../../context/CurrencyContext.jsx";
import { getErrorMessage } from "../../utils/errors.js";

function SettleForm({ groupId, members, userId, currency, preset, onClose, onSaved }) {
  const { fmt } = useCurrency();
  const others = members.filter((m) => m.id !== userId);

  const [direction, setDirection] = useState(preset?.to === userId ? "received" : "paid");
  const [other, setOther] = useState(preset ? (preset.from === userId ? preset.to : preset.from) : others[0]?.id ?? "");
  const [amount, setAmount] = useState(preset?.amount != null ? String(preset.amount) : "");
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  if (!others.length) {
    return (
      <div className="space-y-4">
        <Alert type="info">Add another member to the group before recording a payment.</Alert>
        <div className="flex justify-end"><button type="button" className={btnGhost} onClick={onClose}>Close</button></div>
      </div>
    );
  }

  async function onSubmit(e) {
    e.preventDefault();
    if (saving) return;
    const value = Number(amount);
    if (!other) return setError("Choose who the payment is with");
    if (!Number.isFinite(value) || value < 0.01) return setError("Enter an amount of at least 0.01");
    setError("");
    setSaving(true);
    try {
      await api.post(`/groups/${groupId}/settlements`, {
        from: direction === "paid" ? userId : other,
        to: direction === "paid" ? other : userId,
        amount: value,
        currency,
      });
      onSaved();
    } catch (err) {
      setError(getErrorMessage(err));
      setSaving(false);
    }
  }

  const name = others.find((m) => m.id === other)?.name ?? "them";

  return (
    <form onSubmit={onSubmit} noValidate className="space-y-4">
      {error && <Alert type="error">{error}</Alert>}

      <div role="group" aria-label="Payment direction" className="grid grid-cols-2 gap-1 rounded-xl border border-white/10 bg-amethyst/60 p-1">
        {[["paid", "I paid someone", ArrowUpRight], ["received", "I was paid", ArrowDownLeft]].map(([key, label, Icon]) => (
          <button key={key} type="button" aria-pressed={direction === key} onClick={() => setDirection(key)}
            className={`flex items-center justify-center gap-1.5 rounded-lg py-2 text-sm font-semibold transition ${
              direction === key ? "bg-neon text-amethyst" : "text-white/60 hover:text-white"
            }`}>
            <Icon size={15} aria-hidden="true" /> {label}
          </button>
        ))}
      </div>

      <div>
        <label htmlFor="st-other" className="mb-1.5 block text-sm font-medium text-white/80">
          {direction === "paid" ? "Paid to" : "Received from"}
        </label>
        <select id="st-other" className={inputCls} value={other} onChange={(e) => setOther(e.target.value)}>
          {others.map((m) => <option key={m.id} value={m.id}>{m.name}</option>)}
        </select>
      </div>

      <div>
        <label htmlFor="st-amount" className="mb-1.5 block text-sm font-medium text-white/80">Amount ({currency})</label>
        <input id="st-amount" type="number" step="0.01" min="0.01" inputMode="decimal" className={inputCls}
          placeholder="0.00" value={amount} autoFocus onChange={(e) => setAmount(e.target.value)} />
      </div>

      <p className="rounded-xl border border-white/10 bg-white/5 p-3 text-xs text-white/60">
        {direction === "paid"
          ? `This records that you paid ${name} ${amount ? fmt(Number(amount), currency) : ""} outside the app, and reduces what you owe.`
          : `This records that ${name} paid you ${amount ? fmt(Number(amount), currency) : ""} outside the app, and reduces what they owe.`}{" "}
        No money moves through Expense Hub.
      </p>

      <div className="flex justify-end gap-2">
        <button type="button" className={btnGhost} onClick={onClose} disabled={saving}>Cancel</button>
        <button type="submit" className={btnPrimary} disabled={saving}>{saving ? "Saving…" : "Record payment"}</button>
      </div>
    </form>
  );
}

// state: null (closed) or { preset?: { from, to, amount } }
export default function SettleModal({ state, groupId, members, userId, currency, onClose, onSaved }) {
  return (
    <Modal open={Boolean(state)} onClose={onClose} title="Record a payment" maxWidth="max-w-md">
      {state && (
        <SettleForm groupId={groupId} members={members} userId={userId} currency={currency}
          preset={state.preset} onClose={onClose} onSaved={onSaved} />
      )}
    </Modal>
  );
}
