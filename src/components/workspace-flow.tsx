"use client";

import Link from "next/link";
import {
  ArrowUpRight,
  BookOpen,
  FileUp,
  ScanLine,
  Package,
  ShoppingBag,
  CheckCheck,
} from "lucide-react";
import { usePreferences } from "./providers";

export function WorkspaceFlow({
  shop,
  counts,
}: {
  shop: boolean;
  counts: [number, number, number];
}) {
  const { t, language } = usePreferences();
  const nodes = shop
    ? [
        { label: "products", icon: Package, href: "/shop/products" },
        { label: "orders", icon: ShoppingBag, href: "/shop/orders" },
        { label: "completedOrders", icon: CheckCheck, href: "/shop/orders" },
      ]
    : [
        { label: "draft", icon: FileUp, href: "/department/knowledge-upload" },
        {
          label: "reviews",
          icon: ScanLine,
          href: "/department/knowledge-processing",
        },
        {
          label: "published",
          icon: BookOpen,
          href: "/department/knowledge-upload",
        },
      ];
  return (
    <section className="panel workspace-flow">
      <div className="panel-heading">
        <div>
          <span className="section-kicker">
            {t(shop ? "shop" : "knowledge")}
          </span>
          <h2>{t(shop ? "orderFlow" : "knowledgeFlow")}</h2>
        </div>
        <ArrowUpRight size={18} className="muted" />
      </div>
      <div className="flow-visual">
        <svg
          className="flow-wires"
          viewBox="0 0 600 100"
          preserveAspectRatio="none"
          fill="none"
          aria-hidden="true"
        >
          <path
            className="flow-wire-track"
            d="M126 26H174C203 26 194 66 223 66H247C271 66 255 26 274 26M326 26H374C403 26 394 66 423 66H447C471 66 455 26 474 26"
          />
          <path
            className="flow-wire-signal"
            d="M126 26H174C203 26 194 66 223 66H247C271 66 255 26 274 26M326 26H374C403 26 394 66 423 66H447C471 66 455 26 474 26"
          />
        </svg>
        <div className="flow-nodes">
          {nodes.map(({ label, icon: Icon, href }, index) => (
            <Link href={href} className="flow-node" key={label}>
              <span className="flow-node-icon">
                <Icon size={22} strokeWidth={1.6} />
              </span>
              <strong>
                {counts[index].toLocaleString(
                  language === "my" ? "my-MM" : "en-GB",
                )}
              </strong>
              <span>{t(label)}</span>
            </Link>
          ))}
        </div>
      </div>
      <div className="flow-footer">
        <p>{t(shop ? "shopOperationsHint" : "pipelineHint")}</p>
        <Link
          href={shop ? "/shop/products" : "/department/knowledge-upload"}
          aria-label={t("openWorkspace")}
          className="flow-open"
        >
          <ArrowUpRight size={19} />
        </Link>
      </div>
    </section>
  );
}
