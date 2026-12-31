import { Download } from "lucide-react";
import { usePreferences } from "./providers";

const APK_URL =
  "https://github.com/Xennus352/hackathon/releases/download/v1.0.0/Taung-Thu-Mate-Swe-v1.0.0.apk";

export function AppDownload({ className }: { className: string }) {
  const { t } = usePreferences();
  return (
    <a href={APK_URL} className={className}>
      <Download size={18} aria-hidden="true" />
      <span>
        {t("downloadAndroid")}
        <small>APK · 239 MB</small>
      </span>
    </a>
  );
}
