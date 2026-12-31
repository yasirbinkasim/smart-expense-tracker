import { Link } from "react-router-dom";
import { Wallet, ShieldCheck, Users, ScanLine, Sparkles } from "lucide-react";
import AuthIllustration from "./AuthIllustration.jsx";

const FEATURES = [
  { icon: ShieldCheck, text: "Bank-grade sessions with automatic token rotation" },
  { icon: Users, text: "Split bills with roommates and trip groups" },
  { icon: ScanLine, text: "Scan receipts and auto-fill your expenses" },
  { icon: Sparkles, text: "An AI coach that reads your last 30 days" },
];

export default function AuthLayout({ title, subtitle, icon, children, footer }) {
  return (
    <div className="relative min-h-screen overflow-hidden bg-amethyst">
      <div className="pointer-events-none absolute -left-32 -top-32 h-96 w-96 rounded-full bg-neon/20 blur-[120px]" />
      <div className="pointer-events-none absolute -bottom-40 right-0 h-[28rem] w-[28rem] rounded-full bg-coral/20 blur-[140px]" />

      <div className="relative mx-auto grid min-h-screen max-w-7xl lg:grid-cols-2">
        {/* Brand / illustration panel */}
        <aside className="relative hidden flex-col justify-between overflow-hidden p-12 lg:flex">
          <img
            src="https://images.unsplash.com/photo-1554224155-6726b3ff858f?w=1200&q=60"
            alt=""
            className="pointer-events-none absolute inset-0 h-full w-full object-cover opacity-[0.07]"
          />
          <Link to="/login" className="relative flex items-center gap-2 text-xl font-extrabold tracking-tight">
            <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-neon text-amethyst">
              <Wallet size={22} aria-hidden="true" />
            </span>
            Expense<span className="text-neon">Hub</span>
          </Link>

          <div className="relative">
            <AuthIllustration icon={icon} />
            <h2 className="mt-8 text-3xl font-bold leading-tight">
              Your money, <span className="text-neon">understood.</span>
            </h2>
            <ul className="mt-6 space-y-3">
              {FEATURES.map(({ icon: Icon, text }) => (
                <li key={text} className="flex items-center gap-3 text-white/75">
                  <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-white/10 bg-white/5">
                    <Icon size={16} className="text-neon" aria-hidden="true" />
                  </span>
                  {text}
                </li>
              ))}
            </ul>
          </div>

          <p className="relative text-xs text-white/40">&copy; {new Date().getFullYear()} Expense Hub</p>
        </aside>

        {/* Form panel */}
        <main className="flex items-center justify-center px-4 py-10 sm:px-8">
          <div className="w-full max-w-md">
            <Link to="/login" className="mb-8 flex items-center justify-center gap-2 text-xl font-extrabold lg:hidden">
              <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-neon text-amethyst">
                <Wallet size={20} aria-hidden="true" />
              </span>
              Expense<span className="text-neon">Hub</span>
            </Link>

            <div className="rounded-3xl border border-white/10 bg-white/5 p-7 shadow-[0_8px_40px_rgba(0,242,254,0.10)] backdrop-blur-2xl sm:p-9">
              <h1 className="text-2xl font-bold">{title}</h1>
              {subtitle && <p className="mt-1.5 text-sm text-white/60">{subtitle}</p>}
              <div className="mt-7">{children}</div>
            </div>

            {footer && <div className="mt-6 text-center text-sm text-white/60">{footer}</div>}
          </div>
        </main>
      </div>
    </div>
  );
}
