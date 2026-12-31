import { Download } from "lucide-react";
import { usePreferences } from "./providers";

export function AppDownload({ className }: { className: string }) {
  const { t } = usePreferences();
  return (
    <a href="/app-release.apk" download="Taung-Thu-Meit-Swe.apk" className={className}>
      <Download size={18} aria-hidden="true" />
      <span>
        {t("downloadAndroid")}
        <small>APK · 239 MB</small>
      </span>
    </a>
  );
}
