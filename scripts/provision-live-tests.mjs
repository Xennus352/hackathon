import { Client, Users, TablesDB, Permission, Role } from "node-appwrite";
import { readFileSync, writeFileSync } from "node:fs";
import { randomBytes } from "node:crypto";
import {
  identityLabel,
  labelFor,
} from "../backend/agrilink-api/src/policy.mjs";
const schema = JSON.parse(readFileSync("backend/schema.json"));
if (!process.env.APPWRITE_API_KEY)
  throw new Error(
    "Live test provisioning requires an authorized maintenance APPWRITE_API_KEY with users.read/users.write and documents.read/documents.write. Alternatively provision disposable fixtures through connected Appwrite MCP.",
  );
const client = new Client()
  .setEndpoint(schema.endpoint)
  .setProject(schema.projectId)
  .setKey(process.env.APPWRITE_API_KEY)
  .addHeader(
    "X-Appwrite-Reason",
    "Provision disposable AgriLink acceptance-test fixtures",
  );
const users = new Users(client),
  db = new TablesDB(client),
  accounts = [];
for (const [index, role] of [
  "super_admin",
  "department_admin",
  "agriculture_officer",
  "shop_owner",
  "shop_owner",
  "agriculture_officer",
  "none",
].entries()) {
  const id = `verify_${randomBytes(8).toString("hex")}`;
  const account = {
    id,
    email: `agrilink-${id}@example.com`,
    password: randomBytes(24).toString("base64url"),
    role,
    townships: [index === 5 ? "Other Township" : "Verify Township"],
  };
  await users.create({
    userId: id,
    email: account.email,
    password: account.password,
    name: `__VERIFY__ ${role}`,
  });
  if (role !== "none") {
    await users.updateLabels({
      userId: id,
      labels: [labelFor(role), identityLabel(role, id)],
    });
    await db.createRow({
      databaseId: schema.databaseId,
      tableId: "staff_profiles",
      rowId: id,
      data: {
        userId: id,
        email: account.email,
        name: `__VERIFY__ ${role}`,
        role,
        active: true,
        status: "active",
        townships: account.townships,
      },
      permissions: [Permission.read(Role.user(id))],
    });
  }
  accounts.push(account);
  writeFileSync("/tmp/agrilink-test-accounts.json", JSON.stringify(accounts), {
    mode: 0o600,
  });
}
console.log(
  `Provisioned ${accounts.length} disposable accounts. Credentials are in the private temporary fixture file. Run npm run test:live, then node scripts/cleanup-live-tests.mjs.`,
);
