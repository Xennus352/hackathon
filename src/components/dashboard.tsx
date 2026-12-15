"use client";
import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import {
  AreaChart,
  Area,
  CartesianGrid,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
} from "recharts";
import {
  ClipboardList,
  Clock3,
  ShieldCheck,
  UsersRound,
  ArrowUpRight,
  RefreshCw,
  CalendarDays,
  Sprout,
  Package,
  ShoppingBag,
  Boxes,
  CircleDollarSign,
  Leaf,
  ChevronRight,
} from "lucide-react";
import { api } from "@/src/lib/appwrite/databases";
import type {
  DashboardData,
  Row,
  StaffProfile,
} from "@/src/lib/appwrite/types";
import { num, str } from "@/src/lib/appwrite/types";
import { subscribeToChanges } from "@/src/lib/appwrite/realtime";
import { usePreferences } from "./providers";
import { WorkspaceFlow } from "./workspace-flow";
import { DataTable } from "./data-table";
import { EmptyState, ErrorState, Skeleton } from "./ui";
const colors = [
  "#166534",
  "#70a882",
  "#b4d2a6",
  "#D97706",
  "#0284C7",
  "#8ba2b8",
];
function group(rows: Row[], key: string) {
  const counts = new Map<string, number>();
  for (const row of rows) {
    const value = str(row, key) || "—";
    counts.set(value, (counts.get(value) || 0) + 1);
  }
  return [...counts]
    .map(([name, value]) => ({ name, value }))
    .sort((a, b) => b.value - a.value);
}
export function Dashboard({
  portal,
  profile,
}: {
  portal: "department" | "shop";
  profile: StaffProfile;
}) {
  const { t, language, theme } = usePreferences();
  const [data, setData] = useState<DashboardData | null>(null);
  const [error, setError] = useState("");
  const [live, setLive] = useState(false);
  const [days, setDays] = useState("all");
  const [now, setNow] = useState(0);
  const [refreshing, setRefreshing] = useState(false);
  const load = useCallback(async () => {
    setRefreshing(true);
    try {
      setData(await api<DashboardData>(`/dashboard/${portal}`));
      setNow(Date.now());
      setError("");
    } catch (e) {
      setError(e instanceof Error ? e.message : t("loadError"));
    } finally { setRefreshing(false); }
  }, [portal, t]);
  useEffect(() => {
    void Promise.resolve().then(load);
  }, [load]);
  useEffect(() => {
    let dispose: (() => void) | undefined;
    let mounted = true;
    subscribeToChanges(
      portal === "department"
        ? [
            ["super_admin", "department_admin"].includes(profile.role) ? "disease_detections" : "crop_reports",
            "knowledge_documents",
            "shops",
            "staff_profiles",
            "announcements",
          ]
        : ["products", "shop_orders", "inventory_transactions"],
      () => {
        void load();
      },
      () => {
        setLive(false);
      },
    )
      .then((unsubscribe) => {
        if (mounted) {
          dispose = unsubscribe;
          setLive(true);
        } else unsubscribe();
      })
      .catch(() => setLive(false));
    const poll = setInterval(() => {
      void load();
    }, 30000);
    return () => {
      mounted = false;
      dispose?.();
      clearInterval(poll);
    };
  }, [load, portal, profile.role]);
  if (error && !data) return <ErrorState message={error} retry={load} />;
  if (!data) return <Skeleton />;
  const shop = portal === "shop";
  const detections = !shop && ["super_admin", "department_admin"].includes(profile.role);
  const rows = (shop ? data.orders : data.reports) || [];
  const isSale = (row: Row) => ["confirmed", "completed"].includes(row.status || "");
  const activityDate = (row: Row) => shop && isSale(row) ? row.$updatedAt : row.$createdAt;
  const filtered =
    days === "all"
      ? rows
      : rows.filter(
          (r) =>
            new Date(activityDate(r)).getTime() > now - Number(days) * 86400000,
        );
  const trends = Array.from({ length: 6 }, (_, index) => {
    const date = new Date(now);
    date.setUTCDate(1);
    date.setUTCMonth(date.getUTCMonth() - 5 + index);
    const month = date.toISOString().slice(0, 7);
    const matching = filtered.filter((r) => activityDate(r).startsWith(month));
    return {
      name: date.toLocaleDateString(language === "my" ? "my-MM" : "en-GB", {
        month: "short",
        timeZone: "UTC",
      }),
      value: shop
        ? matching
            .filter(isSale)
            .reduce((sum, r) => sum + num(r, "total"), 0)
        : matching.length,
    };
  });
  const distribution = group(
    shop ? (data.products || []).map(product => ({
      ...product,
      category: data.categories?.find(category => category.$id === product.categoryId)?.name || str(product, "category").trim(),
    })) : filtered,
    shop ? "category" : "cropType",
  );
  const primary = shop
    ? [
        { key: "products", icon: Package, note: "available" },
        { key: "pendingOrders", icon: ShoppingBag, note: "confirmedOrders" },
        { key: "lowStock", icon: Boxes, note: "outOfStock" },
        { key: "monthlySales", icon: CircleDollarSign, note: "confirmedRevenue" },
      ]
    : [
        { key: "reports", icon: ClipboardList, note: "receivedReports" },
        { key: detections ? "healthyDetections" : "pending", icon: Clock3, note: detections ? "aiDetectionResult" : "reviewQueue" },
        { key: detections ? "diseasedDetections" : "confirmed", icon: ShieldCheck, note: detections ? "aiDetectionResult" : "confirmed" },
        { key: "officers", icon: UsersRound, note: "active" },
      ];
  const number = (n: number) =>
    n.toLocaleString(language === "my" ? "my-MM" : "en-GB");
  const attention = data.metrics[shop ? "pendingOrders" : detections ? "reports" : "pending"] || 0;
  const chartColors = theme === "dark" ? ["#b2dfbd", "#75aaa0", "#d2b47b", "#8aacc3", "#809687", "#c8d5c1"] : colors;
  const chartTooltip = { background: "var(--surface)", color: "var(--ink)", border: "1px solid var(--border)", borderRadius: 12, boxShadow: "var(--shadow)" };
  const flowCounts: [number, number, number] = shop
    ? [data.metrics.products || 0, (data.orders || []).length, data.metrics.confirmedOrders || 0]
    : [(data.knowledge || []).filter(row => row.status === "draft").length, data.metrics.reviews || 0, data.metrics.published || 0];
  return (
    <div className="overview-dashboard">
      <div className="page-heading dashboard-heading">
        <div>
          <div className="eyebrow">
            <span className="eyebrow-line" />
            {t(portal)}
          </div>
          <h1>
            {`${t("welcome")}${language === "en" ? "," : ""} ${profile.name.split(" ")[0]}`}
            <span className="heading-dot">.</span>
          </h1>
          <p>{t(shop ? "shopWelcomeSub" : "welcomeSub")}</p>
        </div>
        <div className="heading-actions">
          <button
            className="icon-button bordered"
            aria-label={t("refresh")}
            onClick={load}
            disabled={refreshing}
          >
            <RefreshCw size={17} className={refreshing ? "spin" : ""} />
          </button>
          <label className="select-button">
            <CalendarDays size={15} />
            <select
              aria-label={t("time")}
              value={days}
              onChange={(e) => setDays(e.target.value)}
            >
              <option value="all">{t("allTime")}</option>
              <option value="30">{t("last30")}</option>
              <option value="90">{t("last90")}</option>
            </select>
          </label>
        </div>
      </div>
      {error ? <div className="notice info-notice dashboard-sync-error" role="status"><span>{t("refreshError")}</span><button className="text-link" onClick={load} disabled={refreshing}>{t("retry")}</button></div> : null}
      <section className="dashboard-command">
        <div className="command-content">
          <span className="section-kicker">{t("fieldOverview")}<span className="command-separator"/>{new Date(now).toLocaleDateString(language === "my" ? "my-MM" : "en-GB", { day: "numeric", month: "long", year: "numeric" })}</span>
          <h2>{t(shop ? "shopOperationsTitle" : "operationsTitle")}</h2>
          <p>{t(shop ? "shopOperationsHint" : "operationsHint")}</p>
          <div className="command-status"><span className={live ? "live-dot" : "offline-dot"}/>{t(live ? "connected" : "autoRefresh")}</div>
        </div>
        <svg className="command-contours" viewBox="0 0 500 260" fill="none" aria-hidden="true">{[0,1,2,3,4,5,6].map(i => <path key={i} d={`M${30+i*35} -20C${-60+i*35} 60 ${250+i*10} 60 ${150+i*35} 150S${240+i*35} 300 ${330+i*35} 280`}/>)}</svg>
        <Link href={`/${portal}/${shop ? "orders" : "crop-reports"}`} className="command-attention">
          <span className="attention-top"><Clock3 size={17}/>{t(detections ? "detectionReports" : "needsAttention")}<ArrowUpRight size={17}/></span>
          <strong>{number(attention)}<span>{t(shop ? "pendingOrders" : detections ? "reports" : "pending")}</span></strong>
          <span className="attention-action">{t(attention ? shop ? "reviewOrders" : "reviewReports" : "allCaughtUp")}<ChevronRight size={16}/></span>
        </Link>
      </section>
      <div className="metric-grid">
        {primary.map(({ key, icon: Icon, note }, index) => (
          <Link href={`/${portal}/${shop ? (key === "pendingOrders" || key === "monthlySales" ? "orders" : "products") : (key === "officers" ? (["super_admin", "department_admin"].includes(profile.role) ? "officers" : "crop-reports") : "crop-reports")}`}
            className={`metric-card ${index === 0 ? "metric-primary" : ""}`}
            key={key}
          >
            <div className="metric-top">
              <span>{t(key)}</span>
              <span className="metric-icon">
                <Icon size={18} strokeWidth={1.7} />
              </span>
            </div>
            <div className="metric-value">
              {number(data.metrics[key] || 0)}
              {key === "monthlySales" ? <small>{t("mmk")}</small> : null}
            </div>
            <div className="metric-note">
              <span className="metric-note-dot" />
              {t(note)}
              {shop && ["available", "confirmedOrders", "outOfStock"].includes(note) ? (
                <strong>{number(data.metrics[note] || 0)}</strong>
              ) : null}
              <ArrowUpRight size={15} className="metric-arrow" />
            </div>
          </Link>
        ))}
      </div>
      <div className="dashboard-charts">
        <section className="panel activity-panel">
          <div className="panel-heading">
            <div>
              <h2>{t(shop ? "salesActivity" : "reportTrends")}</h2>
              <p>{t(shop ? "salesActivitySub" : "reportTrendsSub")}</p>
            </div>
            <span className="chart-legend">
              <span />
              {t(shop ? "monthlySales" : "reports")}
            </span>
          </div>
          <div className="chart-wrap">
            {filtered.length ? (
              <ResponsiveContainer width="100%" height="100%" minWidth={0}>
                <AreaChart
                  data={trends}
                  margin={{ top: 15, right: 10, left: 0, bottom: 0 }}
                >
                  <defs>
                    <linearGradient id="chart-fill" x1="0" y1="0" x2="0" y2="1">
                      <stop
                        offset="0%"
                        stopColor="var(--brand)"
                        stopOpacity={0.14}
                      />
                      <stop offset="100%" stopColor="var(--brand)" stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid
                    strokeDasharray="4 5"
                    vertical={false}
                    stroke="var(--border)"
                  />
                  <XAxis
                    dataKey="name"
                    axisLine={false}
                    tickLine={false}
                    tick={{ fontSize: 12, fill: "var(--muted)" }}
                    dy={10}
                  />
                  <YAxis
                    width={shop ? 72 : 38}
                    tickFormatter={value => new Intl.NumberFormat(language === "my" ? "my-MM" : "en-GB", { notation: "compact", maximumFractionDigits: 1 }).format(Number(value))}
                    allowDecimals={false}
                    axisLine={false}
                    tickLine={false}
                    tick={{ fontSize: 12, fill: "var(--muted)" }}
                  />
                  <Tooltip
                    contentStyle={chartTooltip}
                    labelStyle={{ color: "var(--ink)" }}
                    formatter={(v) => [
                      Number(v).toLocaleString(),
                      t(shop ? "monthlySales" : "reports"),
                    ]}
                  />
                  <Area
                    isAnimationActive={false}
                    type="monotone"
                    dataKey="value"
                    stroke="var(--brand)"
                    strokeWidth={2.5}
                    fill="url(#chart-fill)"
                  />
                </AreaChart>
              </ResponsiveContainer>
            ) : (
              <div className="empty-chart">
                <div className="chart-grid-lines" />
                <ChartEmpty label={t("emptyCharts")} />
                <div className="empty-chart-months">
                  {trends.map((m) => (
                    <span key={m.name}>{m.name}</span>
                  ))}
                </div>
              </div>
            )}
          </div>
        </section>
        <section className="panel distribution-panel">
          <div className="panel-heading">
            <h2>{t(shop ? "categories" : "cropDistribution")}</h2>
            <Sprout className="muted" size={18} />
          </div>
          {distribution.length ? (
            <>
              <div className="donut-wrap">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      isAnimationActive={false}
                      data={distribution}
                      dataKey="value"
                      innerRadius="64%"
                      outerRadius="88%"
                      paddingAngle={3}
                      stroke="none"
                    >
                      {distribution.map((entry, index) => (
                        <Cell
                          key={entry.name}
                          fill={chartColors[index % chartColors.length]}
                        />
                      ))}
                    </Pie>
                    <Tooltip
                      contentStyle={chartTooltip}
                      labelStyle={{ color: "var(--ink)" }}
                    />
                  </PieChart>
                </ResponsiveContainer>
                <div className="donut-center">
                  <strong>
                    {number(distribution.reduce((sum, r) => sum + r.value, 0))}
                  </strong>
                  <span>{t("total")}</span>
                </div>
              </div>
              <div className="distribution-legend">
                {distribution.map((r, index) => (
                  <div key={r.name}>
                    <span style={{ background: chartColors[index % chartColors.length] }} />
                    <span>{r.name}</span>
                    <strong>{number(r.value)}</strong>
                  </div>
                ))}
              </div>
            </>
          ) : (
            <div className="empty-donut">
              <div className="donut-placeholder">
                <strong>{number(0)}</strong>
                <span>{t("total")}</span>
              </div>
              <p>{t("emptyCharts")}</p>
            </div>
          )}
        </section>
      </div>
      <div className="dashboard-bottom">
        <section className="panel recent-panel">
          <div className="panel-heading">
            <div>
              <h2>{t(shop ? "recentOrders" : "recentReports")}</h2>
              <p>{t("recentSub")}</p>
            </div>
            <Link
              className="text-link"
              href={`/${portal}/${shop ? "orders" : "crop-reports"}`}
            >
              {t("viewAll")}
              <ArrowUpRight size={15} />
            </Link>
          </div>
          {rows.length ? (
            <DataTable
              rows={rows
                .slice()
                .sort((a, b) => b.$createdAt.localeCompare(a.$createdAt))
                .slice(0, 5)}
              columns={
                shop
                  ? ["reference", "total", "status"]
                  : ["super_admin", "department_admin"].includes(profile.role)
                    ? ["plant", "disease", "confidence", "$createdAt"]
                    : ["cropType", "township", "status"]
              }
            />
          ) : (
            <EmptyState
              description={t(shop ? "emptyGeneral" : "emptyReports")}
              action={
                <Link
                  className="text-link"
                  href={`/${portal}/${shop ? "products" : "crop-reports"}`}
                >
                  {t(shop ? "products" : "crop-reports")}
                  <ChevronRight size={15} />
                </Link>
              }
            />
          )}
        </section>
        <WorkspaceFlow shop={shop} counts={flowCounts} />
      </div>
      {shop ? <section className="panel" style={{marginBottom:22}}><div className="panel-heading"><h2>{t("popularProducts")}</h2><Link className="text-link" href="/shop/products">{t("viewAll")}<ArrowUpRight size={15}/></Link></div>{data.popularProducts?.length ? <DataTable rows={data.popularProducts} columns={["name","quantitySold","total"]}/> : <EmptyState description={t("emptyCharts")}/>}</section> : null}
    </div>
  );
}
function ChartEmpty({ label }: { label: string }) {
  return (
    <div className="chart-empty-message">
      <Leaf size={22} strokeWidth={1.5} />
      <p>{label}</p>
    </div>
  );
}
