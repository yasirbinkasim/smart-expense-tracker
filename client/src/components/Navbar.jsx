import { useState } from "react";
import { Link, NavLink, useNavigate } from "react-router-dom";
import { AnimatePresence, motion } from "framer-motion";
import { LayoutDashboard, LogOut, Menu, ReceiptText, UserCircle, Users, Wallet, X } from "lucide-react";
import { useAuth } from "../context/AuthContext.jsx";
import CurrencySelect from "./CurrencySelect.jsx";
import Avatar from "./ui/Avatar.jsx";

const LINKS = [
  { to: "/", label: "Dashboard", icon: LayoutDashboard, end: true },
  { to: "/transactions", label: "Transactions", icon: ReceiptText },
  { to: "/groups", label: "Groups", icon: Users },
  { to: "/profile", label: "Profile", icon: UserCircle },
];

const linkCls = ({ isActive }) =>
  `flex items-center gap-2 rounded-xl px-3.5 py-2 text-sm font-medium transition ${
    isActive ? "bg-neon/15 text-neon" : "text-white/70 hover:bg-white/5 hover:text-white"
  }`;

export default function Navbar() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [menuOpen, setMenuOpen] = useState(false);
  const [signingOut, setSigningOut] = useState(false);

  async function onLogout() {
    setSigningOut(true);
    await logout();
    navigate("/login", { replace: true });
  }

  return (
    <header className="sticky top-0 z-40 border-b border-white/10 bg-amethyst/80 backdrop-blur-xl">
      <div className="mx-auto flex h-16 max-w-7xl items-center gap-4 px-4 sm:px-6">
        <Link to="/" className="flex items-center gap-2 text-lg font-extrabold tracking-tight">
          <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-neon text-amethyst shadow-[0_0_18px_rgba(0,242,254,0.45)]">
            <Wallet size={20} aria-hidden="true" />
          </span>
          <span className="hidden sm:block">
            Expense<span className="text-neon">Hub</span>
          </span>
        </Link>

        <nav aria-label="Main" className="ml-4 hidden items-center gap-1 md:flex">
          {LINKS.filter((l) => l.to !== "/profile").map(({ to, label, icon: Icon, end }) => (
            <NavLink key={to} to={to} end={end} className={linkCls}>
              <Icon size={16} aria-hidden="true" />
              {label}
            </NavLink>
          ))}
        </nav>

        <div className="ml-auto flex items-center gap-2 sm:gap-3">
          <CurrencySelect />

          <Link
            to="/profile"
            aria-label="Open your profile"
            className="flex items-center gap-2 rounded-full border border-white/10 bg-white/5 py-1 pl-1 pr-1 transition hover:border-neon/60 hover:shadow-[0_0_16px_rgba(0,242,254,0.25)] md:pr-3"
          >
            <Avatar user={user} size={32} />
            <span className="hidden max-w-[8rem] truncate text-sm font-medium md:block">{user.name.split(" ")[0]}</span>
          </Link>

          <button
            type="button"
            onClick={onLogout}
            disabled={signingOut}
            aria-label="Sign out"
            className="hidden rounded-xl border border-white/10 bg-white/5 p-2.5 text-white/70 transition hover:border-coral/60 hover:text-coral disabled:opacity-50 md:block"
          >
            <LogOut size={18} />
          </button>

          <button
            type="button"
            onClick={() => setMenuOpen((o) => !o)}
            aria-expanded={menuOpen}
            aria-label={menuOpen ? "Close menu" : "Open menu"}
            className="rounded-xl border border-white/10 bg-white/5 p-2.5 md:hidden"
          >
            {menuOpen ? <X size={18} /> : <Menu size={18} />}
          </button>
        </div>
      </div>

      <AnimatePresence>
        {menuOpen && (
          <motion.nav
            aria-label="Mobile"
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: "auto", opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            className="overflow-hidden border-t border-white/10 md:hidden"
          >
            <div className="space-y-1 p-3">
              {LINKS.map(({ to, label, icon: Icon, end }) => (
                <NavLink key={to} to={to} end={end} className={linkCls} onClick={() => setMenuOpen(false)}>
                  <Icon size={16} aria-hidden="true" />
                  {label}
                </NavLink>
              ))}
              <button
                type="button"
                onClick={onLogout}
                disabled={signingOut}
                className="flex w-full items-center gap-2 rounded-xl px-3.5 py-2 text-sm font-medium text-coral transition hover:bg-coral/10 disabled:opacity-50"
              >
                <LogOut size={16} aria-hidden="true" />
                Sign out
              </button>
            </div>
          </motion.nav>
        )}
      </AnimatePresence>
    </header>
  );
}
