import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { Droplets, Plus, X, Inbox, AlertTriangle } from 'lucide-react';
import { label } from '../lib/domain';
export function Logo() {
  return (
    <Link className="logo" to="/" aria-label="Hydroloo home">
      <img src="/logo.svg" alt="" />
      <span>
        hydroloo<span className="logo-dot">.</span>
      </span>
    </Link>
  );
}
export function Badge({ value }: { value: string }) {
  return <span className={`badge badge-${value}`}>{label(value)}</span>;
}
export function PageHeader({
  eyebrow = 'WORKSPACE',
  title,
  description,
  action,
}: {
  eyebrow?: string;
  title: string;
  description: string;
  action?: ReactNode;
}) {
  return (
    <div className="page-heading">
      <div>
        <div className="eyebrow">{eyebrow}</div>
        <h1>{title}</h1>
        <p>{description}</p>
      </div>
      {action}
    </div>
  );
}
export function AddButton({ onClick, children }: { onClick: () => void; children: ReactNode }) {
  return (
    <button className="button primary" onClick={onClick}>
      <Plus size={18} />
      {children}
    </button>
  );
}
export function Empty({
  title = 'No records yet',
  children,
}: {
  title?: string;
  children?: ReactNode;
}) {
  return (
    <div className="empty">
      <Inbox size={30} />
      <h3>{title}</h3>
      <p>{children || 'Add your first record to get started.'}</p>
    </div>
  );
}
export function Notice({ children, error = false }: { children: ReactNode; error?: boolean }) {
  return (
    <div className={`notice ${error ? 'error' : ''}`} role={error ? 'alert' : undefined}>
      {error ? <AlertTriangle size={19} /> : <Droplets size={19} />}
      <div>{children}</div>
    </div>
  );
}
export function Modal({
  title,
  children,
  onClose,
  busy = false,
}: {
  title: string;
  children: ReactNode;
  onClose: () => void;
  busy?: boolean;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    ref.current?.showModal();
    const old = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = old;
    };
  }, []);
  return (
    <dialog
      ref={ref}
      onCancel={(event) => {
        event.preventDefault();
        if (!busy) onClose();
      }}
      aria-labelledby="dialog-title"
    >
      <div className="modal-head">
        <h2 id="dialog-title">{title}</h2>
        <button className="icon-button" aria-label="Close dialog" onClick={onClose} disabled={busy}>
          <X />
        </button>
      </div>
      {children}
    </dialog>
  );
}
export function DeleteDialog({
  name,
  cascade,
  onClose,
  onDelete,
}: {
  name: string;
  cascade?: boolean;
  onClose: () => void;
  onDelete: () => Promise<void>;
}) {
  const [busy, setBusy] = useState(false),
    [error, setError] = useState('');
  return (
    <Modal title="Delete this record?" onClose={onClose} busy={busy}>
      <div className="modal-body">
        <p>
          <strong>{name}</strong> will be permanently removed from the shared demo.
        </p>
        {cascade && (
          <p>
            Its maintenance history, water-quality records, and issue reports will also be deleted.
          </p>
        )}
        <p>This affects every visitor and cannot be undone.</p>
        {error && <Notice error>{error}</Notice>}
      </div>
      <div className="modal-actions">
        <button className="button" disabled={busy} onClick={onClose}>
          Cancel
        </button>
        <button
          className="button danger"
          disabled={busy}
          onClick={async () => {
            setBusy(true);
            try {
              await onDelete();
              onClose();
            } catch (e) {
              setError((e as Error).message);
              setBusy(false);
            }
          }}
        >
          {busy ? 'Deleting…' : 'Delete permanently'}
        </button>
      </div>
    </Modal>
  );
}
export const SafetyNote = () => (
  <p className="safety-note">
    Hydroloo organizes recorded information. Maintenance status and measurements do not establish
    drinking-water safety. Consult qualified water treatment and testing professionals.
  </p>
);
