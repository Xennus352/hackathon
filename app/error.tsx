"use client";
import { usePreferences } from "@/src/components/providers";
import { Sprout } from "lucide-react";
export default function Error({ reset }: { reset: () => void }) {
  const { t } = usePreferences();
  return (
    <div className="boot-screen">
      <Sprout size={36} />
      <h1>တောင်သူ့မိတ်ဆွေ</h1>
      <p>{t("appError")}</p>
      <button className="button primary" onClick={reset}>
        {t("retry")}
      </button>
      <a href="/login" className="text-link">
        {t("backToLogin")}
      </a>
    </div>
  );
}
