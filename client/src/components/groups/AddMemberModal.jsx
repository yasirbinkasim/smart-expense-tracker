import { useState } from "react";
import { Mail } from "lucide-react";
import api from "../../api/axios.js";
import Alert from "../auth/Alert.jsx";
import Field from "../auth/Field.jsx";
import Modal from "../ui/Modal.jsx";
import { btnGhost, btnPrimary } from "../ui/styles.js";
import { getErrorMessage } from "../../utils/errors.js";
import { validateEmail } from "../../utils/validators.js";

function MemberForm({ groupId, onClose, onAdded }) {
  const [email, setEmail] = useState("");
  const [fieldError, setFieldError] = useState(null);
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  async function onSubmit(e) {
    e.preventDefault();
    if (saving) return;
    const problem = validateEmail(email);
    setFieldError(problem);
    setError("");
    if (problem) return;
    setSaving(true);
    try {
      const { data } = await api.post(`/groups/${groupId}/members`, { email: email.trim() });
      onAdded(data.member);
    } catch (err) {
      setError(getErrorMessage(err));
      setSaving(false);
    }
  }

  return (
    <form onSubmit={onSubmit} noValidate className="space-y-5">
      {error && <Alert type="error">{error}</Alert>}
      <Field
        label="Member's email"
        icon={Mail}
        type="email"
        autoFocus
        placeholder="friend@example.com"
        value={email}
        onChange={(e) => setEmail(e.target.value)}
        error={fieldError}
        hint="They need an Expense Hub account with this email."
      />
      <div className="flex justify-end gap-2">
        <button type="button" className={btnGhost} onClick={onClose} disabled={saving}>Cancel</button>
        <button type="submit" className={btnPrimary} disabled={saving}>{saving ? "Adding…" : "Add member"}</button>
      </div>
    </form>
  );
}

export default function AddMemberModal({ open, groupId, onClose, onAdded }) {
  return (
    <Modal open={open} onClose={onClose} title="Add a member" maxWidth="max-w-md">
      {open && <MemberForm groupId={groupId} onClose={onClose} onAdded={onAdded} />}
    </Modal>
  );
}
