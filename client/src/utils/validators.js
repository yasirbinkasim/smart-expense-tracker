export const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function validateEmail(value) {
  const v = value.trim();
  if (!v) return "Email is required";
  if (v.length > 254 || !EMAIL_RE.test(v)) return "Enter a valid email address";
  return null;
}

// Matches the server rules: 8 to 72 characters
export function validatePassword(value) {
  if (!value) return "Password is required";
  if (value.length < 8) return "Use at least 8 characters";
  if (value.length > 72) return "Password is too long (max 72 characters)";
  return null;
}

export function validateName(value) {
  const v = value.trim();
  if (!v) return "Name is required";
  if (v.length < 2) return "Name must be at least 2 characters";
  if (v.length > 80) return "Name is too long (max 80 characters)";
  return null;
}

const LEVELS = [
  { label: "Too weak", color: "bg-coral" },
  { label: "Weak", color: "bg-coral" },
  { label: "Fair", color: "bg-amber-400" },
  { label: "Good", color: "bg-neon/70" },
  { label: "Strong", color: "bg-neon" },
];

export function passwordStrength(value) {
  if (!value) return { score: 0, ...LEVELS[0], label: "" };
  let points = 0;
  if (value.length >= 8) points++;
  if (value.length >= 12) points++;
  if (/[a-z]/.test(value) && /[A-Z]/.test(value)) points++;
  if (/\d/.test(value)) points++;
  if (/[^A-Za-z0-9]/.test(value)) points++;
  const score = Math.min(points, 4);
  return { score, ...LEVELS[score] };
}
