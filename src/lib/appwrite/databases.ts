import type { Page, Row } from "./types";
export async function api<T>(path: string, init?: RequestInit): Promise<T> {
  const response = await fetch(`/api/backend${path}`, {
    ...init,
    headers: { "content-type": "application/json", ...init?.headers },
    cache: "no-store",
  });
  const data = await response.json();
  if (response.status === 401 && typeof window !== "undefined") {
    // A document navigation clears cached private client state after session expiry.
    // eslint-disable-next-line @next/next/no-location-assign-relative-destination
    window.location.assign("/login");
  }
  if (!response.ok)
    throw new Error(data.error || `Request failed (${response.status})`);
  return data;
}
export const dataService = {
  list: (table: string, params = "") =>
    api<Page>(`/data/${table}${params ? `?${params}` : ""}`),
  get: (table: string, id: string) => api<Row>(`/data/${table}/${id}`),
  create: (table: string, data: unknown) =>
    api<Row>(`/data/${table}`, { method: "POST", body: JSON.stringify(data) }),
  update: (table: string, id: string, data: unknown) =>
    api<Row>(`/data/${table}/${id}`, {
      method: "PATCH",
      body: JSON.stringify(data),
    }),
  delete: (table: string, id: string) =>
    api<{ ok: boolean }>(`/data/${table}/${id}`, { method: "DELETE" }),
};
