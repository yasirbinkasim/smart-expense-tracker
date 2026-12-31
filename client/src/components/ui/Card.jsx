export default function Card({ title, icon: Icon, action, children, className = "", accent = "text-neon" }) {
  return (
    <section
      className={`rounded-2xl border border-white/10 bg-white/5 p-5 shadow-[0_8px_32px_rgba(0,242,254,0.06)] backdrop-blur-xl ${className}`}
    >
      {(title || action) && (
        <header className="mb-4 flex items-center justify-between gap-3">
          <h2 className="flex items-center gap-2 text-base font-semibold">
            {Icon && <Icon size={18} className={accent} aria-hidden="true" />}
            {title}
          </h2>
          {action}
        </header>
      )}
      {children}
    </section>
  );
}
