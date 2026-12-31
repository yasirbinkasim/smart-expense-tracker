import { useCallback, useEffect, useRef, useState } from "react";
import {
  Camera, CalendarClock, CircleDollarSign, KeyRound, Laptop, Loader2, LogOut, Mail,
  MonitorSmartphone, RefreshCw, Save, Smartphone, User as UserIcon,
} from "lucide-react";
import api from "../api/axios.js";
import { useAuth } from "../context/AuthContext.jsx";
import { useBudget } from "../context/BudgetContext.jsx";
import { useCurrency } from "../context/CurrencyContext.jsx";
import Alert from "../components/auth/Alert.jsx";
import Field, { PasswordField } from "../components/auth/Field.jsx";
import PasswordStrength from "../components/auth/PasswordStrength.jsx";
import Avatar from "../components/ui/Avatar.jsx";
import Card from "../components/ui/Card.jsx";
import { btnDanger, btnGhost, btnPrimary } from "../components/ui/styles.js";
import { describeDevice } from "../utils/device.js";
import { getErrorMessage } from "../utils/errors.js";
import { accountAge, formatDate, formatDateTime, timeAgo } from "../utils/format.js";
import { validateEmail, validateName, validatePassword } from "../utils/validators.js";

const MAX_AVATAR = 2 * 1024 * 1024;
const AVATAR_TYPES = ["image/jpeg", "image/png", "image/webp"];

