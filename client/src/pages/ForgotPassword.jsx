import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Mail, MailCheck, KeyRound, ArrowLeft } from "lucide-react";
import AuthLayout from "../components/auth/AuthLayout.jsx";
import Field from "../components/auth/Field.jsx";
import Alert from "../components/auth/Alert.jsx";
import SubmitButton from "../components/auth/SubmitButton.jsx";
import api from "../api/axios.js";
import { validateEmail } from "../utils/validators.js";
import { getErrorMessage } from "../utils/errors.js";

const RESEND_SECONDS = 30;

export default function ForgotPassword() {
  const [email, setEmail] = useState("");
  const [fieldError, setFieldError] = useState(null);
  const [formError, setFormError] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [sentTo, setSentTo] = useState(null);
  const [cooldown, setCooldown] = useState(0);

  useEffect(() => {
    if (cooldown <= 0) return undefined;
    const timer = setTimeout(() => setCooldown((c) => c - 1), 1000);
    return () => clearTimeout(timer);
  }, [cooldown]);

  async function send(address) {
    setSubmitting(true);
    setFormError("");
    try {
      await api.post("/auth/forgot-password", { email: address });
      setSentTo(address);
      setCooldown(RESEND_SECONDS);
    } catch (err) {
      setFormError(getErrorMessage(err));
    } finally {
      setSubmitting(false);
    }
  }

  function onSubmit(e) {
    e.preventDefault();
    if (submitting) return;
    const problem = validateEmail(email);
    setFieldError(problem);
    if (problem) return;
    send(email.trim());
  }

  if (sentTo) {
    return (
      <AuthLayout
        title="Check your inbox"
        subtitle="We've handled your request."
        icon={MailCheck}
        footer={
          <Link to="/login" className="inline-flex items-center gap-1.5 font-semibold text-neon hover:underline">
            <ArrowLeft size={16} aria-hidden="true" /> Back to sign in
          </Link>
        }
      >
        <div className="space-y-5">
          <Alert type="success">
            If an account exists for <strong className="break-all">{sentTo}</strong>, a reset link is on its way. The
            link expires in 15 minutes and works once.
          </Alert>
          {formError && <Alert type="error">{formError}</Alert>}
          <p className="text-sm text-white/55">
            Nothing arrived? Check your spam folder, or make sure you used the email you signed up with.
          </p>
          <button
            type="button"
            disabled={cooldown > 0 || submitting}
            onClick={() => send(sentTo)}
            className="w-full rounded-xl border border-white/15 bg-white/5 px-4 py-3 font-medium text-white transition hover:border-neon/50 hover:text-neon disabled:cursor-not-allowed disabled:opacity-50"
          >
            {submitting ? "Sending…" : cooldown > 0 ? `Resend email in ${cooldown}s` : "Resend email"}
          </button>
          <button
            type="button"
            onClick={() => {
              setSentTo(null);
              setCooldown(0);
            }}
            className="w-full text-sm text-white/60 transition hover:text-neon"
          >
            Use a different email
          </button>
        </div>
      </AuthLayout>
    );
  }

  return (
    <AuthLayout
      title="Forgot your password?"
      subtitle="Enter your email and we'll send you a secure reset link."
      icon={KeyRound}
      footer={
        <Link to="/login" className="inline-flex items-center gap-1.5 font-semibold text-neon hover:underline">
          <ArrowLeft size={16} aria-hidden="true" /> Back to sign in
        </Link>
      }
    >
      <form onSubmit={onSubmit} noValidate className="space-y-5">
        {formError && <Alert type="error">{formError}</Alert>}
        <Field
          label="Email"
          icon={Mail}
          type="email"
          name="email"
          autoComplete="email"
          autoFocus
          placeholder="you@example.com"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          error={fieldError}
        />
        <SubmitButton loading={submitting} loadingText="Sending link…">
          Send reset link
        </SubmitButton>
      </form>
    </AuthLayout>
  );
}
