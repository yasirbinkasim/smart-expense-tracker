import { passwordStrength } from "../../utils/validators.js";

export default function PasswordStrength({ value }) {
  if (!value) return null;
  const { score, label, color } = passwordStrength(value);
  return (
    <div className="mt-2" aria-live="polite">
      <div className="flex gap-1.5">
        {[1, 2, 3, 4].map((i) => (
          <span key={i} className={`h-1.5 flex-1 rounded-full ${i <= score ? color : "bg-white/10"}`} />
        ))}
      </div>
      <p className="mt-1 text-xs text-white/50">Strength: {label}</p>
    </div>
  );
}
