import { useEffect, useState } from "react";
import { Link, useLocation, useNavigate, useSearchParams } from "react-router-dom";
import { Lock, KeyRound, ShieldAlert, ShieldCheck } from "lucide-react";
import AuthLayout from "../components/auth/AuthLayout.jsx";
import { PasswordField } from "../components/auth/Field.jsx";
import PasswordStrength from "../components/auth/PasswordStrength.jsx";
import Alert from "../components/auth/Alert.jsx";
import SubmitButton from "../components/auth/SubmitButton.jsx";
import api from "../api/axios.js";
import { validatePassword } from "../utils/validators.js";
import { getErrorMessage } from "../utils/errors.js";

const TOKEN_RE = /^[a-f\d]{64}$/i;
const UID_RE = /^[a-f\d]{24}$/i;
const REDIRECT_MS = 4000;
const LOGIN_NOTICE = "Password updated. Sign in with your new password.";

export default function ResetPassword() {
  const navigate = useNavigate();
  const location = useLocation();
  const [params] = useSearchParams();

  // Capture the link credentials once, then strip them from the address bar
  // so the token doesn't linger in browser history or leak through referrers.
  const [creds] = useState(() => ({
    token: params.get("token") ?? "",
    uid: params.get("uid") ?? "",
  }));
  useEffect(() => {
    if (params.has("token") || params.has("uid")) navigate(location.pathname, { replace: true });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const linkLooksValid = TOKEN_RE.test(creds.token) && UID_RE.test(creds.uid);

  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [errors, setErrors] = useState({});
  const [formError, setFormError] = useState("");
  const [linkRejected, setLinkRejected] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [done, setDone] = useState(false);

  useEffect(() => {
    if (!done) return undefined;
    const timer = setTimeout(() => navigate("/login", { replace: true, state: { notice: LOGIN_NOTICE } }), REDIRECT_MS);
    return () => clearTimeout(timer);
  }, [done, navigate]);

  async function onSubmit(e) {
    e.preventDefault();
    if (submitting) return;

    const next = {
      password: validatePassword(password),
      confirm: confirm !== password ? "Passwords do not match" : null,
    };
    setErrors(next);
    setFormError("");
    if (next.password || next.confirm) return;

    setSubmitting(true);
    try {
      await api.post("/auth/reset-password", { uid: creds.uid, token: creds.token, password });
      setDone(true);
    } catch (err) {
      if (err.response?.status === 400 && /link|expired/i.test(err.response?.data?.message ?? "")) {
        setLinkRejected(true);
      }
      setFormError(getErrorMessage(err));
    } finally {
      setSubmitting(false);
    }
  }

  if (!linkLooksValid || linkRejected) {
    return (
      <AuthLayout
        title="Reset link not valid"
        subtitle="This link is incomplete, expired, or has already been used."
        icon={ShieldAlert}
        footer={
          <Link to="/login" className="font-semibold text-neon hover:underline">
            Back to sign in
          </Link>
        }
      >
        <div className="space-y-5">
          <Alert type="error">{formError || "For your security, reset links expire after 15 minutes and work only once."}</Alert>
          <Link
            to="/forgot-password"
            className="flex w-full items-center justify-center rounded-xl bg-neon px-4 py-3 font-semibold text-amethyst shadow-[0_0_24px_rgba(0,242,254,0.35)] transition hover:brightness-110"
          >
            Request a new link
          </Link>
        </div>
      </AuthLayout>
    );
  }

  if (done) {
    return (
      <AuthLayout
        title="Password updated"
        subtitle="You're all set."
        icon={ShieldCheck}
        footer={<span>Redirecting to sign in…</span>}
      >
        <div className="space-y-5">
          <Alert type="success">
            Your password was changed and every device was signed out. Sign in with your new password.
          </Alert>
          <button
            type="button"
            onClick={() => navigate("/login", { replace: true, state: { notice: LOGIN_NOTICE } })}
            className="w-full rounded-xl bg-neon px-4 py-3 font-semibold text-amethyst shadow-[0_0_24px_rgba(0,242,254,0.35)] transition hover:brightness-110"
          >
            Continue to sign in
          </button>
        </div>
      </AuthLayout>
    );
  }

  return (
    <AuthLayout
      title="Choose a new password"
      subtitle="Pick something strong that you don't use anywhere else."
      icon={KeyRound}
      footer={
        <Link to="/login" className="font-semibold text-neon hover:underline">
          Back to sign in
        </Link>
      }
    >
      <form onSubmit={onSubmit} noValidate className="space-y-5">
        {formError && <Alert type="error">{formError}</Alert>}

        <div>
          <PasswordField
            label="New password"
            icon={Lock}
            name="password"
            autoComplete="new-password"
            autoFocus
            placeholder="At least 8 characters"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            error={errors.password}
          />
          <PasswordStrength value={password} />
        </div>

        <PasswordField
          label="Confirm new password"
          icon={Lock}
          name="confirm"
          autoComplete="new-password"
          placeholder="Repeat your new password"
          value={confirm}
          onChange={(e) => setConfirm(e.target.value)}
          error={errors.confirm}
        />

        <SubmitButton loading={submitting} loadingText="Updating password…">
          Update password
        </SubmitButton>
      </form>
    </AuthLayout>
  );
}
