import { useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { Mail, Lock, ShieldCheck } from "lucide-react";
import AuthLayout from "../components/auth/AuthLayout.jsx";
import Field, { PasswordField } from "../components/auth/Field.jsx";
import Alert from "../components/auth/Alert.jsx";
import SubmitButton from "../components/auth/SubmitButton.jsx";
import { useAuth } from "../context/AuthContext.jsx";
import { validateEmail } from "../utils/validators.js";
import { getErrorMessage } from "../utils/errors.js";

export default function Login() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const from = location.state?.from?.pathname || "/";
  const notice = location.state?.notice;

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [errors, setErrors] = useState({});
  const [formError, setFormError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  async function onSubmit(e) {
    e.preventDefault();
    if (submitting) return;

    const next = {
      email: validateEmail(email),
      password: password ? null : "Password is required",
    };
    setErrors(next);
    setFormError("");
    if (next.email || next.password) return;

    setSubmitting(true);
    try {
      await login(email.trim(), password);
      navigate(from, { replace: true });
    } catch (err) {
      setFormError(getErrorMessage(err));
      setSubmitting(false);
    }
  }

  return (
    <AuthLayout
      title="Welcome back"
      subtitle="Sign in to your financial hub."
      icon={ShieldCheck}
      footer={
        <>
          New to Expense Hub?{" "}
          <Link to="/signup" className="font-semibold text-neon hover:underline">
            Create an account
          </Link>
        </>
      }
    >
      <form onSubmit={onSubmit} noValidate className="space-y-5">
        {notice && <Alert type="success">{notice}</Alert>}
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
          error={errors.email}
        />

        <div>
          <PasswordField
            label="Password"
            icon={Lock}
            name="password"
            autoComplete="current-password"
            placeholder="Your password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            error={errors.password}
          />
          <div className="mt-2 text-right">
            <Link to="/forgot-password" className="text-sm text-white/60 transition hover:text-neon">
              Forgot password?
            </Link>
          </div>
        </div>

        <SubmitButton loading={submitting} loadingText="Signing in…">
          Sign in
        </SubmitButton>
      </form>
    </AuthLayout>
  );
}
