import { useEffect, useRef, useState } from "react";
import { Check, ChevronDown, Download, FileSpreadsheet, FileText, Loader2 } from "lucide-react";
import Alert from "../auth/Alert.jsx";
import { btnGhost } from "../ui/styles.js";
import { downloadFile } from "../../utils/download.js";
import { getErrorMessage } from "../../utils/errors.js";

const FORMATS = [
  { kind: "pdf", label: "Export to PDF", hint: "Formatted statement", icon: FileText },
  { kind: "csv", label: "Export to CSV", hint: "Open in Excel or Sheets", icon: FileSpreadsheet },
];

export default function ExportMenu({ params, currency, disabled }) {
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(null);
  const [done, setDone] = useState(null);
  const [error, setError] = useState("");
  const ref = useRef(null);

  useEffect(() => {
    if (!open) return undefined;
    const onClick = (e) => !ref.current?.contains(e.target) && setOpen(false);
    const onKey = (e) => e.key === "Escape" && setOpen(false);
    document.addEventListener("mousedown", onClick);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onClick);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  async function run(kind) {
    setBusy(kind);
    setError("");
    setDone(null);
    try {
      await downloadFile(`/transactions/export/${kind}`, { ...params, currency }, `statement.${kind}`);
      setDone(kind);
      setTimeout(() => setDone(null), 2500);
    } catch (err) {
      setError(getErrorMessage(err, "Export failed. Please try again."));
    } finally {
      setBusy(null);
    }
  }

  return (
    <div ref={ref} className="relative">
      <button type="button" className={btnGhost} onClick={() => setOpen((o) => !o)} aria-haspopup="menu" aria-expanded={open} disabled={disabled}>
        <Download size={16} aria-hidden="true" /> Export
        <ChevronDown size={14} className={`transition ${open ? "rotate-180" : ""}`} aria-hidden="true" />
      </button>

      {open && (
        <div role="menu" className="absolute right-0 z-30 mt-2 w-72 rounded-2xl border border-white/10 bg-[#241942]/95 p-2 shadow-[0_12px_40px_rgba(0,0,0,0.45)] backdrop-blur-2xl">
          <p className="px-3 py-2 text-xs text-white/50">Uses your current filters. Amounts are converted to {currency}.</p>
          {FORMATS.map(({ kind, label, hint, icon: Icon }) => (
            <button
              key={kind}
              type="button"
              role="menuitem"
              disabled={Boolean(busy)}
              onClick={() => run(kind)}
              className="flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left transition hover:bg-white/10 disabled:opacity-60"
            >
              <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-white/5 text-neon">
                <Icon size={18} aria-hidden="true" />
              </span>
              <span className="flex-1">
                <span className="block text-sm font-semibold">{label}</span>
                <span className="block text-xs text-white/50">{hint}</span>
              </span>
              {busy === kind && <Loader2 size={16} className="animate-spin text-neon" aria-label="Preparing file" />}
              {done === kind && <Check size={16} className="text-neon" aria-label="Downloaded" />}
            </button>
          ))}
          {error && <div className="p-2"><Alert type="error">{error}</Alert></div>}
        </div>
      )}
    </div>
  );
}
