import "server-only";
import { Account, Client, Functions, ExecutionMethod } from "node-appwrite";
import { cookies } from "next/headers";
import { appwriteConfig as config } from "./config";
export const SESSION_COOKIE = "agrilink-session";
export async function sessionClient() {
  const secret = (await cookies()).get(SESSION_COOKIE)?.value;
  const client = new Client()
    .setEndpoint(config.endpoint)
    .setProject(config.projectId);
  if (secret) client.setSession(secret);
  return { client, account: new Account(client), secret };
}
export class ApiError extends Error {
  constructor(
    message: string,
    public status: number,
  ) {
    super(message);
  }
}
export async function invoke<T>(
  path: string,
  method: string = "GET",
  body?: unknown,
  options?: { anonymous?: boolean; async?: boolean },
): Promise<T> {
  const { client } = options?.anonymous
    ? {
        client: new Client()
          .setEndpoint(config.endpoint)
          .setProject(config.projectId),
      }
    : await sessionClient();
  const execution = await new Functions(client).createExecution({
    functionId: config.functionId,
    xpath: path,
    method: method as ExecutionMethod,
    body: body === undefined ? undefined : JSON.stringify(body),
    async: options?.async ?? false,
    headers: { "content-type": "application/json" },
  });
  if (options?.async)
    return { executionId: execution.$id, status: "queued" } as T;
  if (!execution.responseBody)
    throw new ApiError(
      "The Appwrite API is not ready. Check its deployment and execution logs.",
      503,
    );
  let result;
  try {
    result = JSON.parse(execution.responseBody);
  } catch {
    throw new ApiError("The backend returned an invalid response.", 502);
  }
  if (execution.responseStatusCode >= 400)
    throw new ApiError(
      result.error || "The operation failed.",
      execution.responseStatusCode,
    );
  return result as T;
}
