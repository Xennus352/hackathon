"use client";
import { useEffect, useRef, type ReactNode } from "react";
import { Inbox, RefreshCw, X, TriangleAlert } from "lucide-react";
import { usePreferences } from "./providers";
let openModalCount = 0;
let bodyOverflowBeforeModals = "";
export function FieldMark({ compact = false }: { compact?: boolean }) {
  return (
    <svg className={`field-mark ${compact ? "field-mark-compact" : ""}`} viewBox={compact ? "30 30 60 60" : "0 0 120 120"} fill="none" aria-hidden="true">
      <circle className="field-orbit" cx="60" cy="60" r="49" stroke="currentColor" strokeWidth="1" strokeDasharray="2 7" />
      <path className="field-connection" d="M11 60H32M88 60H109M60 11V32M60 88V109" stroke="currentColor" strokeWidth="1.5" />
      <rect x="30" y="30" width="60" height="60" rx="20" className="field-mark-ground" />
      <path className="field-stem" d="M60 81V61C60 48 69 42 80 42C80 54 72 63 60 63M60 70C46 70 40 62 40 51C53 51 60 58 60 70" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" pathLength="100" />
      <path d="M45 83H75" stroke="currentColor" strokeWidth="2" strokeLinecap="round" opacity=".35" />
      <g className="field-nodes" fill="currentColor"><circle cx="11" cy="60" r="3"/><circle cx="60" cy="11" r="3"/><circle cx="109" cy="60" r="3"/><circle cx="60" cy="109" r="3"/></g>
    </svg>
  );
}
export function Spinner() {
  return <FieldMark compact />;
}
export function LoadingState({ fullScreen = false }: { fullScreen?: boolean }) {
  const { t } = usePreferences();
  return (
    <div className={`workspace-loading ${fullScreen ? "workspace-loading-full" : ""}`} role="status" aria-live="polite" aria-busy="true">
      <FieldMark />
      <div className="loading-copy"><strong>{t("loadingWorkspace")}</strong><p>{t("loadingWorkspaceHint")}</p></div>
      <span className="loading-track" aria-hidden="true"><span /></span>
    </div>
  );
}
export function Skeleton() {
  return (
    <div className="loading-surface">
      <LoadingState />
      <div className="loading-placeholders" aria-hidden="true">{[0, 1, 2, 3].map(item => <span key={item} />)}</div>
    </div>
  );
}
export function EmptyState({
  description,
  action,
}: {
  description?: string;
  action?: ReactNode;
}) {
  const { t } = usePreferences();
  return (
    <div className="empty-state">
      <span className="empty-icon">
        <Inbox size={25} strokeWidth={1.5} />
      </span>
      <h3>{t("emptyTitle")}</h3>
      <p>{description || t("emptyGeneral")}</p>
      {action}
    </div>
  );
}
export function ErrorState({
  message,
  retry,
}: {
  message: string;
  retry: () => void;
}) {
  const { t } = usePreferences();
  return (
    <div className="error-state" role="alert">
      <TriangleAlert size={23} />
      <h3>{t("loadError")}</h3>
      <p>{message}</p>
      <button className="button secondary" onClick={retry}>
        <RefreshCw size={15} />
        {t("retry")}
      </button>
    </div>
  );
}
export function Status({ value }: { value: unknown }) {
  const { t } = usePreferences();
  const s = String(value || "draft");
  return (
    <span className={`status status-${s}`}>
      <span />
      {t(s)}
    </span>
  );
}
export function Modal({
  title,
  children,
  onClose,
  wide = false,
  className = "",
  busy = false,
}: {
  title: string;
  children: ReactNode;
  onClose: () => void;
  wide?: boolean;
  className?: string;
  busy?: boolean;
}) {
  const { t } = usePreferences();
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    dialog.showModal();
    if (openModalCount === 0) bodyOverflowBeforeModals = document.body.style.overflow;
    openModalCount += 1;
    document.body.style.overflow = "hidden";
    return () => {
      dialog.close();
      openModalCount -= 1;
      if (openModalCount === 0) document.body.style.overflow = bodyOverflowBeforeModals;
    };
  }, []);
  return (
    <dialog
      ref={ref}
      className={`modal ${wide ? "modal-wide" : ""} ${className}`}
      onCancel={(event) => {
        event.preventDefault();
        if (!busy) onClose();
      }}
      onClick={(event) => {
        if (event.target !== ref.current || busy) return;
        const bounds = event.currentTarget.getBoundingClientRect();
        if (event.clientX < bounds.left || event.clientX > bounds.right ||
            event.clientY < bounds.top || event.clientY > bounds.bottom) onClose();
      }}
      aria-label={title}
    >
      <div className="modal-header">
        <h2>{title}</h2>
        <button
          className="icon-button"
          aria-label={t("close")}
          disabled={busy}
          onClick={onClose}
        >
          <X size={20} />
        </button>
      </div>
      <div className="modal-body">{children}</div>
    </dialog>
  );
}
export function ConfirmDialog({
  title,
  onConfirm,
  onClose,
  busy = false,
  error,
  destructive = false,
}: {
  title: string;
  onConfirm: () => void;
  onClose: () => void;
  busy?: boolean;
  error?: string;
  destructive?: boolean;
}) {
  const { t } = usePreferences();
  return (
    <Modal title={t("confirmAction")} onClose={onClose} busy={busy}>
      <p>{title}</p>
      {error ? <p className="form-error" role="alert">{error}</p> : null}
      <div className="form-actions">
        <button className="button secondary" disabled={busy} onClick={onClose}>
          {t("cancel")}
        </button>
        <button className={`button ${destructive ? "danger" : "primary"}`} disabled={busy} onClick={onConfirm}>
          {busy ? <Spinner /> : null}
          {t(destructive ? "delete" : "confirm")}
        </button>
      </div>
    </Modal>
  );
}
