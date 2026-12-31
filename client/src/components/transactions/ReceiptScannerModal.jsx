import { useEffect, useRef, useState } from "react";
import { isCancel } from "axios";
import { motion } from "framer-motion";
import { Camera, Loader2, ShieldCheck, UploadCloud } from "lucide-react";
import api from "../../api/axios.js";
import Alert from "../auth/Alert.jsx";
import Modal from "../ui/Modal.jsx";
import { btnGhost } from "../ui/styles.js";
import { getErrorMessage } from "../../utils/errors.js";

const MAX_BYTES = 5 * 1024 * 1024;
const TYPES = ["image/jpeg", "image/png", "image/webp"];

function ScannerBody({ onResult }) {
  const inputRef = useRef(null);
  const ctrlRef = useRef(null);
  const [preview, setPreview] = useState(null);
  const [status, setStatus] = useState("idle"); // idle | scanning | error
  const [error, setError] = useState("");
  const [dragging, setDragging] = useState(false);

  useEffect(() => () => ctrlRef.current?.abort(), []);
  useEffect(() => () => preview && URL.revokeObjectURL(preview), [preview]);

  function fail(message) {
    setStatus("error");
    setError(message);
  }

  async function scan(file) {
    if (!file) return;
    if (!TYPES.includes(file.type)) return fail("Use a JPEG, PNG or WebP image.");
    if (file.size > MAX_BYTES) return fail("Image must be 5 MB or smaller.");

    setPreview(URL.createObjectURL(file));
    setStatus("scanning");
    setError("");

    const body = new FormData();
    body.append("receipt", file);
    const ctrl = new AbortController();
    ctrlRef.current = ctrl;

    try {
      const { data } = await api.post("/ocr/scan", body, { signal: ctrl.signal, timeout: 45_000 });
      onResult(data);
    } catch (err) {
      if (isCancel(err) || err.code === "ERR_CANCELED") return;
      fail(getErrorMessage(err, "Could not read this receipt."));
    }
  }

  const scanning = status === "scanning";

  return (
    <div className="space-y-4">
      {status === "error" && <Alert type="error">{error}</Alert>}

      <div
        role="button"
        tabIndex={scanning ? -1 : 0}
        aria-label="Upload a receipt image"
        aria-disabled={scanning}
        onClick={() => !scanning && inputRef.current?.click()}
        onKeyDown={(e) => {
          if (!scanning && (e.key === "Enter" || e.key === " ")) {
            e.preventDefault();
            inputRef.current?.click();
          }
        }}
        onDragOver={(e) => {
          e.preventDefault();
          if (!scanning) setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={(e) => {
          e.preventDefault();
          setDragging(false);
          if (!scanning) scan(e.dataTransfer.files?.[0]);
        }}
        className={`relative flex min-h-[15rem] cursor-pointer flex-col items-center justify-center overflow-hidden rounded-2xl border-2 border-dashed p-6 text-center transition focus:outline-none focus-visible:ring-2 focus-visible:ring-neon/50 ${
          dragging ? "border-neon bg-neon/10" : "border-white/20 bg-white/[0.03] hover:border-neon/50"
        } ${scanning ? "cursor-progress" : ""}`}
      >
        {preview ? (
          <>
            <img src={preview} alt="Receipt preview" className="max-h-64 rounded-lg object-contain" />
            {scanning && (
              <>
                <motion.div
                  className="absolute left-0 right-0 h-0.5 bg-neon shadow-[0_0_16px_4px_rgba(0,242,254,0.7)]"
                  animate={{ top: ["4%", "96%"] }}
                  transition={{ repeat: Infinity, repeatType: "reverse", duration: 1.6, ease: "linear" }}
                />
                <div className="absolute inset-x-0 bottom-0 flex items-center justify-center gap-2 bg-amethyst/80 py-2 text-sm text-neon">
                  <Loader2 size={16} className="animate-spin" aria-hidden="true" /> Reading receipt…
                </div>
              </>
            )}
          </>
        ) : (
          <>
            <span className="flex h-14 w-14 items-center justify-center rounded-2xl border border-neon/40 bg-neon/10 shadow-[0_0_28px_rgba(0,242,254,0.25)]">
              <UploadCloud size={28} className="text-neon" aria-hidden="true" />
            </span>
            <p className="mt-4 font-semibold">Drag & drop a receipt here</p>
            <p className="mt-1 text-sm text-white/55">or click to browse · JPEG, PNG or WebP · up to 5 MB</p>
          </>
        )}
        <input
          ref={inputRef}
          type="file"
          accept="image/jpeg,image/png,image/webp"
          hidden
          onChange={(e) => {
            scan(e.target.files?.[0]);
            e.target.value = "";
          }}
        />
      </div>

      {status === "error" && (
        <button type="button" className={btnGhost} onClick={() => inputRef.current?.click()}>
          <Camera size={16} aria-hidden="true" /> Try another image
        </button>
      )}

      <ul className="space-y-1 text-xs text-white/50">
        <li>Lay the receipt flat in good light and include the total.</li>
        <li>You'll review and edit the extracted details before anything is saved.</li>
      </ul>
      <p className="flex items-start gap-2 rounded-xl border border-white/10 bg-white/5 p-3 text-xs text-white/55">
        <ShieldCheck size={15} className="mt-0.5 shrink-0 text-neon" aria-hidden="true" />
        The image is sent to Google's Gemini API to be read and isn't stored by this app. In demo mode nothing is sent.
      </p>
    </div>
  );
}

export default function ReceiptScannerModal({ open, onClose, onResult }) {
  return (
    <Modal open={open} onClose={onClose} title="AI receipt scanner" maxWidth="max-w-xl">
      <ScannerBody onResult={onResult} />
    </Modal>
  );
}
