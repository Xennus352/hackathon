"use client";
import { browserClient, realtime } from "./client";
import { appwriteConfig } from "./config";
export async function subscribeToChanges(
  tables: string[],
  onChange: () => void,
  onError: (error: Error) => void,
) {
  let active = true;
  let subscriptions: { unsubscribe: () => void }[] = [];
  const connect = async () => {
    const response = await fetch("/api/auth/token", { method: "POST" });
    const body = await response.json();
    if (!response.ok)
      throw new Error(body.error || "Realtime authentication failed");
    if (!active) return;
    browserClient.setJWT(body.jwt);
    for (const sub of subscriptions) sub.unsubscribe();
    subscriptions = await Promise.all(
      tables.map((table) =>
        realtime.subscribe(
          `databases.${appwriteConfig.databaseId}.collections.${table}.documents`,
          () => onChange(),
        ),
      ),
    );
  };
  await connect();
  const timer = setInterval(
    () => {
      connect().catch(onError);
    },
    12 * 60 * 1000,
  );
  return () => {
    active = false;
    clearInterval(timer);
    for (const sub of subscriptions) sub.unsubscribe();
  };
}
