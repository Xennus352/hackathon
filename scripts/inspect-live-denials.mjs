import { readFileSync } from "node:fs";
import { Client, TablesDB } from "appwrite";
const config = JSON.parse(readFileSync("backend/schema.json"));
const accounts = JSON.parse(readFileSync("/tmp/agrilink-test-accounts.json"));
const sessions = JSON.parse(readFileSync("/tmp/agrilink-test-sessions.json"));
const artifacts = JSON.parse(
  readFileSync("/tmp/agrilink-test-artifacts.json"),
).artifacts;
const client = (account) => {
  const c = new Client()
    .setEndpoint(config.endpoint)
    .setProject(config.projectId);
  if (account) c.setSession(sessions[account.id]);
  return c;
};
for (const [name, account, table] of [
  ["anonymous", null, "crop_reports"],
  ["other shop", accounts[4], "products"],
]) {
  try {
    await new TablesDB(client(account)).getRow({
      databaseId: "agrilink",
      tableId: table,
      rowId: artifacts.find((a) => a.table === table).id,
    });
    console.log({ name, unexpectedAccess: true });
  } catch (e) {
    console.log({ name, code: e.code, type: e.type, message: e.message });
  }
}
