import type { Metadata } from "next";
import { Providers } from "@/src/components/providers";
import "@fontsource/manrope/400.css";
import "@fontsource/manrope/500.css";
import "@fontsource/manrope/600.css";
import "@fontsource/manrope/700.css";
import "@fontsource/manrope/800.css";
import "@fontsource/noto-sans-myanmar/400.css";
import "@fontsource/noto-sans-myanmar/500.css";
import "@fontsource/noto-sans-myanmar/600.css";
import "./globals.css";
export const metadata: Metadata = {
  title: { default: "တောင်သူ့မိတ်ဆွေ", template: "%s · တောင်သူ့မိတ်ဆွေ" },
  description:
    "A shared agricultural workspace for Myanmar’s Department of Agriculture and local agricultural shops.",
  other: { "page-type": "software", "site-kind": "software" },
};
export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="my" data-type="software" suppressHydrationWarning>
      <head>
        <script id="workspace-theme" dangerouslySetInnerHTML={{ __html: `(function(){try{document.documentElement.dataset.theme=localStorage.getItem('agrilink-theme')==='dark'?'dark':'light'}catch(e){}})()` }} />
      </head>
      <body>
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
