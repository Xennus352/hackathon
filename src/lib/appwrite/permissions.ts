import type { StaffProfile } from "./types";
// Presentation helpers only. The deployed Appwrite Function independently checks every request.
export const canAdminister = (profile: StaffProfile) =>
  ["super_admin", "department_admin"].includes(profile.role);
export const canManageShop = (profile: StaffProfile) =>
  profile.role === "shop_owner";
