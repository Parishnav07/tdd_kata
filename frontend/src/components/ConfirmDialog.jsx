import Modal from './Modal';

/** Yes/no confirmation for destructive actions. */
export default function ConfirmDialog({ title, message, confirmLabel, cancelLabel = 'Go back', busy, onConfirm, onClose }) {
  return (
    <Modal title={title} onClose={onClose}>
      <p className="text-sm text-slate-300">{message}</p>
      <div className="mt-6 flex gap-3">
        <button type="button" className="btn-ghost flex-1" onClick={onClose}>
          {cancelLabel}
        </button>
        <button type="button" className="btn-danger flex-1" onClick={onConfirm} disabled={busy}>
          {busy ? 'Working…' : confirmLabel}
        </button>
      </div>
    </Modal>
  );
}
