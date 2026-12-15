"use client";
import { useCallback, useEffect, useState } from "react";
import { UsersRound, RefreshCw } from "lucide-react";
import { api } from "@/src/lib/appwrite/databases";
import {
  str,
  num,
  type DashboardData,
  type Row,
} from "@/src/lib/appwrite/types";
import { usePreferences } from "./providers";
import { EmptyState, ErrorState, Skeleton } from "./ui";
import { DataTable } from "./data-table";
export function Communities({ portal }: { portal: "department" | "shop" }) {
  const { t } = usePreferences();
  const [rows, setRows] = useState<Row[] | null>(null);
  const [error, setError] = useState("");
  const shop = portal === "shop";
  const load = useCallback(async () => {
    try {
      const data = await api<DashboardData>(`/dashboard/${portal}`);
      const source = (shop ? data.orders : data.reports) || [];
      const map = new Map<string, Row>();
      for (const row of source) {
        const key = shop ? str(row, "phone") : str(row, "township");
        const previous = map.get(key);
        map.set(key, {
          ...(previous || row),
          $id: key,
          ...(shop
            ? { total: num(previous || {}, "total") + num(row, "total") }
            : {}),
          reports: Number(previous?.reports || 0) + 1,
        });
      }
      setRows([...map.values()]);
      setError("");
    } catch (e) {
      setError(e instanceof Error ? e.message : t("loadError"));
    }
  }, [portal, shop, t]);
  useEffect(() => {
    void Promise.resolve().then(load);
  }, [load]);
  return (
    <>
      <div className="page-heading">
        <div>
          <div className="eyebrow">
            <span className="eyebrow-line" />
            {t(portal)}
          </div>
          <h1>
            {t(shop ? "customers" : "farmers")}
            <span className="heading-dot">.</span>
          </h1>
          <p>{t(shop ? "customerNote" : "peopleNote")}</p>
        </div>
        <button className="button secondary" onClick={load}>
          <RefreshCw size={16} />
          {t("refresh")}
        </button>
      </div>
      <section className="panel">
        <div className="panel-heading">
          <h2>
            <UsersRound size={18} />
            {t(shop ? "customers" : "townshipDistribution")}
          </h2>
          <span className="muted">
            {rows?.length || 0} {t("records")}
          </span>
        </div>
        {error ? (
          <ErrorState message={error} retry={load} />
        ) : !rows ? (
          <Skeleton />
        ) : rows.length ? (
          <DataTable
            rows={rows}
            columns={
              shop
                ? ["customerName", "phone", "township", "reports", "total"]
                : ["township", "city", "reports"]
            }
          />
        ) : (
          <EmptyState description={t(shop ? "customerNote" : "emptyReports")} />
        )}
      </section>
    </>
  );
}
