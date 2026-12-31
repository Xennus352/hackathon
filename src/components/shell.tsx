"use client";
import Link from "next/link";
import Image from "next/image";
import { usePathname, useRouter } from "next/navigation";
import { useState, type ReactNode } from "react";
import {
  Sprout,
  LayoutDashboard,
  ClipboardList,
  UsersRound,
  UserRoundCheck,
  BookOpen,
  FileUp,
  Megaphone,
  Settings2,
  Store,
  Package,
  Tags,
  Boxes,
  ShoppingBag,
  Bell,
  ChevronDown,
  ChevronRight,
  LogOut,
  Menu,
  X,
  Moon,
  Sun,
  Globe2,
  CircleHelp,
  ArrowUpRight,
  MapPinned,
} from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { toast } from "sonner";
import type { StaffProfile, Page, Row } from "@/src/lib/appwrite/types";
import { api } from "@/src/lib/appwrite/databases";
import { usePreferences } from "./providers";
import { Modal } from "./ui";
const icons: Record<string, LucideIcon> = {
  dashboard: LayoutDashboard,
  "crop-reports": ClipboardList,
  farmers: UsersRound,
  officers: UserRoundCheck,
  shops: Store,
  "disease-knowledge": BookOpen,
  "knowledge-upload": FileUp,
  "service-requests": MapPinned,
  announcements: Megaphone,
  settings: Settings2,
  profile: Store,
  products: Package,
  categories: Tags,
  inventory: Boxes,
  "farmer-posts": Sprout,
  orders: ShoppingBag,
  customers: UsersRound,
};
export function Shell({
  portal,
  profile,
  children,
}: {
  portal: "department" | "shop";
  profile: StaffProfile;
  children: ReactNode;
}) {
  const { t, language, setLanguage, theme, setTheme } = usePreferences();
  const pathname = usePathname();
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [notifications, setNotifications] = useState<Row[] | null>(null);
  const [help, setHelp] = useState(false);
  const section = pathname.split("/")[2] || "dashboard";
  const admin = ["super_admin", "department_admin"].includes(profile.role);
  const groups =
    portal === "department"
      ? ([
          [
            "workspace",
            [
              "dashboard",
              "crop-reports",
              "farmers",
              ...(admin ? ["officers", "shops", "products"] : []),
            ],
          ],
          [
            "knowledge",
            ["disease-knowledge", "knowledge-upload"],
          ],
          ["management", ["service-requests", "announcements"]],
        ] as const)
      : ([
          ["workspace", ["dashboard", "profile"]],
          [
            "management",
            [
              "products",
              "categories",
              "inventory",
              "orders",
              "farmer-posts",
              "customers",
            ],
          ],
        ] as const);
  async function signOut() {
    try {
      const r = await fetch("/api/auth/logout", { method: "POST" });
      if (!r.ok) throw new Error(t("appError"));
      router.replace("/login");
      router.refresh();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : t("appError"));
    }
  }
  async function loadNotifications() {
    try {
      const data = await api<Page>("/data/notifications");
      setNotifications(data.rows);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : t("appError"));
    }
  }
  return (
    <div className="app-shell">
      {open ? (
        <button
          className="sidebar-scrim"
          aria-label={t("close")}
          onClick={() => setOpen(false)}
        />
      ) : null}
      <aside className={`sidebar ${open ? "sidebar-open" : ""}`}>
        <Link href={`/${portal}/dashboard`} className="brand">
          <Image src="/logo.png" alt={t("appName")} width={58} height={58} className="brand-logo" priority />
          <span className="brand-name">{t("appName")}</span>
        </Link>
        <div className="workspace-switch">
          <span className="workspace-icon">
            {portal === "department" ? (
              <Sprout size={19} />
            ) : (
              <Store size={19} />
            )}
          </span>
          <span>
            <strong>{t(portal)}</strong>
            <small>{t("secureWorkspace")}</small>
          </span>
          <ChevronDown size={14} />
        </div>
        <nav className="sidebar-nav" aria-label={t("workspace")}>
          {groups.map(([label, links]) => (
            <div className="nav-group" key={label}>
              <p className="nav-label">{t(label)}</p>
              {links.map((item) => {
                const Icon = icons[item];
                return (
                  <Link
                    key={item}
                    href={`/${portal}/${item}`}
                    onNavigate={() => setOpen(false)}
                    aria-current={section === item ? "page" : undefined}
                    className={`nav-link ${section === item ? "active" : ""}`}
                  >
                    <Icon size={18} strokeWidth={1.8} />
                    <span>{t(item)}</span>
                    {section === item ? (
                      <span className="nav-active-dot" />
                    ) : null}
                  </Link>
                );
              })}
            </div>
          ))}
        </nav>
        <div className="sidebar-bottom">
          <Link
            className={`nav-link ${section === "settings" ? "active" : ""}`}
            href={`/${portal}/settings`}
          >
            <Settings2 size={18} />
            <span>{t("settings")}</span>
          </Link>
          <button className="nav-link" onClick={() => setHelp(true)}>
            <CircleHelp size={18} />
            <span>{t("support")}</span>
            <ArrowUpRight size={14} />
          </button>
          <div className="sidebar-person">
            <div className="avatar">{profile.name.slice(0, 1)}</div>
            <div>
              <strong>{profile.name}</strong>
              <small>{t(profile.role)}</small>
            </div>
            <button
              className="icon-button"
              onClick={signOut}
              aria-label={t("signOut")}
            >
              <LogOut size={17} />
            </button>
          </div>
        </div>
      </aside>
      <div className="workspace-main">
        <header className="topbar">
          <div className="breadcrumb">
            <button
              className="icon-button mobile-menu"
              aria-label={t("workspace")}
              onClick={() => setOpen(!open)}
            >
              {open ? <X size={20} /> : <Menu size={20} />}
            </button>
            <span>{t(portal)}</span>
            <ChevronRight size={14} />
            <strong>{t(section === "shops" ? "shopRegistry" : section)}</strong>
          </div>
          <div className="topbar-actions">
            <button
              className="language-button"
              onClick={() => setLanguage(language === "my" ? "en" : "my")}
              aria-label={t("language")}
            >
              <Globe2 size={16} />
              <span>{language === "my" ? "မြန်မာ" : "English"}</span>
              <ChevronDown size={12} />
            </button>
            <button
              className="icon-button"
              onClick={() => setTheme(theme === "light" ? "dark" : "light")}
              aria-label={t("theme")}
            >
              {theme === "light" ? <Moon size={18} /> : <Sun size={18} />}
            </button>
            <button
              className="icon-button notification-button"
              onClick={loadNotifications}
              aria-label={t("notifications")}
            >
              <Bell size={19} />
            </button>
            <span className="topbar-divider" />
            <div className="avatar small-avatar">
              {profile.name.slice(0, 1)}
            </div>
          </div>
        </header>
        <main className="page-content">{children}</main>
        <footer className="workspace-footer">
          <span>{t("appName")}</span>
          <span>
            <span className="tiny-leaf">
              <Sprout size={13} />
            </span>
            {t("healthyFields")}
          </span>
        </footer>
      </div>
      {help ? (
        <Modal title={t("support")} onClose={() => setHelp(false)}>
          <p className="guide-copy">{t("platformGuide")}</p>
          <p className="muted">{t("staffOnly")}</p>
        </Modal>
      ) : null}
      {notifications ? (
        <Modal
          title={t("notifications")}
          onClose={() => setNotifications(null)}
        >
          {notifications.length ? (
            notifications.map((n) => (
              <div className="notification-row" key={n.$id}>
                <Bell size={18} />
                <div>
                  <strong>{String(n.title)}</strong>
                  <p>{String(n.message || "")}</p>
                  <Link
                    href={String(n.href || `/${portal}/dashboard`)}
                    onClick={() => setNotifications(null)}
                  >
                    {t("viewDetails")} →
                  </Link>
                </div>
              </div>
            ))
          ) : (
            <p className="muted">{t("noNotifications")}</p>
          )}
        </Modal>
      ) : null}
    </div>
  );
}
