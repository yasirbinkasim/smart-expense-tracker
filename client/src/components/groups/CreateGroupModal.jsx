import { useState } from "react";
import api from "../../api/axios.js";
import Alert from "../auth/Alert.jsx";
import Modal from "../ui/Modal.jsx";
import { btnGhost, btnPrimary, inputCls } from "../ui/styles.js";
import { GROUP_TYPES } from "./GroupCover.jsx";
import { getErrorMessage } from "../../utils/errors.js";

function GroupForm({ mode, group, onClose, onSaved }) {
  const [name, setName] = useState(group?.name ?? "");
  const [type, setType] = useState(group?.type ?? "roommates");
  const [error, setError] = useState("");
  const [fieldError, setFieldError] = useState("");
  const [saving, setSaving] = useState(false);

  async function onSubmit(e) {
    e.preventDefault();
    if (saving) return;
    const trimmed = name.trim();
    if (trimmed.length < 2) return setFieldError("Group name must be at least 2 characters");
    if (trimmed.length > 80) return setFieldError("Group name is too long (max 80)");
    setFieldError("");
    setError("");
    setSaving(true);
    try {
      const { data } =
        mode === "edit"
          ? await api.patch(`/groups/${group.id}`, { name: trimmed, type })
          : await api.post("/groups", { name: trimmed, type });
      onSaved(data.group, mode);
    } catch (err) {
      setError(getErrorMessage(err));
      setSaving(false);
    }
  }

  return (
    <form onSubmit={onSubmit} noValidate className="space-y-5">
      {error && <Alert type="error">{error}</Alert>}

      <div>
        <label htmlFor="group-name" className="mb-1.5 block text-sm font-medium text-white/80">
          Group name
          {fieldError && <span role="alert" className="ml-2 text-xs font-normal text-coral">{fieldError}</span>}
        </label>
        <input
          id="group-name"
          className={inputCls}
          placeholder="e.g. Flat 4B, Goa trip 2026"
          value={name}
          maxLength={80}
          autoFocus
          onChange={(e) => setName(e.target.value)}
        />
      </div>

      <fieldset>
        <legend className="mb-1.5 text-sm font-medium text-white/80">Type</legend>
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
          {Object.entries(GROUP_TYPES).map(([key, meta]) => {
            const Icon = meta.icon;
            const active = type === key;
            return (
              <button
                key={key}
                type="button"
                aria-pressed={active}
                onClick={() => setType(key)}
                className={`flex flex-col items-center gap-1.5 rounded-xl border px-2 py-3 text-xs font-medium transition ${
                  active ? "border-neon bg-neon/10 text-neon shadow-[0_0_18px_rgba(0,242,254,0.2)]" : "border-white/10 bg-white/5 text-white/70 hover:border-white/30"
                }`}
              >
                <Icon size={20} aria-hidden="true" />
                {meta.label}
              </button>
            );
          })}
        </div>
      </fieldset>

      <div className="flex justify-end gap-2 pt-1">
        <button type="button" className={btnGhost} onClick={onClose} disabled={saving}>Cancel</button>
        <button type="submit" className={btnPrimary} disabled={saving}>
          {saving ? "Saving…" : mode === "edit" ? "Save changes" : "Create group"}
        </button>
      </div>
    </form>
  );
}

export default function CreateGroupModal({ state, onClose, onSaved }) {
  return (
    <Modal open={Boolean(state)} onClose={onClose} title={state?.mode === "edit" ? "Edit group" : "Create a new group"} maxWidth="max-w-md">
      {state && <GroupForm mode={state.mode} group={state.group} onClose={onClose} onSaved={onSaved} />}
    </Modal>
  );
}
