"use client";
import { useEffect, useState } from "react";
import { RefreshCw } from "lucide-react";
import { api } from "@/src/lib/appwrite/databases";
import type { Page } from "@/src/lib/appwrite/types";
import { DataTable } from "./data-table";
import { usePreferences } from "./providers";
import { EmptyState, ErrorState, Skeleton } from "./ui";

export function FarmerPosts() {
  const { t } = usePreferences();
  const [page, setPage] = useState(1);
  const [revision, setRevision] = useState(0);
  function refresh() {
    setPage(1);
    setRevision(value => value + 1);
  }
  return (
    <>
      <div className="page-heading">
        <div>
          <div className="eyebrow"><span className="eyebrow-line" />{t("shop")}</div>
          <h1>{t("farmer-posts")}<span className="heading-dot">.</span></h1>
          <p>{t("farmerPostsHint")}</p>
        </div>
        <button className="button secondary" onClick={refresh}>
          <RefreshCw size={16} />{t("refresh")}
        </button>
      </div>
      <section className="panel">
        <Listings key={page + "-" + revision} page={page} setPage={setPage}
          retry={() => setRevision(value => value + 1)} />
      </section>
    </>
  );
}

function Listings({ page, setPage, retry }: {
  page: number;
  setPage: (page: number) => void;
  retry: () => void;
}) {
  const { t } = usePreferences();
  const [data, setData] = useState<Page>();
  const [error, setError] = useState("");
  useEffect(() => {
    const controller = new AbortController();
    api<Page>(`/produce-listings?page=${page}`, { signal: controller.signal })
      .then(setData)
      .catch(e => {
        if (!controller.signal.aborted) setError(e.message || t("loadError"));
      });
    return () => controller.abort();
  }, [page, t]);

  if (error) return <ErrorState message={error} retry={retry} />;
  if (!data) return <Skeleton />;
  if (!data.total) return <EmptyState description={t("emptyFarmerPosts")} />;
  const pages = Math.ceil(data.total / 20);
  return (
    <>
      <DataTable
        columns={["product", "seller_name", "contact", "listingGps", "condition", "price", "price_unit", "quantity_viss", "$createdAt"]}
        rows={data.rows.map(row => {
          const condition = String(row.condition ?? "").toLowerCase();
          return {
            ...row,
            seller_name: String(row.seller_name ?? "").trim() || "—",
            price: row.price_mmk,
            condition: ["dry", "wet"].includes(condition) ? t(condition) : row.condition,
          };
        })}
      />
      <div className="table-pagination">
        <span>{data.total.toLocaleString()} {t("records")}</span>
        <div>
          <button className="button secondary small" disabled={page === 1}
            onClick={() => setPage(page - 1)}>{t("previous")}</button>
          <span>{t("page")} {page} / {pages}</span>
          <button className="button secondary small" disabled={page >= pages}
            onClick={() => setPage(page + 1)}>{t("next")}</button>
        </div>
      </div>
    </>
  );
}
