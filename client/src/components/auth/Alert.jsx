import { AlertCircle, CheckCircle2, Info } from "lucide-react";

const STYLES = {
  error: { box: "border-coral/30 bg-coral/10 text-coral", icon: AlertCircle, role: "alert" },
  success: { box: "border-neon/30 bg-neon/10 text-neon", icon: CheckCircle2, role: "status" },
  info: { box: "border-white/15 bg-white/5 text-white/80", icon: Info, role: "status" },
};

export default function Alert({ type = "info", children }) {
  if (!children) return null;
  const { box, icon: Icon, role } = STYLES[type];
  return (
    <div role={role} className={`flex items-start gap-2.5 rounded-xl border px-3.5 py-3 text-sm ${box}`}>
      <Icon size={18} className="mt-0.5 shrink-0" aria-hidden="true" />
      <div>{children}</div>
    </div>
  );
}
