"use client";

import type { Row } from "@/src/lib/appwrite/types";
import { usePreferences } from "./providers";
import { Status } from "./ui";

const COLUMN_WIDTHS: Record<string, string> = {
  name: "220px",
  listingGps: "170px",
  seller_name: "150px",
  email: "240px",
  role: "170px",
  region: "130px",
  town_id: "110px",
  status: "110px",
  $createdAt: "150px",
  submittedAt: "150px",
  cropType: "140px",
  aiDiseasePrediction: "160px",
  city: "130px",
  township: "130px",
  name_en: "170px",
  name_my: "170px",
  shop_id: "130px",
  owner_user_id: "150px",
  item_id: "130px",
  order_id: "140px",
  recovery_code: "120px",
  disease_code: "140px",
  disease_label: "170px",
  confidence: "100px",
  phone: "140px",
  latitude: "110px",
  longitude: "110px",
  price_mmk: "110px",
  quantity: "90px",
  total_mmk: "120px",
  farmer_phone: "140px",
};

const HEADER_LABELS: Record<string, string> = {
  owner_user_id: "Owner ID",
  recovery_code: "Recovery Code",
  region_id: "Region",
  town_id: "Town",
  location_source: "Location Source",
  latitude: "Latitude",
  longitude: "Longitude",
  updated_at: "Updated At",
  local_id: "Local ID",
  crop_name: "Crop Name",
  disease_code: "Disease Code",
  disease_label: "Disease Label",
  confidence: "Confidence",
  notes: "Notes",
  created_at: "Created At",
  shop_id: "Shop ID",
  name_en: "Name (EN)",
  name_my: "Name (MY)",
  address_en: "Address (EN)",
  address_my: "Address (MY)",
  phone: "Phone",
  is_verified: "Verified",
  item_id: "Item ID",
  med_name_en: "Medicine (EN)",
  med_name_my: "Medicine (MY)",
  active_ingredient: "Active Ingredient",
  dosage_en: "Dosage (EN)",
  dosage_my: "Dosage (MY)",
  price_mmk: "Price (MMK)",
  in_stock: "In Stock",
  order_id: "Order ID",
  quantity: "Qty",
  total_mmk: "Total (MMK)",
  farmer_phone: "Farmer Phone",
  status: "Status",
  $id: "ID",
  $createdAt: "Created At",
};

function renderCell(value: unknown, key: string, language: string): React.ReactNode {
  if (key === "contact" && typeof value === "string" && /^\+?[0-9၀-၉ ()-]+$/.test(value))
    return <a className="record-name" href={`tel:${value}`}>{value}</a>;
  if (typeof value === "boolean") return language === "my" ? (value ? "ဟုတ်" : "မဟုတ်") : (value ? "Yes" : "No");
  if (key === "confidence" && typeof value === "number") return `${(value * 100).toLocaleString(language === "my" ? "my-MM" : "en-GB", { maximumFractionDigits: 1 })}%`;
  if (key === "available") return <Status value={value ? "available" : "unavailable"} />;
  if (key === "status" || key === "approvalStatus") return <Status value={value} />;

  if (
    ["$createdAt", "createdAt", "created_at", "submittedAt", "publishAt", "expiryDate"].includes(key) &&
    value
  ) {
    return new Date(String(value)).toLocaleDateString(
      language === "my" ? "my-MM" : "en-GB",
      { day: "numeric", month: "short", year: "numeric" },
    );
  }
  if (["price", "total", "stock", "quantity"].includes(key)) {
    return (
      <span className="tabular text-sm">
        {Number(value ?? 0).toLocaleString(language === "my" ? "my-MM" : "en-GB")}
        {["price", "total"].includes(key) ? ` MMK` : ""}
      </span>
    );
  }
  if (Array.isArray(value)) return value.join(", ");
  return String(value ?? "—");
}

function ListingLocation({ row }: { row: Row }) {
  const { t } = usePreferences();
  const { latitude, longitude } = row;
  if (
    typeof latitude !== "number" || !Number.isFinite(latitude) || Math.abs(latitude) > 90 ||
    typeof longitude !== "number" || !Number.isFinite(longitude) || Math.abs(longitude) > 180
  ) return <span className="muted">{t("locationUnavailable")}</span>;

  return (
    <a
      className="record-name"
      href={`https://www.google.com/maps/search/?api=1&query=${latitude}%2C${longitude}`}
      target="_blank"
      rel="noopener noreferrer"
    >
      {t("openGoogleMaps")}
    </a>
  );
}

