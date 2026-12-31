const pad = (n) => String(n).padStart(2, "0");

// Date-only values are stored at UTC midnight, so display them in UTC to avoid off-by-one days
export function formatDate(value, options = { year: "numeric", month: "short", day: "numeric" }) {
  const d = new Date(value);
  if (!value || Number.isNaN(d.getTime())) return "-";
  return d.toLocaleDateString(undefined, { ...options, timeZone: "UTC" });
}

export function formatDateTime(value) {
  const d = new Date(value);
  if (!value || Number.isNaN(d.getTime())) return "-";
  return d.toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" });
}

export function toDateInput(value) {
  return new Date(value).toISOString().slice(0, 10);
}

// Today in the user's local calendar, formatted for <input type="date">
export function todayInput() {
  const d = new Date();
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

export function timeAgo(value) {
  const seconds = Math.max(0, Math.floor((Date.now() - new Date(value).getTime()) / 1000));
  if (seconds < 60) return "just now";
  const units = [["day", 86400], ["hour", 3600], ["minute", 60]];
  for (const [name, size] of units) {
    if (seconds >= size) {
      const n = Math.floor(seconds / size);
      return `${n} ${name}${n === 1 ? "" : "s"} ago`;
    }
  }
  return "just now";
}

export function accountAge(createdAt) {
  const days = Math.floor((Date.now() - new Date(createdAt).getTime()) / 86400000);
  if (days < 1) return "less than a day";
  if (days < 30) return `${days} day${days === 1 ? "" : "s"}`;
  if (days < 365) {
    const months = Math.floor(days / 30);
    return `${months} month${months === 1 ? "" : "s"}`;
  }
  const years = Math.floor(days / 365);
  const months = Math.floor((days % 365) / 30);
  return `${years} yr${years > 1 ? "s" : ""}${months ? ` ${months} mo` : ""}`;
}

// Drop empty values so they aren't sent as query params
export function clean(obj) {
  return Object.fromEntries(Object.entries(obj).filter(([, v]) => v !== "" && v != null));
}
