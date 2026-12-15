"use client";
import type { ReactNode } from "react";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Shell } from "./shell";
import { ProfileProvider } from "./portal-view";
import type { StaffProfile } from "@/src/lib/appwrite/types";
import { api } from "@/src/lib/appwrite/databases";
import { LoadingState } from "./ui";

export function ProtectedWorkspace({
  portal,
  children,
}: {
  portal: "department" | "shop";
  children: ReactNode;
}) {
  const [profile, setProfile] = useState<StaffProfile | null>(null);
  const [loading, setLoading] = useState(true);
  const router = useRouter();

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const result = await api<{ profile: StaffProfile }>("/me");
        if (active) setProfile(result.profile);
      } catch {
        if (active) {
          router.replace("/login");
          router.refresh();
        }
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, [portal, router]);

  if (loading) return <LoadingState fullScreen />;
  if (!profile) return null;

  return (
    <ProfileProvider profile={profile} onUpdated={setProfile}>
      <Shell portal={portal} profile={profile}>
        {children}
      </Shell>
    </ProfileProvider>
  );
}
