import { forwardRef, useId, useState } from "react";
import { Eye, EyeOff } from "lucide-react";

const Field = forwardRef(function Field(
  { label, icon: Icon, error, hint, right, id, className = "", ...props },
  ref
) {
  const autoId = useId();
  const inputId = id ?? autoId;
  const describedBy = error ? `${inputId}-error` : hint ? `${inputId}-hint` : undefined;

  return (
    <div>
      <label htmlFor={inputId} className="mb-1.5 block text-sm font-medium text-white/80">
        {label}
      </label>
      <div className="relative">
        {Icon && (
          <Icon
            size={18}
            aria-hidden="true"
            className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-white/40"
          />
        )}
        <input
          ref={ref}
          id={inputId}
          aria-invalid={error ? "true" : "false"}
          aria-describedby={describedBy}
          className={[
            "w-full rounded-xl border bg-amethyst/70 py-2.5 text-white placeholder-white/30 outline-none transition focus:ring-2",
            Icon ? "pl-11" : "pl-3.5",
            right ? "pr-11" : "pr-3.5",
            error
              ? "border-coral/70 focus:border-coral focus:ring-coral/25"
              : "border-white/10 focus:border-neon focus:ring-neon/25",
            className,
          ].join(" ")}
          {...props}
        />
        {right && <div className="absolute right-2 top-1/2 -translate-y-1/2">{right}</div>}
      </div>
      {error ? (
        <p id={`${inputId}-error`} role="alert" className="mt-1.5 text-xs text-coral">
          {error}
        </p>
      ) : hint ? (
        <p id={`${inputId}-hint`} className="mt-1.5 text-xs text-white/45">
          {hint}
        </p>
      ) : null}
    </div>
  );
});

export default Field;

export const PasswordField = forwardRef(function PasswordField(props, ref) {
  const [visible, setVisible] = useState(false);
  return (
    <Field
      ref={ref}
      {...props}
      type={visible ? "text" : "password"}
      right={
        <button
          type="button"
          onClick={() => setVisible((v) => !v)}
          aria-label={visible ? "Hide password" : "Show password"}
          aria-pressed={visible}
          className="rounded-lg p-1.5 text-white/55 transition hover:text-neon focus:outline-none focus-visible:ring-2 focus-visible:ring-neon/50"
        >
          {visible ? <EyeOff size={18} /> : <Eye size={18} />}
        </button>
      }
    />
  );
});
