import { useCallback, useEffect, useMemo, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { isCancel } from "axios";
import { AnimatePresence, motion } from "framer-motion";
import {
  ArrowLeft, ArrowRight, Banknote, CheckCircle2, Crown, LogOut, Loader2, Pencil, Plus, Receipt, Scale,
  Trash2, UserPlus, Users, Wallet, XCircle,
} from "lucide-react";
import api from "../api/axios.js";
import { useAuth } from "../context/AuthContext.jsx";
import { useCurrency } from "../context/CurrencyContext.jsx";
import Alert from "../components/auth/Alert.jsx";
import Avatar from "../components/ui/Avatar.jsx";
import Card from "../components/ui/Card.jsx";
import Modal from "../components/ui/Modal.jsx";
import { btnDanger, btnGhost, btnPrimary } from "../components/ui/styles.js";
import GroupCover, { GROUP_TYPES } from "../components/groups/GroupCover.jsx";
import MemberStack from "../components/groups/MemberStack.jsx";
import PaidShareChart from "../components/groups/PaidShareChart.jsx";
import CreateGroupModal from "../components/groups/CreateGroupModal.jsx";
import AddMemberModal from "../components/groups/AddMemberModal.jsx";
import ExpenseModal from "../components/groups/ExpenseModal.jsx";
import SettleModal from "../components/groups/SettleModal.jsx";
import { getErrorMessage } from "../utils/errors.js";
import { formatDate } from "../utils/format.js";

const EPS = 0.005;

function BalancePill({ value, currency, fmt }) {
  if (Math.abs(value) < EPS) {
    return <span className="rounded-full border border-white/10 bg-white/5 px-2.5 py-1 text-xs text-white/60">Settled up</span>;
  }
  const owed = value > 0;
  return (
    <span className={`rounded-full border px-2.5 py-1 text-xs font-semibold ${owed ? "border-neon/30 bg-neon/10 text-neon" : "border-coral/30 bg-coral/10 text-coral"}`}>
      {owed ? "You're owed" : "You owe"} {fmt(Math.abs(value), currency)}
    </span>
  );
}

function Notice({ notice, onClose }) {
  useEffect(() => {
    if (!notice) return undefined;
    const t = setTimeout(onClose, 6000);
    return () => clearTimeout(t);
  }, [notice, onClose]);

  return (
    <AnimatePresence>
      {notice && (
        <motion.div
          initial={{ opacity: 0, y: -8 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -8 }}
          role={notice.type === "error" ? "alert" : "status"}
          className={`flex items-start gap-2.5 rounded-xl border px-4 py-3 text-sm ${
            notice.type === "success" ? "border-neon/30 bg-neon/10 text-neon" : "border-coral/30 bg-coral/10 text-coral"
          }`}
        >
          {notice.type === "success" ? <CheckCircle2 size={18} /> : <XCircle size={18} />}
          <span className="flex-1">{notice.text}</span>
          <button type="button" onClick={onClose} aria-label="Dismiss" className="opacity-70 hover:opacity-100"><XCircle size={16} /></button>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

/* ============================== List view ============================== */

function GroupList() {
  const { currency, fmt } = useCurrency();
  const navigate = useNavigate();
  const [groups, setGroups] = useState(null);
  const [error, setError] = useState("");
  const [reloadKey, setReloadKey] = useState(0);
  const [createState, setCreateState] = useState(null);

  useEffect(() => {
    const ctrl = new AbortController();
    setError("");
    api
      .get("/groups", { params: { currency }, signal: ctrl.signal })
      .then(({ data }) => setGroups(data.groups))
      .catch((err) => {
        if (isCancel(err) || err.code === "ERR_CANCELED") return;
        setError(getErrorMessage(err));
        setGroups((g) => g ?? []);
      });
    return () => ctrl.abort();
  }, [currency, reloadKey]);

  const totals = useMemo(() => {
    let owed = 0;
    let owe = 0;
    for (const g of groups ?? []) {
      if (g.yourNet > 0) owed += g.yourNet;
      else if (g.yourNet < 0) owe += -g.yourNet;
    }
    return { owed, owe };
  }, [groups]);

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-sm text-neon">Shared expenses</p>
          <h1 className="text-3xl font-extrabold tracking-tight">Group Analytics</h1>
          <p className="mt-1 text-sm text-white/60">Split bills with roommates, trips and partners. Amounts shown in {currency}.</p>
        </div>
        <button type="button" className={btnPrimary} onClick={() => setCreateState({ mode: "create" })}>
          <Plus size={16} aria-hidden="true" /> Create new group
        </button>
      </div>

      {error && <Alert type="error">{error}</Alert>}

      {groups === null ? (
        <div className="flex h-56 items-center justify-center">
          <Loader2 size={30} className="animate-spin text-neon" aria-label="Loading groups" />
        </div>
      ) : groups.length === 0 ? (
        <Card>
          <div className="flex flex-col items-center gap-3 py-10 text-center">
            <span className="flex h-16 w-16 items-center justify-center rounded-2xl border border-neon/40 bg-neon/10 shadow-[0_0_30px_rgba(0,242,254,0.25)]">
              <Users size={30} className="text-neon" aria-hidden="true" />
            </span>
            <h2 className="text-lg font-semibold">No groups yet</h2>
            <p className="max-w-md text-sm text-white/60">
              Create a group, add friends by email, log shared bills, and Expense Hub works out who owes whom.
            </p>
            <button type="button" className={btnPrimary} onClick={() => setCreateState({ mode: "create" })}>
              <Plus size={16} aria-hidden="true" /> Create your first group
            </button>
          </div>
        </Card>
      ) : (
        <>
          <div className="grid gap-4 sm:grid-cols-3">
            {[
              ["Groups", String(groups.length), "text-white", Users],
              ["You're owed", fmt(totals.owed), "text-neon", Wallet],
              ["You owe", fmt(totals.owe), "text-coral", Scale],
            ].map(([label, value, tone, Icon], i) => (
              <motion.div key={label} initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.06 }}
                className="rounded-2xl border border-white/10 bg-white/5 p-5 backdrop-blur-xl">
                <div className="flex items-center justify-between text-sm text-white/60">
                  {label}
                  <span className={`flex h-9 w-9 items-center justify-center rounded-xl bg-white/5 ${tone}`}><Icon size={18} aria-hidden="true" /></span>
                </div>
                <p className={`mt-3 text-2xl font-bold ${tone}`}>{value}</p>
              </motion.div>
            ))}
          </div>

          <ul className="grid gap-5 sm:grid-cols-2 xl:grid-cols-3">
            {groups.map((g, i) => (
              <motion.li key={g.id} initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.05 }}>
                <Link
                  to={`/groups/${g.id}`}
                  className="group block overflow-hidden rounded-2xl border border-white/10 bg-white/5 backdrop-blur-xl transition hover:-translate-y-1 hover:border-neon/50 hover:shadow-[0_12px_40px_rgba(0,242,254,0.15)] focus:outline-none focus-visible:ring-2 focus-visible:ring-neon/60"
                >
                  <GroupCover type={g.type} className="h-32" />
                  <div className="space-y-3 p-5">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <h2 className="flex items-center gap-1.5 truncate text-lg font-bold">
                          {g.name}
                          {g.isOwner && <Crown size={14} className="shrink-0 text-amber-300" aria-label="You own this group" />}
                        </h2>
                        <p className="text-xs text-white/50">{(GROUP_TYPES[g.type] || GROUP_TYPES.other).label} · {g.memberCount} member{g.memberCount === 1 ? "" : "s"}</p>
                      </div>
                      <ArrowRight size={18} className="mt-1 shrink-0 text-white/30 transition group-hover:translate-x-1 group-hover:text-neon" aria-hidden="true" />
                    </div>
                    <MemberStack members={g.members} />
                    <div className="flex items-center justify-between gap-2 border-t border-white/10 pt-3">
                      <BalancePill value={g.yourNet} currency={g.currency} fmt={fmt} />
                      <span className="text-xs text-white/45">{g.expenseCount} expense{g.expenseCount === 1 ? "" : "s"} · {fmt(g.total, g.currency)}</span>
                    </div>
                  </div>
                </Link>
              </motion.li>
            ))}
          </ul>
        </>
      )}

      <CreateGroupModal
        state={createState}
        onClose={() => setCreateState(null)}
        onSaved={(group) => {
          setCreateState(null);
          setReloadKey((k) => k + 1);
          navigate(`/groups/${group.id}`);
        }}
      />
    </div>
  );
}

