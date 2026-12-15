export type UserRole =
  | "super_admin"
  | "department_admin"
  | "agriculture_officer"
  | "shop_owner";
export interface StaffProfile {
  $id: string;
  userId: string;
  name: string;
  email: string;
  role: UserRole;
  active: boolean;
  shopId?: string;
  townships?: string[];
  region?: string;
  phone?: string;
}
export type Row = Record<string, unknown> & {
  $id: string;
  $createdAt: string;
  $updatedAt: string;
  status?: string;
};
export interface Page<T = Row> {
  rows: T[];
  total: number;
}
export interface DashboardData {
  metrics: Record<string, number>;
  reports?: Row[];
  knowledge?: Row[];
  announcements?: Row[];
  products?: Row[];
  categories?: Row[];
  orders?: Row[];
  inventory?: Row[];
  popularProducts?: Row[];
}
export const str = (row: Record<string, unknown>, key: string) =>
  String(row[key] ?? "");
export const num = (row: Record<string, unknown>, key: string) =>
  Number(row[key] ?? 0);
export const strings = (row: Record<string, unknown>, key: string): string[] =>
  Array.isArray(row[key]) ? (row[key] as string[]) : [];