function SessionsCard() {
  const [sessions, setSessions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [busyId, setBusyId] = useState(null);
  const [revokingAll, setRevokingAll] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const { data } = await api.get("/auth/sessions");
      setSessions(data);
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, []);
  useEffect(() => {
    load();
  }, [load]);

  async function revoke(id) {
    setBusyId(id);
    setError("");
    try {
      await api.delete(`/auth/sessions/${id}`);
      setSessions((list) => list.filter((s) => s.id !== id));
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setBusyId(null);
    }
  }

  async function revokeOthers() {
    const others = sessions.filter((s) => !s.current);
    if (!others.length) return;
    setRevokingAll(true);
    setError("");
    const results = await Promise.allSettled(others.map((s) => api.delete(`/auth/sessions/${s.id}`)));
    if (results.some((r) => r.status === "rejected")) setError("Some devices could not be signed out. Try again.");
    await load();
    setRevokingAll(false);
  }

  const otherCount = sessions.filter((s) => !s.current).length;

  return (
    <Card
      title="Active sessions"
      icon={MonitorSmartphone}
      action={
        <div className="flex gap-2">
          <button type="button" className={`${btnGhost} px-3 py-2`} onClick={load} disabled={loading} aria-label="Refresh sessions">
            <RefreshCw size={15} className={loading ? "animate-spin" : ""} />
          </button>
          <button type="button" className={`${btnDanger} px-3 py-2`} onClick={revokeOthers} disabled={!otherCount || revokingAll}>
            <LogOut size={15} aria-hidden="true" />
            {revokingAll ? "Signing out…" : "Sign out other devices"}
          </button>
        </div>
      }
    >
      {error && <div className="mb-3"><Alert type="error">{error}</Alert></div>}

      {loading && sessions.length === 0 ? (
        <div className="flex justify-center py-8"><Loader2 className="animate-spin text-neon" aria-label="Loading sessions" /></div>
      ) : sessions.length === 0 ? (
        <p className="py-6 text-center text-sm text-white/50">No active sessions found.</p>
      ) : (
        <ul className="divide-y divide-white/10">
          {sessions.map((s) => {
            const device = describeDevice(s.userAgent);
            const Icon = device.mobile ? Smartphone : Laptop;
            return (
              <li key={s.id} className="flex items-center gap-4 py-3.5">
                <span className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border ${s.current ? "border-neon/50 bg-neon/10 text-neon" : "border-white/10 bg-white/5 text-white/70"}`}>
                  <Icon size={20} aria-hidden="true" />
                </span>
                <div className="min-w-0 flex-1">
                  <p className="flex flex-wrap items-center gap-2 font-medium">
                    {device.label}
                    {s.current && <span className="rounded-full bg-neon/15 px-2 py-0.5 text-xs font-semibold text-neon">This device</span>}
                  </p>
                  <p className="truncate text-xs text-white/50" title={`Signed in ${formatDateTime(s.createdAt)}`}>
                    {s.ip || "Unknown IP"} · Active {timeAgo(s.lastUsedAt)} · Signed in {formatDate(s.createdAt)}
                  </p>
                </div>
                {s.current ? (
                  <span className="text-xs text-white/40">Use Sign out</span>
                ) : (
                  <button type="button" className={`${btnGhost} px-3 py-2 hover:!border-coral/60 hover:!text-coral`}
                    onClick={() => revoke(s.id)} disabled={busyId === s.id || revokingAll}>
                    {busyId === s.id ? "Revoking…" : "Revoke"}
                  </button>
                )}
              </li>
            );
          })}
        </ul>
      )}
      <p className="mt-3 text-xs text-white/40">Revoking a device ends its session within 15 minutes at most (when its short-lived access token expires).</p>
    </Card>
  );
}

export default function Profile() {
  const { user, setUser } = useAuth();
  const { currency, convert, ratesReady, fmt } = useCurrency();
  const { refresh: refreshBudget } = useBudget();
  const fileRef = useRef(null);

  const [details, setDetails] = useState({
    name: user.name,
    email: user.email,
    monthlyBudget: user.monthlyBudget ?? "",
  });
  const [detailErrors, setDetailErrors] = useState({});
  const [detailMsg, setDetailMsg] = useState(null);
  const [savingDetails, setSavingDetails] = useState(false);

  const [pw, setPw] = useState({ currentPassword: "", newPassword: "", confirm: "" });
  const [pwErrors, setPwErrors] = useState({});
  const [pwMsg, setPwMsg] = useState(null);
  const [savingPw, setSavingPw] = useState(false);
  const [sessionsKey, setSessionsKey] = useState(0);

  const [avatarMsg, setAvatarMsg] = useState(null);
  const [uploading, setUploading] = useState(false);

  const budgetValue = details.monthlyBudget === "" ? null : Number(details.monthlyBudget);
  const dirty =
    details.name.trim() !== user.name ||
    details.email.trim().toLowerCase() !== user.email ||
    budgetValue !== (user.monthlyBudget ?? null);

  async function onAvatar(e) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    if (!AVATAR_TYPES.includes(file.type)) return setAvatarMsg({ type: "error", text: "Use a JPEG, PNG or WebP image." });
    if (file.size > MAX_AVATAR) return setAvatarMsg({ type: "error", text: "Image must be 2 MB or smaller." });

    const body = new FormData();
    body.append("avatar", file);
    setUploading(true);
    setAvatarMsg(null);
    try {
      const { data } = await api.post("/profile/avatar", body);
      setUser(data.user);
      setAvatarMsg({ type: "success", text: "Profile photo updated." });
    } catch (err) {
      setAvatarMsg({ type: "error", text: getErrorMessage(err) });
    } finally {
      setUploading(false);
    }
  }

  async function saveDetails(e) {
    e.preventDefault();
    if (savingDetails) return;
    const errs = {
      name: validateName(details.name),
      email: validateEmail(details.email),
      monthlyBudget:
        budgetValue != null && (!Number.isFinite(budgetValue) || budgetValue < 0) ? "Enter a positive number, or leave blank" : null,
    };
    setDetailErrors(errs);
    setDetailMsg(null);
    if (Object.values(errs).some(Boolean)) return;

    setSavingDetails(true);
    try {
      const { data } = await api.patch("/profile", {
        name: details.name.trim(),
        email: details.email.trim(),
        monthlyBudget: budgetValue,
      });
      setUser(data.user);
      setDetails({ name: data.user.name, email: data.user.email, monthlyBudget: data.user.monthlyBudget ?? "" });
      setDetailMsg({ type: "success", text: "Account details saved." });
      refreshBudget();
    } catch (err) {
      setDetailMsg({ type: "error", text: getErrorMessage(err) });
    } finally {
      setSavingDetails(false);
    }
  }

  async function changePassword(e) {
    e.preventDefault();
    if (savingPw) return;
    const errs = {
      currentPassword: pw.currentPassword ? null : "Enter your current password",
      newPassword: validatePassword(pw.newPassword),
      confirm: pw.confirm !== pw.newPassword ? "Passwords do not match" : null,
    };
    setPwErrors(errs);
    setPwMsg(null);
    if (Object.values(errs).some(Boolean)) return;

    setSavingPw(true);
    try {
      const { data } = await api.post("/profile/password", {
        currentPassword: pw.currentPassword,
        newPassword: pw.newPassword,
      });
      setUser(data.user);
      setPw({ currentPassword: "", newPassword: "", confirm: "" });
      setPwMsg({ type: "success", text: data.message || "Password changed." });
      setSessionsKey((k) => k + 1); // other devices were signed out, so reload the list
    } catch (err) {
      setPwMsg({ type: "error", text: getErrorMessage(err) });
    } finally {
      setSavingPw(false);
    }
  }

  return (
    <div className="mx-auto max-w-5xl space-y-6">
      {/* Identity */}
      <section className="overflow-hidden rounded-3xl border border-white/10 bg-white/5 backdrop-blur-xl">
        <div className="relative h-28 overflow-hidden">
          <img src="https://images.unsplash.com/photo-1451187580459-43490279c0fa?w=1400&q=60" alt="" loading="lazy"
            className="h-full w-full object-cover opacity-25" />
          <div className="absolute inset-0 bg-gradient-to-t from-amethyst/90 to-transparent" />
        </div>
        <div className="-mt-12 flex flex-col items-center gap-5 px-6 pb-6 sm:flex-row sm:items-end">
          <div className="relative">
            <Avatar user={user} size={96} className="border-2 shadow-[0_0_28px_rgba(0,242,254,0.4)]" />
            <button type="button" onClick={() => fileRef.current?.click()} disabled={uploading} aria-label="Upload a new profile photo"
              className="absolute -bottom-1 -right-1 rounded-full bg-coral p-2 text-white shadow-lg transition hover:brightness-110 disabled:opacity-60">
              {uploading ? <Loader2 size={16} className="animate-spin" /> : <Camera size={16} />}
            </button>
            <input ref={fileRef} type="file" accept="image/jpeg,image/png,image/webp" hidden onChange={onAvatar} />
          </div>

          <div className="min-w-0 flex-1 text-center sm:text-left">
            <h1 className="truncate text-2xl font-bold">{user.name}</h1>
            <dl className="mt-2 flex flex-wrap justify-center gap-x-5 gap-y-1.5 text-sm text-white/65 sm:justify-start">
              <div className="flex items-center gap-1.5"><Mail size={15} aria-hidden="true" /><dt className="sr-only">Email</dt><dd>{user.email}</dd></div>
              <div className="flex items-center gap-1.5"><CalendarClock size={15} aria-hidden="true" /><dt className="sr-only">Member since</dt><dd>Joined {formatDate(user.createdAt)} · {accountAge(user.createdAt)}</dd></div>
              <div className="flex items-center gap-1.5"><CircleDollarSign size={15} aria-hidden="true" /><dt className="sr-only">Currency</dt><dd>Displaying {currency}</dd></div>
            </dl>
          </div>
        </div>
        {avatarMsg && <div className="px-6 pb-5"><Alert type={avatarMsg.type}>{avatarMsg.text}</Alert></div>}
      </section>

      <div className="grid gap-6 md:grid-cols-2">
        <Card title="Update account details" icon={UserIcon}>
          <form onSubmit={saveDetails} noValidate className="space-y-4">
            {detailMsg && <Alert type={detailMsg.type}>{detailMsg.text}</Alert>}
            <Field label="Full name" icon={UserIcon} autoComplete="name" value={details.name}
              onChange={(e) => setDetails({ ...details, name: e.target.value })} error={detailErrors.name} />
            <Field label="Email" icon={Mail} type="email" autoComplete="email" value={details.email}
              onChange={(e) => setDetails({ ...details, email: e.target.value })} error={detailErrors.email} />
            <Field
              label="Monthly budget (USD)"
              icon={CircleDollarSign}
              type="number"
              min="0"
              step="0.01"
              inputMode="decimal"
              placeholder="Leave blank for no budget"
              value={details.monthlyBudget}
              onChange={(e) => setDetails({ ...details, monthlyBudget: e.target.value })}
              error={detailErrors.monthlyBudget}
              hint={
                budgetValue && currency !== "USD" && ratesReady
                  ? `≈ ${fmt(convert(budgetValue, "USD"))} in ${currency}. Alerts fire at 80% and 100%.`
                  : "Alerts fire at 80% and 100% of this amount each month."
              }
            />
            <button type="submit" className={btnPrimary} disabled={savingDetails || !dirty}>
              <Save size={16} aria-hidden="true" />
              {savingDetails ? "Saving…" : "Save changes"}
            </button>
          </form>
        </Card>

        <Card title="Secure password change" icon={KeyRound} accent="text-coral">
          <form onSubmit={changePassword} noValidate className="space-y-4">
            {pwMsg && <Alert type={pwMsg.type}>{pwMsg.text}</Alert>}
            <PasswordField label="Current password" autoComplete="current-password" value={pw.currentPassword}
              onChange={(e) => setPw({ ...pw, currentPassword: e.target.value })} error={pwErrors.currentPassword} />
            <div>
              <PasswordField label="New password" autoComplete="new-password" value={pw.newPassword}
                onChange={(e) => setPw({ ...pw, newPassword: e.target.value })} error={pwErrors.newPassword} />
              <PasswordStrength value={pw.newPassword} />
            </div>
            <PasswordField label="Confirm new password" autoComplete="new-password" value={pw.confirm}
              onChange={(e) => setPw({ ...pw, confirm: e.target.value })} error={pwErrors.confirm} />
            <button type="submit" className={btnPrimary} disabled={savingPw}>
              <KeyRound size={16} aria-hidden="true" />
              {savingPw ? "Updating…" : "Change password"}
            </button>
            <p className="text-xs text-white/45">Changing your password signs out every other device.</p>
          </form>
        </Card>
      </div>

      <SessionsCard key={sessionsKey} />
    </div>
  );
}