/* ============================== Detail view ============================== */

function GroupDetail({ groupId }) {
  const { user } = useAuth();
  const { currency, fmt } = useCurrency();
  const navigate = useNavigate();

  const [data, setData] = useState(null);
  const [loadError, setLoadError] = useState(null);
  const [loading, setLoading] = useState(true);
  const [reloadKey, setReloadKey] = useState(0);
  const [notice, setNotice] = useState(null);

  const [editState, setEditState] = useState(null);
  const [memberOpen, setMemberOpen] = useState(false);
  const [expenseOpen, setExpenseOpen] = useState(false);
  const [settleState, setSettleState] = useState(null);
  const [confirm, setConfirm] = useState(null);
  const [confirmBusy, setConfirmBusy] = useState(false);

  const reload = useCallback(() => setReloadKey((k) => k + 1), []);
  const clearNotice = useCallback(() => setNotice(null), []);

  useEffect(() => {
    const ctrl = new AbortController();
    setLoading(true);
    api
      .get(`/groups/${groupId}`, { params: { currency }, signal: ctrl.signal })
      .then(({ data: d }) => {
        setData(d);
        setLoadError(null);
        setLoading(false);
      })
      .catch((err) => {
        if (isCancel(err) || err.code === "ERR_CANCELED") return;
        setLoadError({ status: err.response?.status, message: getErrorMessage(err) });
        setLoading(false);
      });
    return () => ctrl.abort();
  }, [groupId, currency, reloadKey]);

  async function runConfirm() {
    setConfirmBusy(true);
    try {
      await confirm.run();
      setConfirm(null);
    } catch (err) {
      setConfirm(null);
      setNotice({ type: "error", text: getErrorMessage(err) });
    } finally {
      setConfirmBusy(false);
    }
  }

  if (loadError && !data) {
    return (
      <div className="mx-auto max-w-lg space-y-4 py-16 text-center">
        <Alert type="error">
          {loadError.status === 404 || loadError.status === 403 ? "This group doesn't exist or you're not a member." : loadError.message}
        </Alert>
        <Link to="/groups" className={btnPrimary}><ArrowLeft size={16} aria-hidden="true" /> Back to groups</Link>
      </div>
    );
  }
  if (!data) {
    return (
      <div className="flex h-64 items-center justify-center">
        <Loader2 size={30} className="animate-spin text-neon" aria-label="Loading group" />
      </div>
    );
  }

  const { group, members, people, expenses, balances } = data;
  const cur = balances.currency;
  const isOwner = group.owner === user.id;
  const you = balances.net.find((r) => r.userId === user.id);
  const yourNet = you?.net ?? 0;
  const maxAbs = Math.max(0, ...balances.net.map((r) => Math.abs(r.net)));
  const spendCount = expenses.filter((e) => e.kind !== "settlement").length;
  const nameOf = (id) => (id === user.id ? "You" : people[id]?.name ?? "Former member");
  const meta = GROUP_TYPES[group.type] || GROUP_TYPES.other;

  function askDeleteEntry(entry) {
    setConfirm({
      title: entry.kind === "settlement" ? "Delete this payment?" : "Delete this expense?",
      body: `“${entry.description}” (${fmt(entry.amount, entry.currency)}) will be removed and balances recalculated.`,
      label: "Delete",
      run: async () => {
        await api.delete(`/groups/${groupId}/expenses/${entry.id}`);
        setNotice({ type: "success", text: "Entry deleted." });
        reload();
      },
    });
  }

  function askRemoveMember(m) {
    const self = m.id === user.id;
    setConfirm({
      title: self ? "Leave this group?" : `Remove ${m.name}?`,
      body: self
        ? "You'll lose access to this group's expenses. You can only leave when your balance is settled."
        : `${m.name} will lose access to this group. They can only be removed when their balance is settled.`,
      label: self ? "Leave group" : "Remove",
      run: async () => {
        await api.delete(`/groups/${groupId}/members/${m.id}`);
        if (self) navigate("/groups", { replace: true });
        else {
          setNotice({ type: "success", text: `${m.name} was removed.` });
          reload();
        }
      },
    });
  }

  function askDeleteGroup() {
    setConfirm({
      title: "Delete this group?",
      body: `“${group.name}” and all of its expenses and payments will be permanently deleted for every member.`,
      label: "Delete group",
      run: async () => {
        await api.delete(`/groups/${groupId}`);
        navigate("/groups", { replace: true });
      },
    });
  }

  return (
    <div className={`space-y-6 ${loading ? "opacity-80" : ""}`}>
      <Link to="/groups" className="inline-flex items-center gap-1.5 text-sm text-white/60 transition hover:text-neon">
        <ArrowLeft size={16} aria-hidden="true" /> All groups
      </Link>

      {/* Hero */}
      <section className="overflow-hidden rounded-3xl border border-white/10 bg-white/5 backdrop-blur-xl">
        <GroupCover type={group.type} className="h-40" />
        <div className="-mt-12 relative flex flex-col gap-4 px-6 pb-6 lg:flex-row lg:items-end lg:justify-between">
          <div>
            <h1 className="flex items-center gap-2 text-3xl font-extrabold tracking-tight">
              {group.name}
              {isOwner && <Crown size={18} className="text-amber-300" aria-label="You own this group" />}
            </h1>
            <div className="mt-2 flex flex-wrap items-center gap-3 text-sm text-white/60">
              <span>{meta.label}</span>
              <span aria-hidden="true">·</span>
              <MemberStack members={members} max={5} size={26} />
              <span>{members.length} member{members.length === 1 ? "" : "s"}</span>
            </div>
          </div>
          <div className="flex flex-wrap gap-2">
            <button type="button" className={btnPrimary} onClick={() => setExpenseOpen(true)}>
              <Plus size={16} aria-hidden="true" /> Add expense
            </button>
            <button type="button" className={btnGhost} onClick={() => setSettleState({})}>
              <Banknote size={16} aria-hidden="true" /> Settle up
            </button>
            <button type="button" className={btnGhost} onClick={() => setMemberOpen(true)}>
              <UserPlus size={16} aria-hidden="true" /> Add member
            </button>
            {isOwner && (
              <>
                <button type="button" className={btnGhost} onClick={() => setEditState({ mode: "edit", group })} aria-label="Edit group">
                  <Pencil size={16} />
                </button>
                <button type="button" className={`${btnGhost} hover:!border-coral/60 hover:!text-coral`} onClick={askDeleteGroup} aria-label="Delete group">
                  <Trash2 size={16} />
                </button>
              </>
            )}
          </div>
        </div>
      </section>

      <Notice notice={notice} onClose={clearNotice} />
      {loadError && <Alert type="error">{loadError.message}</Alert>}

      {/* Stats */}
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {[
          ["Group spending", fmt(balances.total, cur), "text-white", Receipt],
          [yourNet > EPS ? "You're owed" : yourNet < -EPS ? "You owe" : "Your balance", Math.abs(yourNet) < EPS ? "Settled up" : fmt(Math.abs(yourNet), cur), yourNet > EPS ? "text-neon" : yourNet < -EPS ? "text-coral" : "text-white", Scale],
          ["Members", String(members.length), "text-white", Users],
          ["Expenses logged", String(spendCount), "text-white", Wallet],
        ].map(([label, value, tone, Icon]) => (
          <div key={label} className="rounded-2xl border border-white/10 bg-white/5 p-5 backdrop-blur-xl">
            <div className="flex items-center justify-between text-sm text-white/60">
              {label}
              <span className={`flex h-9 w-9 items-center justify-center rounded-xl bg-white/5 ${tone}`}><Icon size={18} aria-hidden="true" /></span>
            </div>
            <p className={`mt-3 text-2xl font-bold ${tone}`}>{value}</p>
          </div>
        ))}
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        <div className="space-y-6 lg:col-span-2">
          {/* Ledger */}
          <Card title="Balance ledger" icon={Scale}>
            <ul className="divide-y divide-white/10">
              {balances.net.map((r) => {
                const settled = Math.abs(r.net) < EPS;
                const width = maxAbs ? Math.min(100, (Math.abs(r.net) / maxAbs) * 100) : 0;
                return (
                  <li key={r.userId} className="py-3.5">
                    <div className="flex items-center gap-3">
                      <Avatar user={r} size={38} />
                      <div className="min-w-0 flex-1">
                        <p className="truncate font-medium">
                          {r.name}
                          {r.userId === user.id && <span className="ml-2 text-xs text-neon">You</span>}
                          {!r.isMember && <span className="ml-2 rounded-full bg-white/10 px-2 py-0.5 text-xs text-white/60">Left</span>}
                        </p>
                        <p className="text-xs text-white/45">
                          Paid {fmt(r.paid, cur)} · Share {fmt(r.share, cur)}
                          {Math.abs(r.settled) >= EPS && ` · Payments ${r.settled > 0 ? "+" : "−"}${fmt(Math.abs(r.settled), cur)}`}
                        </p>
                      </div>
                      <p className={`text-right font-semibold ${settled ? "text-white/60" : r.net > 0 ? "text-neon" : "text-coral"}`}>
                        {settled ? "Settled up" : r.net > 0 ? `Gets back ${fmt(r.net, cur)}` : `Owes ${fmt(-r.net, cur)}`}
                      </p>
                    </div>
                    <div className="mt-2.5 h-1.5 overflow-hidden rounded-full bg-white/10">
                      <motion.div
                        className={`h-full rounded-full ${r.net > 0 ? "bg-neon" : "bg-coral"}`}
                        initial={{ width: 0 }}
                        animate={{ width: `${width}%` }}
                        transition={{ duration: 0.7, ease: "easeOut" }}
                      />
                    </div>
                  </li>
                );
              })}
            </ul>
          </Card>

          {/* Who owes whom */}
          <Card title="Who owes whom" icon={ArrowRight} accent="text-coral">
            {balances.transfers.length === 0 ? (
              <div className="flex flex-col items-center gap-2 py-6 text-center">
                <CheckCircle2 size={30} className="text-neon" aria-hidden="true" />
                <p className="font-semibold">Everyone is settled up</p>
                <p className="text-sm text-white/50">New expenses will show up here.</p>
              </div>
            ) : (
              <>
                <ul className="space-y-2.5">
                  {balances.transfers.map((t) => {
                    const involved = t.from === user.id || t.to === user.id;
                    return (
                      <li key={`${t.from}-${t.to}`} className="flex flex-wrap items-center gap-3 rounded-xl border border-white/10 bg-amethyst/50 px-4 py-3">
                        <Avatar user={people[t.from] ?? { name: t.fromName }} size={30} />
                        <span className="text-sm">
                          <strong>{nameOf(t.from)}</strong> {t.from === user.id ? "owe" : "owes"}{" "}
                          <strong>{nameOf(t.to)}</strong>
                        </span>
                        <ArrowRight size={14} className="text-white/30" aria-hidden="true" />
                        <span className="font-bold text-coral">{fmt(t.amount, cur)}</span>
                        <span className="ml-auto">
                          {involved ? (
                            <button type="button" className={`${btnGhost} px-3 py-1.5 text-xs`}
                              onClick={() => setSettleState({ preset: { from: t.from, to: t.to, amount: t.amount } })}>
                              <Banknote size={14} aria-hidden="true" /> Record payment
                            </button>
                          ) : (
                            <span className="text-xs text-white/40">Between others</span>
                          )}
                        </span>
                      </li>
                    );
                  })}
                </ul>
                <p className="mt-3 text-xs text-white/40">
                  {balances.transfers.length} payment{balances.transfers.length === 1 ? "" : "s"} settle every debt in this group.
                </p>
              </>
            )}
          </Card>

          {/* Paid vs share */}
          {balances.total > 0 && (
            <Card title="Paid vs fair share" icon={Wallet}>
              <PaidShareChart rows={balances.net.filter((r) => r.paid > 0 || r.share > 0)} format={(v) => fmt(v, cur)} />
            </Card>
          )}

          {/* History */}
          <Card title="Expense history" icon={Receipt}>
            {expenses.length === 0 ? (
              <div className="flex flex-col items-center gap-3 py-8 text-center">
                <Receipt size={30} className="text-white/25" aria-hidden="true" />
                <p className="text-sm text-white/55">No expenses yet.</p>
                <button type="button" className={btnPrimary} onClick={() => setExpenseOpen(true)}>
                  <Plus size={16} aria-hidden="true" /> Add the first expense
                </button>
              </div>
            ) : (
              <ul className="divide-y divide-white/10">
                {expenses.map((e) => {
                  const payment = e.kind === "settlement";
                  const Icon = payment ? Banknote : Receipt;
                  return (
                    <li key={e.id} className="flex items-center gap-3 py-3.5">
                      <span className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border ${payment ? "border-neon/40 bg-neon/10 text-neon" : "border-white/10 bg-white/5 text-white/70"}`}>
                        <Icon size={18} aria-hidden="true" />
                      </span>
                      <div className="min-w-0 flex-1">
                        <p className="truncate font-medium">
                          {payment ? `${nameOf(e.paidBy)} paid ${nameOf(e.splits[0]?.user)}` : e.description}
                        </p>
                        <p className="truncate text-xs text-white/45">
                          {payment
                            ? `Payment · ${formatDate(e.date)}`
                            : `${nameOf(e.paidBy)} paid · ${formatDate(e.date)} · ${
                                e.splitType === "equal" ? `split equally ×${e.splits.length}` : "split by percentage"
                              }`}
                        </p>
                      </div>
                      <div className="text-right">
                        <p className={`font-semibold ${payment ? "text-neon" : ""}`}>{fmt(e.amount, e.currency)}</p>
                        {e.currency !== cur && <p className="text-xs text-white/45">≈ {fmt(e.converted, cur)}</p>}
                      </div>
                      {e.canDelete && (
                        <button type="button" onClick={() => askDeleteEntry(e)} aria-label={`Delete ${e.description}`}
                          className="rounded-lg p-2 text-white/50 transition hover:bg-coral/10 hover:text-coral">
                          <Trash2 size={16} />
                        </button>
                      )}
                    </li>
                  );
                })}
              </ul>
            )}
            {expenses.length >= 200 && <p className="mt-3 text-xs text-white/40">Showing the 200 most recent entries. Balances include everything.</p>}
          </Card>
        </div>

        {/* Members */}
        <div className="space-y-6">
          <Card
            title="Members"
            icon={Users}
            action={
              <button type="button" className={`${btnGhost} px-3 py-1.5 text-xs`} onClick={() => setMemberOpen(true)}>
                <UserPlus size={14} aria-hidden="true" /> Add
              </button>
            }
          >
            <ul className="divide-y divide-white/10">
              {members.map((m) => {
                const self = m.id === user.id;
                const canRemove = !m.isOwner && (self || isOwner);
                return (
                  <li key={m.id} className="flex items-center gap-3 py-3">
                    <Avatar user={m} size={36} />
                    <div className="min-w-0 flex-1">
                      <p className="flex items-center gap-1.5 truncate text-sm font-medium">
                        {m.name}
                        {self && <span className="text-xs text-neon">You</span>}
                        {m.isOwner && <Crown size={13} className="shrink-0 text-amber-300" aria-label="Owner" />}
                      </p>
                      <p className="truncate text-xs text-white/45">{m.email}</p>
                    </div>
                    {canRemove && (
                      <button type="button" onClick={() => askRemoveMember(m)}
                        aria-label={self ? "Leave group" : `Remove ${m.name}`}
                        className="rounded-lg p-2 text-white/50 transition hover:bg-coral/10 hover:text-coral">
                        {self ? <LogOut size={16} /> : <Trash2 size={16} />}
                      </button>
                    )}
                  </li>
                );
              })}
            </ul>
          </Card>

          <Card title="How balances work" icon={Scale} accent="text-white/60">
            <ul className="space-y-2 text-xs leading-relaxed text-white/55">
              <li>Each expense is split by the rule you chose. The payer is credited and the participants are debited.</li>
              <li>Recorded payments reduce debts, so “Settle up” moves everyone toward zero.</li>
              <li>The payment list shows the fewest transfers we can find that clears every balance.</li>
              <li>Amounts in other currencies are converted at today's rates into {cur}.</li>
            </ul>
          </Card>
        </div>
      </div>

      {/* Modals */}
      <CreateGroupModal
        state={editState}
        onClose={() => setEditState(null)}
        onSaved={() => {
          setEditState(null);
          setNotice({ type: "success", text: "Group updated." });
          reload();
        }}
      />
      <AddMemberModal
        open={memberOpen}
        groupId={groupId}
        onClose={() => setMemberOpen(false)}
        onAdded={(member) => {
          setMemberOpen(false);
          setNotice({ type: "success", text: `${member.name} was added to the group.` });
          reload();
        }}
      />
      <ExpenseModal
        open={expenseOpen}
        groupId={groupId}
        members={members}
        userId={user.id}
        onClose={() => setExpenseOpen(false)}
        onSaved={() => {
          setExpenseOpen(false);
          setNotice({ type: "success", text: "Expense added and balances updated." });
          reload();
        }}
      />
      <SettleModal
        state={settleState}
        groupId={groupId}
        members={members}
        userId={user.id}
        currency={cur}
        onClose={() => setSettleState(null)}
        onSaved={() => {
          setSettleState(null);
          setNotice({ type: "success", text: "Payment recorded." });
          reload();
        }}
      />

      <Modal open={Boolean(confirm)} onClose={() => setConfirm(null)} title={confirm?.title ?? ""} maxWidth="max-w-md" closeDisabled={confirmBusy}>
        {confirm && (
          <div className="space-y-5">
            <p className="text-sm text-white/70">{confirm.body}</p>
            <div className="flex justify-end gap-2">
              <button type="button" className={btnGhost} onClick={() => setConfirm(null)} disabled={confirmBusy}>Cancel</button>
              <button type="button" className={btnDanger} onClick={runConfirm} disabled={confirmBusy}>
                {confirmBusy ? "Working…" : confirm.label}
              </button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}

export default function GroupAnalytics() {
  const { groupId } = useParams();
  return groupId ? <GroupDetail key={groupId} groupId={groupId} /> : <GroupList />;
}
