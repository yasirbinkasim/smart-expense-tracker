import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Mail, Lock, User, UserPlus } from "lucide-react";
import AuthLayout from "../components/auth/AuthLayout.jsx";
import Field, { PasswordField } from "../components/auth/Field.jsx";
import PasswordStrength from "../components/auth/PasswordStrength.jsx";
import Alert from "../components/auth/Alert.jsx";
import SubmitButton from "../components/auth/SubmitButton.jsx";
import { useAuth } from "../context/AuthContext.jsx";
import { validateEmail, validateName, validatePassword } from "../utils/validators.js";
import { getErrorMessage } from "../utils/errors.js";

export default function Signup() {
  const { signup } = useAuth();
  const navigate = useNavigate();

  const [form, setForm] = useState({ name: "", email: "", password: "", confirm: "" });
  const [errors, setErrors] = useState({});
  const [formError, setFormError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const set = (key) => (e) => setForm((f) => ({ ...f, [key]: e.target.value }));

  async function onSubmit(e) {
    e.preventDefault();
    if (submitting) return;

    const next = {
      name: validateName(form.name),
      email: validateEmail(form.email),
      password: validatePassword(form.password),
      confirm: form.confirm !== form.password ? "Passwords do not match" : null,
    };
    setErrors(next);
    setFormError("");
    if (Object.values(next).some(Boolean)) return;

    setSubmitting(true);
    try {
      await signup(form.name.trim(), form.email.trim(), form.password);
      navigate("/", { replace: true });
    } catch (err) {
      setFormError(getErrorMessage(err));
      setSubmitting(false);
    }
  }

  return (
    <AuthLayout
      title="Create your account"
      subtitle="Start tracking, splitting and forecasting in minutes."
      icon={UserPlus}
      footer={
        <>
          Already have an account?{" "}
          <Link to="/login" className="font-semibold text-neon hover:underline">
            Sign in
          </Link>
        </>
      }
    >
      <form onSubmit={onSubmit} noValidate className="space-y-5">
        {formError && <Alert type="error">{formError}</Alert>}

        <Field
          label="Full name"
          icon={User}
          name="name"
          autoComplete="name"
          autoFocus
          placeholder="Ada Lovelace"
          value={form.name}
          onChange={set("name")}
          error={errors.name}
        />

        <Field
          label="Email"
          icon={Mail}
          type="email"
          name="email"
          autoComplete="email"
          placeholder="you@example.com"
          value={form.email}
          onChange={set("email")}
          error={errors.email}
        />

        <div>
          <PasswordField
            label="Password"
            icon={Lock}
            name="password"
            autoComplete="new-password"
            placeholder="At least 8 characters"
            value={form.password}
            onChange={set("password")}
            error={errors.password}
          />
          <PasswordStrength value={form.password} />
        </div>

        <PasswordField
          label="Confirm password"
          icon={Lock}
          name="confirm"
          autoComplete="new-password"
          placeholder="Repeat your password"
          value={form.confirm}
          onChange={set("confirm")}
          error={errors.confirm}
        />

        <SubmitButton loading={submitting} loadingText="Creating account…">
          Create account
        </SubmitButton>
      </form>
    </AuthLayout>
  );
}
