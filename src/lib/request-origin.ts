import type { NextRequest } from "next/server";

/** The internal Next URL can use the bind address; Host retains the browser origin. */
export function requestOrigin(request: NextRequest): string {
  const host = request.headers.get("host");
  if (!host) return request.nextUrl.origin;
  const url = new URL(`${request.nextUrl.protocol}//${host}`);
  if (url.host !== host || url.pathname !== "/" || url.username || url.password)
    throw new Error("Invalid request host");
  return url.origin;
}
