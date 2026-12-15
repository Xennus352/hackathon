"use client";
import Image from "next/image";
import { useEffect, useState } from "react";
import {
  ArrowUpRight,
  BookOpen,
  Check,
  Download,
  FileText,
  MessageSquare,
  Play,
  ShieldCheck,
  Upload,
  Archive,
  Pencil,
  Trash2,
  Zap,
  Eye,
  User,
  Mail,
  Phone,
  MapPin as MapPinIcon,
} from "lucide-react";
import { toast } from "sonner";
import { api, dataService } from "@/src/lib/appwrite/databases";
import { fileObjectUrl } from "@/src/lib/appwrite/storage";
import {
  str,
  strings,
  type Page,
  type Row,
  type StaffProfile,
} from "@/src/lib/appwrite/types";
import type { Resource } from "@/src/lib/resources";
import { usePreferences } from "./providers";
import { Spinner, Status, ConfirmDialog, Modal } from "./ui";
export function RecordDetail({
  resource,
  record,
  profile,
  onClose,
  onChanged,
  onEdit,
  onDelete,
  onShopReview,
}: {
  resource: Resource;
  record: Row;
  profile: StaffProfile;
  onClose: () => void;
  onChanged: () => void;
  onEdit?: () => void;
  onDelete?: () => void;
  onShopReview?: (status: "verified" | "rejected" | "suspended") => void;
}) {
  const { t, language } = usePreferences();
  const [busy, setBusy] = useState(false);
  const [actionError, setActionError] = useState("");
  const [assignments, setAssignments] = useState<Row[]>([]);
  const [notes, setNotes] = useState(str(record, "officerComments"));
  const [status, setStatus] = useState(record.status || "submitted");
  const [officer, setOfficer] = useState(str(record, "assignedOfficerId"));
  const [officers, setOfficers] = useState<Row[]>([]);
  const [children, setChildren] = useState<Row[]>([]);
  const [loadError, setLoadError] = useState("");
  const [comment, setComment] = useState("");
  const [reason, setReason] = useState("");
  const [confirm, setConfirm] = useState<{
    label: string;
    action: () => Promise<void>;
  } | null>(null);
  const [preview, setPreview] = useState<{
    url: string;
    mime: string;
    name: string;
  } | null>(null);
  const table = resource.table;
  const admin = ["super_admin", "department_admin"].includes(profile.role);
  const report = table === "crop_reports";
  const knowledge = table === "knowledge_documents";
  const isStaff = table === "staff_profiles";
  useEffect(() => {
    let active = true;
    const load = async () => {
      if (isStaff) {
        const assigned = await dataService.list("officer_assignments", `parent=${record.$id}`);
        if (active) setAssignments(assigned.rows);
      }
      if (report) {
        const comments = await api<Page>(`/reports/${record.$id}/comments`);
        if (active) setChildren(comments.rows);
        if (admin) {
          let page = 1;
          const staff: Row[] = [];
          let total = 0;
          do {
            const result = await dataService.list(
              "staff_profiles",
              `page=${page++}`,
            );
            staff.push(...result.rows);
            total = result.total;
          } while (staff.length < total);
          if (active)
            setOfficers(
              staff.filter(
                (o) =>
                  o.role === "agriculture_officer" &&
                  o.active &&
                  strings(o, "townships").includes(str(record, "township")),
              ),
            );
        }
      }
      if (table === "orders" && record.source !== "shop_orders") {
        const result = await dataService.list(
          "order_items",
          `parent=${record.$id}`,
        );
        if (active) setChildren(result.rows);
      }
      if (knowledge) {
        let page = 1;
        const chunks: Row[] = [];
        let total = 0;
        do {
          const result = await dataService.list(
            "knowledge_chunks",
            `parent=${record.$id}&page=${page++}`,
          );
          chunks.push(...result.rows);
          total = result.total;
        } while (chunks.length < total);
        if (active)
          setChildren(
            chunks
              .filter((c) => c.runId === record.processingRunId)
              .sort((a, b) => Number(a.position) - Number(b.position)),
          );
      }
    };
    load().catch((e) => {
      if (active) setLoadError(e.message);
    });
    return () => {
      active = false;
    };
  }, [report, record, admin, table, knowledge, isStaff]);
  useEffect(
    () => () => {
      if (preview) URL.revokeObjectURL(preview.url);
    },
    [preview],
  );
  async function run(action: () => Promise<unknown>) {
    setActionError("");
    setBusy(true);
    try {
      await action();
      toast.success(t("saved"));
      setConfirm(null);
      onChanged();
    } catch (e) {
      setActionError(e instanceof Error ? e.message : t("loadError"));
      toast.error(e instanceof Error ? e.message : t("loadError"));
    } finally {
      setBusy(false);
    }
  }
  async function openFile(fileId: string, download = false) {
    setBusy(true);
    try {
      const file = await fileObjectUrl(fileId);
      if (download) {
        const anchor = document.createElement("a");
        anchor.href = file.url;
        anchor.download = file.name;
        anchor.click();
        setTimeout(() => URL.revokeObjectURL(file.url), 1000);
      } else setPreview(file);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : t("loadError"));
    } finally {
      setBusy(false);
    }
  }
  async function review(action: string) {
    await api(`/knowledge/${record.$id}/review`, {
      method: "POST",
      body: JSON.stringify({ action, ...(reason ? { reason } : {}) }),
    });
  }
  const generalKeys = Object.keys(record).filter(
    (key) =>
      !key.startsWith("$") &&
      key !== "approvalStatus" &&
      !(isStaff && ["name", "active", "status"].includes(key)) &&
      ![
        "searchText",
        "content",
        "processingLog",
        "imageIds",
        "embedding",
        "verificationFileIds",
        "fileId",
        "logoId",
        "trackingHash",
        "idempotencyKey",
        "processingRunId",
        "contentHash",
        "ownerId",
        "shopId",
        "userId",
        "officerComments",
      ].includes(key),
  );
  const files = [
    ...strings(record, "imageIds"),
    ...strings(record, "verificationFileIds"),
    ...(str(record, "fileId") ? [str(record, "fileId")] : []),
    ...(str(record, "logoId") ? [str(record, "logoId")] : []),
  ];
  const ICONS: Record<string, typeof User> = {
    name: User,
    email: Mail,
    phone: Phone,
    region: MapPinIcon,
    townships: MapPinIcon,
    role: ShieldCheck,
    status: ShieldCheck,
    cropType: BookOpen,
    township: MapPinIcon,
    city: MapPinIcon,
  };
  return (
    <>
      <Modal
        title={str(record, "title") || str(record, "name") || str(record, "reference") || t(resource.title)}
        onClose={onClose}
        wide
        className="record-modal detail-modal"
        busy={busy}
      >
          <div className="premium-modal-body">
            {isStaff ? (
              <div className="staff-summary">
                <span className="staff-avatar" aria-hidden="true">{str(record, "name").slice(0, 1).toUpperCase()}</span>
                <div><h3>{str(record, "name")}</h3><p>{t(str(record, "role"))}</p></div>
                <Status value={record.active ? "active" : "suspended"} />
              </div>
            ) : null}
            <div className="premium-action-grid">
              {table === "orders" && record.source === "shop_orders" && ["pending", "submitted"].includes(record.status || "") && (admin || profile.role === "shop_owner") ? (
                <div className="premium-action-card" style={{ gridColumn: "1/-1" }}>
                  <h3>{t("reviewOrders")}</h3>
                  <div className="action-row mt-4">
                    {(["confirmed", "rejected"] as const).map(next => (
                      <button key={next} className={`button ${next === "confirmed" ? "primary" : "danger"}`} disabled={busy} onClick={() => setConfirm({
                        label: t(next === "confirmed" ? "confirmOrder" : "rejectOrder"),
                        action: async () => { await api(`/shop-orders/${record.$id}`, {method: "PATCH", body: JSON.stringify({status: next})}); },
                      })}>{t(next === "confirmed" ? "confirmOrder" : "rejectOrder")}</button>
                    ))}
                  </div>
                </div>
              ) : null}
              {generalKeys.map((key) => {
                const Icon = ICONS[key] || User;
                const value = record[key];
                return (
                  <div
                    key={key}
                    className="premium-action-card"
                  >
                    <div className="card-icon">
                      <Icon size={18} strokeWidth={1.5} />
                    </div>
                    <h3>{t(key)}</h3>
                    <p>
                      {key === "status" || key === "approvalStatus" ? (
                        <Status value={value} />
                      ) : key === "role" ? (
                        t(str(record, key))
                      ) : Array.isArray(value) ? (
                        strings(record, key).join(", ")
                      ) : typeof value === "boolean" ? (
                        t(record[key] ? "yes" : "no")
                      ) : (
                        str(record, key) || "—"
                      )}
                    </p>
                  </div>
                );
              })}
              {typeof record.latitude === "number" &&
              typeof record.longitude === "number" ? (
                <div className="premium-action-card" style={{ gridColumn: "1/-1" }}>
                  <div className="card-icon">
                    <MapPinIcon size={18} strokeWidth={1.5} />
                  </div>
                  <h3>{t("map")}</h3>
                  <a
                    className="text-link"
                    href={`https://www.openstreetmap.org/?mlat=${record.latitude}&mlon=${record.longitude}#map=14/${record.latitude}/${record.longitude}`}
                    target="_blank"
                    rel="noreferrer"
                  >
                    Open on map <ArrowUpRight size={14} />
                  </a>
                </div>
              ) : null}
              {files.length ? (
                <div className="premium-action-card" style={{ gridColumn: "1/-1" }}>
                  <div className="card-icon">
                    <FileText size={18} strokeWidth={1.5} />
                  </div>
                  <h3>{t("images")}</h3>
                  <div className="flex flex-wrap gap-2 mt-3">
                    {files.map((fileId, index) => (
                      <div key={fileId} className="flex items-center gap-2 px-3 py-2 bg-surface-alt border border-border rounded-lg">
                        <FileText size={14} />
                        <span className="text-sm">{`File ${index + 1}`}</span>
                        <button
                          className="ml-auto icon-button"
                          disabled={busy}
                          onClick={() => openFile(fileId)}
                          aria-label={t("preview")}
                        >
                          <Eye size={14} />
                        </button>
                        <button
                          className="icon-button"
                          disabled={busy}
                          onClick={() => openFile(fileId, true)}
                          aria-label={t("download")}
                        >
                          <Download size={14} />
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              ) : null}
              {report ? (
                <>
                  <div className="premium-action-card" style={{ gridColumn: "1/-1" }}>
                    <h3 className="mb-4">{t("status")}</h3>
                    <div className="form-grid">
                      <label className="field">
                        <span>{t("status")}</span>
                        <select
                          value={status}
                          onChange={(e) => setStatus(e.target.value)}
                          className="w-full"
                        >
                          {resource.statuses?.map((s) => (
                            <option key={s} value={s}>
                              {t(s)}
                            </option>
                          ))}
                        </select>
                      </label>
                      {admin ? (
                        <label className="field">
                          <span>{t("assignedOfficerId")}</span>
                          <select
                            value={officer}
                            onChange={(e) => setOfficer(e.target.value)}
                            className="w-full"
                          >
                            <option value="">—</option>
                            {officers.map((o) => (
                              <option value={o.$id} key={o.$id}>
                                {str(o, "name")}
                              </option>
                            ))}
                          </select>
                        </label>
                      ) : null}
                      <label className="field field-full">
                        <span>{t("officerComments")}</span>
                        <textarea
                          value={notes}
                          rows={3}
                          onChange={(e) => setNotes(e.target.value)}
                          className="w-full"
                        />
                      </label>
                    </div>
                    <button
                      className="button primary"
                      disabled={busy}
                      onClick={() =>
                        run(() =>
                          api(`/reports/${record.$id}`, {
                            method: "PATCH",
                            body: JSON.stringify({
                              status,
                              officerComments: notes,
                              ...(admin && officer
                                ? { assignedOfficerId: officer }
                                : {}),
                            }),
                          }),
                        )
                      }
                    >
                      {busy ? <Spinner /> : <Check size={16} />} {t("save")}
                    </button>
                  </div>
                  <div className="premium-action-card" style={{ gridColumn: "1/-1" }}>
                    <h3 className="mb-4">{t("comments")}</h3>
                    {children.map((c) => (
                      <div className="comment mb-4" key={c.$id}>
                        <span className="avatar tiny-avatar">
                          {str(c, "authorId").slice(0, 1)}
                        </span>
                        <div>
                          <p>{str(c, "comment")}</p>
                          <small>
                            {new Date(c.$createdAt).toLocaleString(
                              language === "my" ? "my-MM" : "en-GB",
                            )}
                          </small>
                        </div>
                      </div>
                    ))}
                    <label className="field">
                      <span>{t("addComment")}</span>
                      <textarea
                        value={comment}
                        rows={2}
                        onChange={(e) => setComment(e.target.value)}
                        className="w-full"
                      />
                    </label>
                    <button
                      className="button secondary"
                      disabled={busy || !comment.trim()}
                      onClick={() =>
                        run(() =>
                          api(`/reports/${record.$id}/comments`, {
                            method: "POST",
                            body: JSON.stringify({ comment }),
                          }),
                        )
                      }
                    >
                      <MessageSquare size={15} />
                      {t("addComment")}
                    </button>
                  </div>
                </>
              ) : null}
              {knowledge ? (
                <>
                  <div className="premium-action-card" style={{ gridColumn: "1/-1" }}>
                    <h3 className="mb-4">{t("processingLog")}</h3>
                    <pre className="processing-log">
                      {str(record, "processingLog") || "—"}
                    </pre>
                  </div>
                  {record.content ? (
                    <div className="premium-action-card" style={{ gridColumn: "1/-1" }}>
                      <details className="text-preview">
                        <summary>{t("content")}</summary>
                        <pre>{str(record, "content")}</pre>
                      </details>
                    </div>
                  ) : null}
                  {loadError ? (
                    <p className="field-error">{loadError}</p>
                  ) : null}
                  {children.length ? (
                    <div className="premium-action-card" style={{ gridColumn: "1/-1" }}>
                      <h3 className="mb-4">{t("chunks")} ({children.length})</h3>
                      <div className="chunk-list">
                        {children.map((chunk, index) => (
                          <details key={chunk.$id} className="mb-3">
                            <summary>
                              <span>{index + 1}</span>
                              {str(chunk, "text").slice(0, 80)}
                              <small className="text-muted">
                                {str(chunk, "embeddingDimensions")}d
                              </small>
                            </summary>
                            <p>{str(chunk, "text")}</p>
                            <small className="text-muted">
                              {str(chunk, "embeddingModel")}
                            </small>
                          </details>
                        ))}
                      </div>
                    </div>
                  ) : null}
                  {admin ? (
                    <div className="premium-action-card" style={{ gridColumn: "1/-1" }}>
                      <label className="field">
                        <span>{t("reason")}</span>
                        <textarea
                          value={reason}
                          rows={2}
                          onChange={(e) => setReason(e.target.value)}
                          className="w-full"
                        />
                      </label>
                      <div className="action-row mt-4">
                        {["draft", "failed", "rejected", "review"].includes(
                          record.status || "",
                        ) ? (
                          <button
                            className="button secondary"
                            disabled={busy}
                            onClick={() =>
                              run(async () => {
                                await api(`/knowledge/${record.$id}/process`, {
                                  method: "POST",
                                  body: "{}",
                                });
                              })
                            }
                          >
                            <Play size={15} />
                            {t("process")}
                          </button>
                        ) : null}
                        {(record.status === "review"
                          ? ["approve", "reject"]
                          : record.status === "approved"
                            ? ["publish", "reject"]
                            : record.status === "published"
                              ? ["archive"]
                              : ["archived", "failed", "rejected"].includes(
                                    record.status || "",
                                  )
                                ? ["revise"]
                                : []
                        ).map((action) => (
                          <button
                            key={action}
                            className={`button ${
                              action === "publish" || action === "approve"
                                ? "primary"
                                : "secondary"
                            }`}
                            disabled={busy}
                            onClick={() =>
                              setConfirm({
                                label: t(action),
                                action: async () => review(action),
                              })
                            }
                          >
                            {action === "publish" ? (
                              <Upload size={15} />
                            ) : action === "archive" ? (
                              <Archive size={15} />
                            ) : (
                              <BookOpen size={15} />
                            )}
                            {t(action)}
                          </button>
                        ))}
                      </div>
                    </div>
                  ) : null}
                </>
              ) : null}
              {isStaff ? (
                <>
                  <section className="premium-action-card" style={{ gridColumn: "1/-1" }}>
                    <h3 className="mb-4">{t("responsibilities")}</h3>
                    {assignments.length ? (
                      assignments.map(
                        (a) => (
                          <div key={a.$id} className="comment mb-3">
                            <div>
                              <strong>{str(a, "township")}</strong>
                              <p>{str(a, "region")}</p>
                              <p>{str(a, "responsibilities")}</p>
                            </div>
                          </div>
                        ),
                      )
                    ) : (
                      <p className="muted">{t("emptyTitle")}</p>
                    )}
                  </section>
                </>
              ) : null}
              {actionError ? (
                <p className="form-error" role="alert">{actionError}</p>
              ) : null}
              {!knowledge && loadError ? (
                <p className="field-error">{loadError}</p>
              ) : null}
            </div>
          </div>
          <div className="premium-modal-footer">
            {onShopReview ? <>
              {record.status !== "verified" ? <button className="button primary" disabled={busy} onClick={() => onShopReview("verified")}><Check size={16} />{t("approveShop")}</button> : null}
              {record.status === "pending" ? <button className="button danger" disabled={busy} onClick={() => onShopReview("rejected")}>{t("reject")}</button> : null}
              {record.status === "verified" ? <button className="button danger" disabled={busy} onClick={() => onShopReview("suspended")}>{t("suspendShop")}</button> : null}
            </> : null}
            {isStaff && onEdit && record.userId !== profile.userId ? (
              <>
                <button
                  className={`button ${
                    record.active ? "danger" : "primary"
                  }`}
                  onClick={() =>
                    setConfirm({
                      label: t(record.active ? "suspend" : "activate"),
                      action: async () => {
                        await api(`/staff/${record.$id}`, {
                          method: "PATCH",
                          body: JSON.stringify({ active: !record.active }),
                        });
                      },
                    })
                  }
                >
                  {t(record.active ? "suspend" : "activate")}
                </button>
                <button
                  className="button secondary"
                  onClick={() =>
                    setConfirm({
                      label: t("resetPassword"),
                      action: async () => {
                        await api(`/staff/${record.$id}/reset-password`, {
                          method: "PATCH",
                        });
                      },
                    })
                  }
                >
                  <Zap size={15} />
                  {t("resetPassword")}
                </button>
              </>
            ) : null}
            {onDelete ? (
              <button className="button danger detail-delete" disabled={busy} onClick={onDelete}>
                <Trash2 size={15} />{t("delete")}
              </button>
            ) : null}
            {onEdit ? <button
              className="button primary"
              disabled={busy}
              onClick={onEdit}
            >
              <Pencil size={16} />
              {t("edit")}
            </button> : null}
            <button
              className="button secondary"
              onClick={onClose}
            >
              {t("cancel")}
            </button>
          </div>
      </Modal>
      {confirm ? (
        <ConfirmDialog
          title={confirm.label}
          error={actionError}
          onClose={() => setConfirm(null)}
          onConfirm={() => run(confirm.action)}
          busy={busy}
        />
      ) : null}
      {preview ? (
        <Modal title={preview.name} onClose={() => setPreview(null)} wide className="record-modal">
            <div className="premium-modal-body" style={{ padding: 0 }}>
              {preview.mime.startsWith("image/") ? (
                <Image
                  className="file-preview-image"
                  src={preview.url}
                  alt={preview.name}
                  width={900}
                  height={700}
                  unoptimized
                />
              ) : preview.mime === "application/pdf" ? (
                <iframe
                  className="pdf-preview"
                  src={preview.url}
                  title={preview.name}
                />
              ) : (
                <a
                  className="button primary"
                  href={preview.url}
                  download={preview.name}
                >
                  <Download size={16} />
                  {t("download")}
                </a>
              )}
            </div>
        </Modal>
      ) : null}
    </>
  );
}
