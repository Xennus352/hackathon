"use client";
import { createContext, useContext, type ReactNode } from "react";
import type { StaffProfile } from "@/src/lib/appwrite/types";
import { Dashboard } from "./dashboard";
import { ResourcePage } from "./resource-page";
import { Settings } from "./settings";
import { FarmerPosts } from "./farmer-posts";
import { Communities } from "./communities";
const ProfileContext = createContext<{profile: StaffProfile; onUpdated: (profile: StaffProfile) => void} | null>(null);
export function ProfileProvider({
  profile,
  onUpdated,
  children,
}: {
  profile: StaffProfile;
  onUpdated: (profile: StaffProfile) => void;
  children: ReactNode;
}) {
  return <ProfileContext value={{profile, onUpdated}}>{children}</ProfileContext>;
}
export function PortalView({
  portal,
  section,
}: {
  portal: "department" | "shop";
  section: string;
}) {
  const context = useContext(ProfileContext);
  if (!context) return null;
  const {profile, onUpdated} = context;
  if (section === "dashboard")
    return (
      <Dashboard
        portal={portal}
        profile={profile}
      />
    );
  if (portal === "shop" && section === "farmer-posts") return <FarmerPosts />;
  if (section === "settings") return <Settings profile={profile} onSaved={onUpdated} />;
  if (section === "farmers" || section === "customers")
    return <Communities portal={portal} />;
  return (
    <ResourcePage
      key={section}
      portal={portal}
      section={section}
      profile={profile}
    />
  );
}