export function DataTable({
  rows,
  columns,
  selectedIds,
  onSelect,
  onRowClick,
  canSelect = () => true,
  onSelectAll,
  rowActions,
  rowActionsWidth = 150,
}: {
  rows: Row[];
  columns: string[];
  selectedIds?: Set<string>;
  onSelect?: (row: Row) => void;
  onRowClick?: (row: Row) => void;
  canSelect?: (row: Row) => boolean;
  onSelectAll?: (checked: boolean) => void;
  rowActions?: (row: Row) => React.ReactNode;
  rowActionsWidth?: number;
}) {
  const { t, language } = usePreferences();
  const selectableRows = rows.filter(canSelect);
  const allSelected = selectableRows.length > 0 && selectableRows.every(row => selectedIds?.has(row.$id));
  const someSelected = selectableRows.some(row => selectedIds?.has(row.$id));

  return (
    <div className="overflow-x-auto">
      <table className="min-w-full table-fixed border-collapse">
        <thead className="bg-surface-alt border-b border-border">
          <tr>
            {onSelect ? (
              <th className="w-10 p-4 text-left">
                <label className="label cursor-pointer">
                  <span className="label-text"></span>
                  <input
                    type="checkbox"
                    className="pretty-checkbox"
                    aria-label={t("selectAll")}
                    checked={allSelected}
                    disabled={!selectableRows.length}
                    ref={node => { if (node) node.indeterminate = someSelected && !allSelected; }}
                    onChange={(e) => {
                      if (onSelectAll) onSelectAll(e.target.checked);
                      else selectableRows.forEach(row => {
                        if (Boolean(selectedIds?.has(row.$id)) !== e.target.checked) onSelect(row);
                      });
                    }}
                  />
                </label>
              </th>
            ) : null}
            {columns.map((key) => (
              <th
                key={key}
                className="p-4 text-left font-semibold text-ink/70 text-sm uppercase tracking-wider"
                style={{ width: COLUMN_WIDTHS[key] || "auto" }}
              >
                {t(key === "$createdAt" ? "time" : key) !== key
                  ? t(key === "$createdAt" ? "time" : key)
                  : HEADER_LABELS[key] || key}
              </th>
            ))}
            {rowActions ? <th className="table-actions-heading" style={{ width: rowActionsWidth, minWidth: rowActionsWidth }}>{t("actions")}</th> : null}
          </tr>
        </thead>
        <tbody className="divide-y divide-border text-sm">
          {rows.map((row) => (
            <tr
              key={row.$id}
              className={`table-record ${selectedIds?.has(row.$id) ? "table-record-selected" : ""}`}
            >
              {onSelect ? (
                <td className="w-10 p-4 text-left">
                  <label className="label cursor-pointer">
                    <span className="label-text"></span>
                    <input
                      type="checkbox"
                      className="pretty-checkbox"
                      aria-label={`${t("selectRecord")} ${String(row.name || row.title || row.$id)}`}
                      disabled={!canSelect(row)}
                      checked={selectedIds?.has(row.$id) ?? false}
                      onChange={(e) => {
                        e.stopPropagation();
                        onSelect(row);
                      }}
                    />
                  </label>
                </td>
              ) : null}
              {columns.map((key) => (
                <td
                  key={key}
                  className="p-4 text-left align-top"
                  style={{ width: COLUMN_WIDTHS[key] || "auto" }}
                >
                  {key === "listingGps" ? (
                    <ListingLocation row={row} />
                  ) : ["name", "title", "reference"].includes(key) && onRowClick ? (
                    <button type="button" className="record-name" onClick={() => onRowClick(row)}>
                      {String(row[key] ?? "—")}
                    </button>
                  ) : (
                    <span className="text-sm text-ink">
                      {key === "role" ? t(String(row[key] ?? "—")) : renderCell(row[key], key, language)}
                    </span>
                  )}
                </td>
              ))}
              {rowActions ? <td className="table-row-actions" style={{ width: rowActionsWidth, minWidth: rowActionsWidth }}>{rowActions(row)}</td> : null}
            </tr>
          ))}
          {rows.length === 0 && (
            <tr>
              <td
                colSpan={columns.length + (onSelect ? 1 : 0) + (rowActions ? 1 : 0)}
                className="p-8 text-center text-muted"
              >
                No records found
              </td>
            </tr>
          )}
        </tbody>
      </table>
    </div>
  );
}
