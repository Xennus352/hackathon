import { Client, TablesDB, Storage, Users, Query } from "node-appwrite";
import { readFileSync } from "node:fs";
const schema = JSON.parse(readFileSync("backend/schema.json"));
if (!process.env.APPWRITE_API_KEY)
  throw new Error(
    "Cleanup requires an authorized maintenance APPWRITE_API_KEY, or use connected Appwrite MCP to remove the exact recorded disposable fixture IDs.",
  );
const accounts = JSON.parse(readFileSync("/tmp/agrilink-test-accounts.json"));
if (
  !accounts.length ||
  accounts.some(
    (a) => !a.id.startsWith("verify_") || !a.email.endsWith("@example.com"),
  )
)
  throw new Error(
    "Refusing cleanup: fixture identities do not match the disposable test-account policy.",
  );
let artifacts = [];
try {
  artifacts = JSON.parse(
    readFileSync("/tmp/agrilink-test-artifacts.json"),
  ).artifacts;
} catch {}
const client = new Client()
  .setEndpoint(schema.endpoint)
  .setProject(schema.projectId)
  .setKey(process.env.APPWRITE_API_KEY)
  .addHeader(
    "X-Appwrite-Reason",
    "Remove only disposable AgriLink acceptance-test fixtures",
  );
const db = new TablesDB(client),
  storage = new Storage(client),
  users = new Users(client);
const userIds = new Set(accounts.map((a) => a.id)),
  roots = new Set([...userIds, ...artifacts.map((a) => a.id)]),
  rowsByTable = new Map();
for (const table of schema.collections) {
  const rows = [];
  let cursor;
  do {
    const page = await db.listRows({
      databaseId: schema.databaseId,
      tableId: table.id,
      queries: [
        Query.limit(100),
        ...(cursor ? [Query.cursorAfter(cursor)] : []),
      ],
    });
    rows.push(...page.rows);
    cursor = page.rows.length === 100 ? page.rows.at(-1).$id : null;
  } while (cursor);
  rowsByTable.set(table.id, rows);
}
let changed = true;
while (changed) {
  changed = false;
  for (const [table, rows] of rowsByTable)
    for (const row of rows) {
      if (roots.has(row.$id) || table === "rate_limits") continue;
      const linked =
        ["userId", "ownerId", "actorId", "authorId", "assignedBy"].some((k) =>
          userIds.has(row[k]),
        ) ||
        [
          "shopId",
          "orderId",
          "productId",
          "documentId",
          "reportId",
          "entityId",
          "resourceId",
        ].some((k) => roots.has(row[k]));
      if (linked) {
        roots.add(row.$id);
        changed = true;
      }
    }
}
let deleted = 0;
for (const [table, rows] of rowsByTable)
  for (const row of rows) {
    if (!roots.has(row.$id) || table === "rate_limits") continue;
    if (table === "file_records")
      try {
        await storage.deleteFile({ bucketId: row.bucketId, fileId: row.$id });
      } catch (e) {
        if (e.code !== 404) throw e;
      }
    await db.deleteRow({
      databaseId: schema.databaseId,
      tableId: table,
      rowId: row.$id,
    });
    deleted++;
    if (table === "staff_profiles" && row.name.startsWith("__VERIFY__"))
      userIds.add(row.userId);
  }
for (const item of artifacts.filter((a) => a.table === "auth_users"))
  userIds.add(item.id);
for (const userId of userIds) {
  try {
    await users.delete({ userId });
  } catch (e) {
    if (e.code !== 404) throw e;
  }
}
console.log(
  `Removed ${deleted} fixture rows and ${userIds.size} disposable users. Existing project resources were preserved.`,
);
