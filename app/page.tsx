import type { Metadata } from "next";
import { LandingPage } from "@/src/components/landing/landing-page";
import "../public/landing/tokens.css";

export const metadata: Metadata = {
  title: "တောင်သူ့မိတ်ဆွေ — Growing together",
  description: "တောင်သူဘဝတိုးတက်ဖို့ နည်းပညာနဲ့လက်တွဲစို့။ Crop insights, farming knowledge, and local agricultural shops for Myanmar’s farming community.",
};

export default function Home() {
  return <LandingPage />;
}
