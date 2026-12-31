import { useEffect, useState } from "react";

export default function Avatar({ user, size = 36, className = "" }) {
  const [failed, setFailed] = useState(false);
  useEffect(() => setFailed(false), [user?.avatarUrl]);

  const initials = (user?.name || "?")
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0].toUpperCase())
    .join("");
  const style = { width: size, height: size, fontSize: Math.max(11, size * 0.38) };

  if (user?.avatarUrl && !failed) {
    return (
      <img
        src={user.avatarUrl}
        alt=""
        onError={() => setFailed(true)}
        style={style}
        className={`shrink-0 rounded-full border border-neon/60 object-cover ${className}`}
      />
    );
  }
  return (
    <span
      aria-hidden="true"
      style={style}
      className={`flex shrink-0 items-center justify-center rounded-full border border-neon/60 bg-gradient-to-br from-neon/30 to-[#7b5cff]/40 font-bold text-white ${className}`}
    >
      {initials}
    </span>
  );
}
