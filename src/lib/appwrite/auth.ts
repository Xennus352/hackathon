import "server-only";
import { invoke } from "./server";
import type { StaffProfile } from "./types";
import { redirect } from "next/navigation";
export async function requireProfile(portal: "department" | "shop") {
  let profile: StaffProfile;
  try {
    profile = (await invoke<{ profile: StaffProfile }>("/me")).profile;
  } catch (error) {
    if (
      error &&
      typeof error === "object" &&
      (("status" in error && [401, 403].includes(Number(error.status))) ||
        ("code" in error && [401, 403].includes(Number(error.code))))
    )
      redirect("/login");
    throw error;
  }
  if (!profile.active) redirect("/login");
  if (portal === "department" && profile.role === "shop_owner")
    redirect("/shop/dashboard");
  if (portal === "shop" && profile.role !== "shop_owner")
    redirect("/department/dashboard");
  return profile;
}
