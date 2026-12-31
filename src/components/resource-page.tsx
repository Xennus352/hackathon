"use client";
import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  Download,
  Filter,
  Plus,
  RefreshCw,
  Search,
  ChevronLeft,
  ChevronRight,
  FileText,
  Sprout,
  Trash2,
  Pencil,
} from "lucide-react";
import { toast } from "sonner";
import { api, dataService } from "@/src/lib/appwrite/databases";
import { subscribeToChanges } from "@/src/lib/appwrite/realtime";
import type { Page, Row, StaffProfile } from "@/src/lib/appwrite/types";
import { resources } from "@/src/lib/resources";
import { usePreferences } from "./providers";
import { DataTable } from "./data-table";
import { EntityForm } from "./entity-form";
import { RecordDetail } from "./record-detail";
import { ConfirmDialog, EmptyState, ErrorState, Skeleton } from "./ui";
export function ResourcePage({
  section,
  portal,
  profile,
}: {
  section: string;
  portal: "department" | "shop";
  profile: StaffProfile;
}) {
  const detectionReport = section === "crop-reports" && ["super_admin", "department_admin"].includes(profile.role);
  const { t } = usePreferences();
  const [data, setData] = useState<Page | null>(null);
  const resource = detectionReport ? {
    ...resources[section],
    table: "disease_detections",
    columns: ["plant", "disease", "confidence", "isHealthy", "createdAt"],
    statuses: undefined,
  } : resources[section];
  const [error, setError] = useState("");
  const [search, setSearch] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [status, setStatus] = useState("");
  const [page, setPage] = useState(1);
  const [selected, setSelected] = useState<Row | null>(null);
  const [selectedRows, setSelectedRows] = useState<Set<string>>(new Set());
  const [productShop, setProductShop] = useState<Row | null>(null);
  const [editing, setEditing] = useState<Row | "new" | null>(null);
  const [deleteIds, setDeleteIds] = useState<string[]>([]);
  const [shopReview, setShopReview] = useState<{ row: Row; status: "verified" | "rejected" | "suspended" } | null>(null);
  const [reviewError, setReviewError] = useState("");
  const [deleteError, setDeleteError] = useState("");
  const [busy, setBusy] = useState(false);
  const admin = ["super_admin", "department_admin"].includes(profile.role);
  const canWrite = resource.table === "products" ? admin || profile.role === "shop_owner" : !resource.adminOnly || admin;
  const canCreateProduct = admin || (profile.role === "shop_owner" && productShop?.status === "verified");
  const canDelete = resource.table === "staff_profiles"
    ? profile.role === "super_admin"
    : Boolean(resource.remove && canWrite);
  const canSelect = (row: Row) => canDelete &&
    (resource.table !== "staff_profiles" || row.userId !== profile.userId);
  const canEdit = (row: Row) => resource.fields.length > 0 && (!(["knowledge_documents"].includes(resource.table)) || !["published"].includes(String(row.status))) && canWrite && (resource.table !== "staff_profiles" ||
    (row.userId !== profile.userId && (profile.role === "super_admin" || (profile.role === "department_admin" && row.role === "shop_owner"))));
  const requestShopReview = (row: Row, status: "verified" | "rejected" | "suspended") => {
    setReviewError("");
    setShopReview({ row, status });
  };
  const requestDelete = (ids: string[]) => {
    setDeleteError("");
    setDeleteIds(ids);
  };
  useEffect(() => {
    const timer = setTimeout(() => {
      setSelectedRows(new Set());
      setDebouncedSearch(search);
      setPage(1);
    }, 300);
    return () => clearTimeout(timer);
  }, [search]);
  const onSelect = (row: Row) => {
    if (!canSelect(row) || busy) return;
    setSelectedRows((prev) => {
      const next = new Set(prev);
      if (next.has(row.$id)) next.delete(row.$id);
      else next.add(row.$id);
      return next;
    });
  };

  const onRowClick = (row: Row) => {
    setSelected(row);
  };

  const load = useCallback(async () => {
    try {
      const params = new URLSearchParams({
        page: String(page),
        ...(resource.category ? { category: resource.category } : {}),
        ...(debouncedSearch ? { search: debouncedSearch } : {}),
        ...(status ? { status } : {}),
      });
      const [result, ownerShop] = await Promise.all([
        dataService.list(resource.table, params.toString()),
        resource.table === "products" && profile.role === "shop_owner" && profile.shopId
          ? dataService.get("shops", profile.shopId) : Promise.resolve(null),
      ]);
      setProductShop(ownerShop);
      setData(result);
      setSelected((old) =>
        old ? result.rows.find((r) => r.$id === old.$id) || old : null,
      );
      setError("");
    } catch (e) {
      setError(e instanceof Error ? e.message : t("loadError"));
    }
  }, [page, debouncedSearch, status, resource.table, resource.category, profile.role, profile.shopId, t]);
  useEffect(() => {
    void Promise.resolve().then(load);
  }, [load]);
  useEffect(() => {
    let disposed = false;
    let unsubscribe: (() => void) | undefined;
    subscribeToChanges(
      resource.table === "products" ? ["products", "shops"] : resource.table === "orders" ? ["shop_orders"] : [resource.table],
      () => {
        void load();
      },
      () => {},
    )
      .then((u) => {
        if (disposed) u();
        else unsubscribe = u;
      })
      .catch(() => {});
    const timer = setInterval(() => {
      void load();
    }, 15000);
    return () => {
      disposed = true;
      unsubscribe?.();
      clearInterval(timer);
    };
  }, [resource.table, load]);
  async function exportCsv() {
    setBusy(true);
    try {
      const rows: Row[] = [];
      let p = 1;
      let total = 0;
      do {
        const params = new URLSearchParams({
          page: String(p++),
          ...(resource.category ? { category: resource.category } : {}),
          ...(debouncedSearch ? { search: debouncedSearch } : {}),
          ...(status ? { status } : {}),
        });
        const result = await dataService.list(
          resource.table,
          params.toString(),
        );
        rows.push(...result.rows);
        total = result.total;
      } while (rows.length < total);
      const escapeXml = (v: unknown) => String(v ?? "").replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll('"', "&quot;");
      const xml = [
        '<?xml version="1.0"?>',
        '<?mso-application progid="Excel.Sheet"?>',
        '<Workbook xmlns="urn:schemas-microsoft-com:office:spreadsheet"',
        ' xmlns:o="urn:schemas-microsoft-com:office:office"',
        ' xmlns:x="urn:schemas-microsoft-com:office:excel"',
        ' xmlns:ss="urn:schemas-microsoft-com:office:spreadsheet"',
        ' xmlns:html="http://www.w3.org/REC-html40/html">',
        '<DocumentProperties><ss:Author>AgriLink</ss:Author><ss:Created>'+new Date().toISOString()+'</ss:Created></DocumentProperties>',
        '<Worksheet ss:Name="'+escapeXml(resource.title)+'">',
        '<Table>',
        '<Row>'+resource.columns.map(c=>'<Cell><Data ss:Type="String">'+escapeXml(t(c))+'</Data></Cell>').join('')+'</Row>',
        ...rows.map(row=>'<Row>'+resource.columns.map(c=>'<Cell><Data ss:Type="String">'+escapeXml(row[c])+'</Data></Cell>').join('')+'</Row>'),
        '</Table>',
        '</Worksheet>',
        '</Workbook>',
      ].join("");
      const url = URL.createObjectURL(
        new Blob([xml], { type: "application/vnd.ms-excel" }),
      );
      const a = document.createElement("a");
      a.href = url;
      a.download = `agrilink-${resource.table}.xls`;
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : t("loadError"));
    } finally {
      setBusy(false);
    }
  }

  async function exportPdf() {
    setBusy(true);
    try {
      const rows: Row[] = [];
      let p = 1;
      let total = 0;
      do {
        const params = new URLSearchParams({
          page: String(p++),
          ...(resource.category ? { category: resource.category } : {}),
          ...(debouncedSearch ? { search: debouncedSearch } : {}),
          ...(status ? { status } : {}),
        });
        const result = await dataService.list(
          resource.table,
          params.toString(),
        );
        rows.push(...result.rows);
        total = result.total;
      } while (rows.length < total);

      const escapeHtml = (v: unknown) =>
        String(v ?? '')
          .replaceAll('&', '&amp;')
          .replaceAll('<', '&lt;')
          .replaceAll('>', '&gt;')
          .replaceAll('"', '&quot;');

      const headerHtml = resource.columns
        .map((c) => `<th>${escapeHtml(t(c))}</th>`)
        .join('');
      const bodyHtml = rows
        .map(
          (row) =>
            `<tr>${resource.columns
              .map((c) => `<td>${escapeHtml(row[c])}</td>`)
              .join('')}</tr>`
        )
        .join('');

      const html = `<!DOCTYPE html>
<html>
<head>
<meta charset="utf-8">
<title>${escapeHtml(resource.title)}</title>
<style>
  @page { size: A4; margin: 15mm; }
  body { font-family: 'Manrope', 'Noto Sans Myanmar', sans-serif; font-size: 12px; }
  table { width: 100%; border-collapse: collapse; }
  th, td { border: 1px solid #94a3b8; padding: 6px 8px; text-align: left; font-size: 12px; }
  thead { background: #f1f5f9; }
  thead th { font-weight: 700; text-transform: uppercase; font-size: 11px; letter-spacing: 0.05em; color: #64748b; }
  tbody tr:nth-child(even) { background: #f8fafc; }
  .title { font-size: 18px; font-weight: 700; margin-bottom: 8px; color: #0f172a; }
  .subtitle { font-size: 11px; color: #64748b; margin-bottom: 16px; }
</style>
</head>
<body>
  <div class="title">${escapeHtml(t(resource.title))}</div>
  <div class="subtitle">AgriLink · ${new Date().toLocaleDateString()}</div>
  <table>
    <thead><tr>${headerHtml}</tr></thead>
    <tbody>${bodyHtml}</tbody>
  </table>
</body>
</html>`;

      const printWindow = window.open('', '_blank');
      if (!printWindow) throw new Error('Popup blocked. Please allow popups for this site.');
      printWindow.document.write(html);
      printWindow.document.close();
      printWindow.focus();
      printWindow.print();
      printWindow.close();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : t('loadError'));
    } finally {
      setBusy(false);
    }
  }
  async function remove() {
    if (busy || !canDelete || !deleteIds.length) return;
    setDeleteError("");
    setBusy(true);
    const failed: string[] = [];
    let lastError = "";
    for (const id of deleteIds) {
      try {
        if (resource.table === "staff_profiles") {
          await api(`/staff/${id}`, { method: "DELETE" });
        } else {
          await dataService.delete(resource.table, id);
        }
        setSelectedRows(previous => {
          const next = new Set(previous);
          next.delete(id);
          return next;
        });
        setSelected(previous => previous?.$id === id ? null : previous);
      } catch (error) {
        failed.push(id);
        lastError = error instanceof Error ? error.message : t("loadError");
      }
    }
    setDeleteIds(failed);
    if (failed.length) {
      setDeleteError(`${failed.length} ${t("deleteFailed")} ${lastError}`);
    } else {
      toast.success(t("deleted"));
    }
    await load();
    setBusy(false);
  }
  return (
    <>
      <div className="page-heading">
        <div>
          <div className="eyebrow">
            <span className="eyebrow-line" />
            {t(portal)}
          </div>
          <h1>
            {t(resource.title)}
            <span className="heading-dot">.</span>
          </h1>
          <p>
            {t(
              resource.table === "crop_reports"
                ? "diagnosisNote"
                : resource.table === "knowledge_documents"
                  ? "knowledgeStatusSub"
                  : portal === "shop"
                    ? "shopVerification"
                    : "healthyFields",
            )}
          </p>
        </div>
        <div className="heading-actions">
          {resource.table === "knowledge_documents" ? (
            <a
              className="button secondary"
              href="/samples/knowledge-upload-sample.xlsx"
              download
            >
              <Download size={16} />
              <span>{t("downloadSampleExcel")}</span>
            </a>
          ) : null}
          <button
            className="button secondary"
            disabled={busy || !data?.rows.length}
            aria-label={t("exportExcel")}
            onClick={exportCsv}
          >
            <Download size={16} />
            <span>{t("exportExcel")}</span>
            </button>
            <button
              className="button secondary"
              disabled={busy || !data?.rows.length}
              aria-label={t("exportPdf")}
              onClick={exportPdf}
            >
              <FileText size={16} />
              <span>{t("exportPdf")}</span>
            </button>
          {resource.create &&
          canWrite &&
          !(section === "profile" && data?.rows.length) ? (
            <button
              className="button primary"
              disabled={section === "products" && !canCreateProduct}
              onClick={() => setEditing("new")}
            >
              <Plus size={17} />
              {t(section === "profile" ? "createShop" : resource.table === "knowledge_documents" ? "uploadExcel" : "add")}
            </button>
          ) : null}
        </div>
      </div>
      {portal === "shop" &&
      ["products", "categories", "inventory"].includes(section) &&
      !profile.shopId ? (
        <div className="notice amber-notice">
          <Sprout size={18} />
          <span>{t("noShop")}</span>
          <Link className="text-link" href="/shop/profile">
            {t("createShop")} →
          </Link>
        </div>
      ) : null}
      {section === "products" && profile.role === "shop_owner" && profile.shopId && data && !canCreateProduct ? <div className="notice amber-notice"><span>{t("verifiedShopRequired")}</span></div> : null}
      {section === "inventory" ? <div className="notice info-notice"><span>{t("inventoryReadOnlyHint")}</span><Link className="text-link" href={`/${portal}/products`}>{t("manageProducts")} <ChevronRight size={15}/></Link></div> : null}
      <section className="panel resource-panel">
        <div className="table-toolbar">
          <div className="search-input">
            <Search size={17} />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={t("search")}
              aria-label={t("search")}
            />
          </div>
          <div className="toolbar-right">
            {resource.statuses ? (
              <label className="select-button">
                <Filter size={14} />
                <select
                  value={status}
                  aria-label={t("status")}
                  onChange={(e) => {
                    setSelectedRows(new Set());
                    setStatus(e.target.value);
                    setPage(1);
                  }}
                >
                  <option value="">{t("allStatuses")}</option>
                  {resource.statuses.map((s) => (
                    <option key={s} value={s}>
                      {t(s)}
                    </option>
                  ))}
                </select>
              </label>
            ) : null}
            <button
              className="icon-button bordered"
              aria-label={t("refresh")}
              onClick={load}
            >
              <RefreshCw size={16} />
            </button>

          </div>
        </div>
        {canDelete && selectedRows.size > 0 ? (
          <div className="selection-toolbar" role="region" aria-label={t("selectedRecords")}>
            <strong aria-live="polite">{selectedRows.size} {t("selectedRecords")}</strong>
            <button className="button secondary small" disabled={busy} onClick={() => setSelectedRows(new Set())}>
              {t("clearSelection")}
            </button>
            <button className="button danger small" disabled={busy} onClick={() => requestDelete(Array.from(selectedRows))}>
              <Trash2 size={15} />{t(selectedRows.size === 1 ? "delete" : "deleteSelected")} ({selectedRows.size})
            </button>
          </div>
        ) : null}
        {error ? (
          <ErrorState message={error} retry={load} />
        ) : !data ? (
          <Skeleton />
        ) : data.rows.length ? (
          <DataTable
            rows={data.rows}
            columns={resource.columns}
            selectedIds={selectedRows}
            onSelect={canDelete ? onSelect : undefined}
            canSelect={canSelect}
            onSelectAll={checked => {
              if (busy) return;
              setSelectedRows(previous => {
                const next = new Set(previous);
                data.rows.filter(canSelect).forEach(row => {
                  if (checked) next.add(row.$id);
                  else next.delete(row.$id);
                });
                return next;
              });
            }}
            onRowClick={onRowClick}
            rowActionsWidth={section === "products" ? 240 : 150}
            rowActions={section === "orders" ? row => (
              <button type="button" className={`button small ${["pending", "submitted"].includes(String(row.status)) ? "primary" : "secondary"}`} disabled={busy} onClick={() => setSelected(row)}>
                {t("reviewOrder")}
              </button>
            ) : resource.table === "shops" && admin ? row => (
              <button className={`button small ${row.status === "pending" ? "primary" : "secondary"}`} onClick={() => row.status === "pending" ? requestShopReview(row, "verified") : setSelected(row)}>
                {t(row.status === "pending" ? "approve" : "viewDetails")}
              </button>
            ) : section === "products" && canWrite ? row => (
              <div className="product-row-actions">
                <button className="button secondary small" disabled={busy} onClick={() => setEditing(row)}><Pencil size={14}/>{t("edit")}</button>
                <button className="button danger small" disabled={busy} onClick={() => requestDelete([row.$id])}><Trash2 size={14}/>{t("delete")}</button>
              </div>
            ) : section === "disease-knowledge" && canWrite ? row => (
              <div className="product-row-actions">
                {canEdit(row) ? <button className="button secondary small" disabled={busy} onClick={() => setEditing(row)}><Pencil size={14}/>{t("edit")}</button> : null}
                <button className="button danger small" disabled={busy} onClick={() => requestDelete([row.$id])}><Trash2 size={14}/>{t("delete")}</button>
              </div>
            ) : undefined}
          />
        ) : (
          <EmptyState
            description={t(
              search || status
                ? "noResults"
                : resource.table === "crop_reports"
                  ? "emptyReports"
                  : "emptyGeneral",
            )}
          />
        )}
        {data ? (
          <div className="table-pagination">
            <span>
              {data.total.toLocaleString()} {t("records")}
            </span>
            <div>
              <button
                className="button secondary small"
                disabled={page === 1}
                onClick={() => { setSelectedRows(new Set()); setPage(page - 1); }}
              >
                <ChevronLeft size={14} />
                {t("previous")}
              </button>
              <span>
                {t("page")} {page} / {Math.max(1, Math.ceil(data.total / 20))}
              </span>
              <button
                className="button secondary small"
                disabled={page * 20 >= data.total}
                onClick={() => { setSelectedRows(new Set()); setPage(page + 1); }}
              >
                {t("next")}
                <ChevronRight size={14} />
              </button>
            </div>
          </div>
        ) : null}
      </section>
      {selected ? (
        <>
          <RecordDetail
            resource={resource}
            record={selected}
            profile={profile}
            onDelete={
              canSelect(selected) ? () => requestDelete([selected.$id]) : undefined
            }
            onShopReview={resource.table === "shops" && admin ? status => requestShopReview(selected, status) : undefined}
            onClose={() => setSelected(null)}
            onChanged={() => {
              void load();
            }}
            onEdit={canEdit(selected) ? () => {
              setEditing(selected);
              setSelected(null);
            } : undefined}
          />
        </>
      ) : null}
      {editing ? (
        <EntityForm
          resource={resource}
          record={editing === "new" ? undefined : editing}
          profile={profile}
          onClose={() => setEditing(null)}
          onSaved={() => {
            setEditing(null);
            void load();
          }}
        />
      ) : null}
      {shopReview ? (
        <ConfirmDialog
          title={`${t(shopReview.status === "verified" ? "approveShop" : shopReview.status === "rejected" ? "rejectShop" : "suspendShop")} “${String(shopReview.row.name)}”? ${t(shopReview.status === "verified" ? "shopApprovalHint" : "shopUnavailableHint")}`}
          error={reviewError}
          busy={busy}
          onClose={() => { if (!busy) setShopReview(null); }}
          onConfirm={async () => {
            if (busy) return;
            setBusy(true);
            setReviewError("");
            try {
              await dataService.update("shops", shopReview.row.$id, { status: shopReview.status });
              setShopReview(null);
              setSelected(null);
              toast.success(t("saved"));
              await load();
            } catch (error) {
              setReviewError(error instanceof Error ? error.message : t("loadError"));
            } finally { setBusy(false); }
          }}
        />
      ) : null}
      {deleteIds.length > 0 ? (
        <ConfirmDialog
          title={`${t("confirmDelete")} (${deleteIds.length} ${t("records")}) ${t(resource.table === "staff_profiles" ? "deleteAccountWarning" : "deleteWarning")}`}
          destructive
          error={deleteError}
          busy={busy}
          onClose={() => { if (!busy) setDeleteIds([]); }}
          onConfirm={remove}
        />
      ) : null}
    </>
  );
}
