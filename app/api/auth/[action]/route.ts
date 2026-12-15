import { NextRequest } from "next/server";
import { cookies } from "next/headers";
import { Account, Client } from "appwrite";
import {
  ApiError,
  invoke,
  SESSION_COOKIE,
  sessionClient,
} from "@/src/lib/appwrite/server";
import { appwriteConfig } from "@/src/lib/appwrite/config";
import { requestOrigin } from "@/src/lib/request-origin";
export async function POST(
  request: NextRequest,
  context: { params: Promise<{ action: string }> },
) {
  try {
    const origin = requestOrigin(request);
    if (request.headers.get("origin") !== origin)
      return Response.json(
        { error: "Invalid request origin" },
        { status: 403 },
      );
    const { action } = await context.params;
    const jar = await cookies();
    if (action === "login") {
      const result = await invoke<{
        secret: string;
        expire: string;
        profile: { role: string };
      }>("/auth/login", "POST", await request.json(), { anonymous: true });
      jar.set(SESSION_COOKIE, result.secret, {
        httpOnly: true,
        secure: request.nextUrl.protocol === "https:" || (process.env.NODE_ENV === "production" && origin !== process.env.LAN_HTTP_ORIGIN),
        sameSite: "lax",
        path: "/",
        expires: new Date(result.expire),
      });
      return Response.json({
        redirect:
          result.profile.role === "shop_owner"
            ? "/shop/dashboard"
            : "/department/dashboard",
      });
    }
    if (action === "recovery") {
      const { email } = await request.json();
      await invoke(
        "/auth/recovery",
        "POST",
        { email, url: new URL("/reset-password", origin).href },
        { anonymous: true },
      );
      return Response.json({ ok: true });
    }
    if (action === "reset") {
      const body = await request.json();
      if (
        typeof body.password !== "string" ||
        body.password.length < 8 ||
        body.password.length > 256
      )
        return Response.json(
          { error: "Use a password of at least 8 characters" },
          { status: 422 },
        );
      const client = new Client()
        .setEndpoint(appwriteConfig.endpoint)
        .setProject(appwriteConfig.projectId);
      await new Account(client).updateRecovery({
        userId: body.userId,
        secret: body.secret,
        password: body.password,
      });
      return Response.json({ ok: true });
    }
    const { account, secret } = await sessionClient();
    if (!secret)
      return Response.json({ error: "Please sign in" }, { status: 401 });
    if (action === "logout") {
      try {
        await account.deleteSession({ sessionId: "current" });
      } catch (error) {
        if (!(error && typeof error === "object" && "code" in error && Number(error.code) === 401)) throw error;
      } finally {
        jar.delete(SESSION_COOKIE);
      }
      return Response.json({ ok: true });
    }
    if (action === "password") {
      const { password, oldPassword } = await request.json();
      if (
        typeof password !== "string" ||
        password.length < 8 ||
        password.length > 256 ||
        typeof oldPassword !== "string"
      )
        return Response.json(
          { error: "Use a password of at least 8 characters" },
          { status: 422 },
        );
      await account.updatePassword({ password, oldPassword });
      return Response.json({ ok: true });
    }
    if (action === "token") {
      await invoke("/me");
      const client = new Client()
        .setEndpoint(appwriteConfig.endpoint)
        .setProject(appwriteConfig.projectId)
        .setSession(secret);
      const jwt = await client.call(
        "post",
        new URL(`${appwriteConfig.endpoint}/account/jwts`),
        {
          "content-type": "application/json",
          "X-Appwrite-Project": appwriteConfig.projectId,
          "X-Appwrite-Session": secret,
        },
        { duration: 900 },
      );
      return Response.json(jwt, { headers: { "Cache-Control": "no-store" } });
    }
    return Response.json(
      { error: "Unknown authentication operation" },
      { status: 404 },
    );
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
            : "Authentication service unavailable. Check the Appwrite deployment and email configuration.",
      },
      { status: status >= 400 && status < 600 ? status : 500 },
    );
  }
}
