import { NextRequest } from "next/server";
import { ApiError, invoke } from "@/src/lib/appwrite/server";
import { sessionClient } from "@/src/lib/appwrite/server";
import { requestOrigin } from "@/src/lib/request-origin";
export const maxDuration = 300;
async function handler(
  request: NextRequest,
  context: { params: Promise<{ path: string[] }> },
) {
  try {
    const { path } = await context.params;
    const route = `/${path.join("/")}`;
    const isPublic = path[0] === "public" || route === "/health";
    if (!isPublic && !(await sessionClient()).secret)
      return Response.json({ error: "Please sign in" }, { status: 401 });
    if (!["GET", "HEAD"].includes(request.method)) {
      const origin = request.headers.get("origin");
      if (!isPublic && (!origin || origin !== requestOrigin(request)))
        return Response.json(
          { error: "Invalid request origin" },
          { status: 403 },
        );
    }
    if (path[0] === "auth")
      return Response.json(
        { error: "Use the authentication endpoint" },
        { status: 404 },
      );
    const body = ["GET", "HEAD", "DELETE"].includes(request.method)
      ? undefined
      : await request.json();
    if (
      route.match(/^\/knowledge\/[a-zA-Z0-9._-]{1,36}\/process$/) &&
      request.method === "POST"
    ) {
      const { ingestKnowledge } = await import("@/src/lib/ingestion");
      return Response.json(await ingestKnowledge(path[1]), {
        headers: { "Cache-Control": "no-store" },
      });
    }
    const result = await invoke(
      `${route}${request.nextUrl.search}`,
      request.method,
      body,
      { anonymous: isPublic },
    );
    return Response.json(result, {
      headers: { "Cache-Control": "no-store" },
    });
  } catch (error) {
    const status =
      error instanceof ApiError
        ? error.status
        : error && typeof error === "object" && "code" in error
          ? Number(error.code)
          : 500;
    return Response.json(
      {
        error:
          error instanceof Error && status < 500
            ? error.message
            : "The backend is unavailable. Please retry or contact your administrator.",
      },
      { status: status >= 400 && status < 600 ? status : 500 },
    );
  }
}
export { handler as GET, handler as POST, handler as PATCH, handler as DELETE };
