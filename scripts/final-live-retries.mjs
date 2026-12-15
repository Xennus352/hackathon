import { readFileSync, writeFileSync } from "node:fs";
import assert from "node:assert/strict";
import { Client, Functions } from "node-appwrite";
import { Client as WebClient, TablesDB, Storage } from "appwrite";
const config = JSON.parse(readFileSync("backend/schema.json"));
const accounts = JSON.parse(readFileSync("/tmp/agrilink-test-accounts.json"));
const sessions = JSON.parse(readFileSync("/tmp/agrilink-test-sessions.json"));
const state = JSON.parse(readFileSync("/tmp/agrilink-test-artifacts.json"));
const [admin, department, , , shopB] = accounts;
const artifact = (table) => state.artifacts.find((a) => a.table === table).id;
const web = (account) => {
  const c = new WebClient()
    .setEndpoint(config.endpoint)
    .setProject(config.projectId);
  if (account) c.setSession(sessions[account.id]);
  return c;
};
async function call(account, path, method = "GET", body) {
  if (path.endsWith("/process")) {
    const r = await fetch(`http://localhost:3000/api/backend${path}`, {
      method,
      headers: {
        origin: "http://localhost:3000",
        "content-type": "application/json",
        cookie: `agrilink-session=${sessions[account.id]}`,
      },
      body: JSON.stringify(body || {}),
    });
    const data = await r.json();
    assert.ok(r.ok, data.error);
    return data;
  }
  const client = new Client()
    .setEndpoint(config.endpoint)
    .setProject(config.projectId);
  if (account) client.setSession(sessions[account.id]);
  const r = await new Functions(client).createExecution({
    functionId: "agrilink-api",
    xpath: path,
    method,
    body: body ? JSON.stringify(body) : undefined,
  });
  const data = JSON.parse(r.responseBody || "{}");
  assert.ok(
    r.responseStatusCode >= 200 && r.responseStatusCode < 300,
    `${path}: ${r.responseStatusCode} ${data.error}`,
  );
  return data;
}
async function test(name, fn) {
  try {
    await fn();
    const prior = state.results.find((r) => r.name === name);
    if (prior) {
      prior.status = "passed";
      delete prior.error;
      prior.retested = true;
    } else state.results.push({ name, status: "passed" });
    console.log("PASS", name);
  } catch (e) {
    console.error("FAIL", name, e.message);
    process.exitCode = 1;
  }
  writeFileSync(
    "/tmp/agrilink-test-artifacts.json",
    JSON.stringify(state, null, 2),
  );
}
await test("Anonymous direct database and private image access denied", async () => {
  let denied = false;
  try {
    await new TablesDB(web(null)).getRow({
      databaseId: "agrilink",
      tableId: "crop_reports",
      rowId: artifact("crop_reports"),
    });
  } catch (e) {
    assert.equal(e.code, 404);
    assert.equal(e.type, "row_not_found");
    denied = true;
  }
  assert.ok(denied);
  const report = await call(
    department,
    `/data/crop_reports/${artifact("crop_reports")}`,
  );
  const response = await fetch(
    new Storage(web(null)).getFileView({
      bucketId: "agricultural-documents",
      fileId: report.imageIds[0],
    }),
  );
  assert.ok([401, 403, 404].includes(response.status));
});
await test("Direct Appwrite cross-shop read is denied", async () => {
  let denied = false;
  try {
    await new TablesDB(web(shopB)).getRow({
      databaseId: "agrilink",
      tableId: "products",
      rowId: artifact("products"),
    });
  } catch (e) {
    assert.equal(e.code, 404);
    assert.equal(e.type, "row_not_found");
    denied = true;
  }
  assert.ok(denied);
});
await test("Approval publication and Flutter synchronization", async () => {
  const id = artifact("knowledge_documents");
  const manifest = await call(null, "/public/knowledge/manifest");
  const changes = await call(
    null,
    `/public/knowledge/changes?after=0&until=${manifest.version}`,
  );
  assert.ok(
    changes.rows.some((r) => r.documentId === id && r.action === "publish"),
  );
  const published = await call(null, `/public/knowledge/documents/${id}`);
  assert.ok(published.chunks.length);
  assert.equal(published.chunks[0].embedding.length, 384);
  await call(department, `/knowledge/${id}/review`, "POST", {
    action: "archive",
  });
  let denied = false;
  try {
    await call(null, `/public/knowledge/documents/${id}`);
  } catch (e) {
    assert.match(e.message, /404/);
    denied = true;
  }
  assert.ok(denied);
  const next = await call(null, "/public/knowledge/manifest");
  const tombstone = await call(
    null,
    `/public/knowledge/changes?after=${manifest.version}&until=${next.version}`,
  );
  assert.ok(
    tombstone.rows.some((r) => r.action === "archive" && r.documentId === id),
  );
});
await test("Knowledge revision synchronization excludes superseded chunks", async () => {
  const id = artifact("knowledge_documents");
  await call(department, `/knowledge/${id}/review`, "POST", {
    action: "revise",
  });
  await call(department, `/knowledge/${id}/process`, "POST", {});
  await call(department, `/knowledge/${id}/review`, "POST", {
    action: "approve",
  });
  const before = await call(null, "/public/knowledge/manifest");
  await call(department, `/knowledge/${id}/review`, "POST", {
    action: "publish",
  });
  const after = await call(null, "/public/knowledge/manifest");
  assert.equal(Number(after.version), Number(before.version) + 1);
  const changes = await call(
    null,
    `/public/knowledge/changes?after=${before.version}&until=${after.version}`,
  );
  assert.equal(changes.rows.length, 1);
  assert.equal(changes.rows[0].documentVersion, 2);
  const document = await call(null, `/public/knowledge/documents/${id}`);
  assert.equal(document.document.version, 2);
  assert.ok(
    document.chunks.every(
      (c) =>
        c.documentVersion === 2 &&
        c.runId === document.document.processingRunId,
    ),
  );
  await call(department, `/knowledge/${id}/review`, "POST", {
    action: "archive",
  });
});
await test("Role changes revoke historical direct shop read grants", async () => {
  const profile = await call(shopB, "/me");
  const shopId = profile.profile.shopId;
  await call(admin, `/staff/${shopB.id}`, "PATCH", {
    role: "agriculture_officer",
  });
  const login = await call(null, "/auth/login", "POST", {
    email: shopB.email,
    password: shopB.password,
  });
  sessions[shopB.id] = login.secret;
  let denied = false;
  try {
    await new TablesDB(web(shopB)).getRow({
      databaseId: "agrilink",
      tableId: "shops",
      rowId: shopId,
    });
  } catch (e) {
    assert.equal(e.code, 404);
    denied = true;
  }
  assert.ok(denied);
  await call(admin, `/staff/${shopB.id}`, "PATCH", { role: "shop_owner" });
});
console.log(
  JSON.stringify({
    passed: state.results.filter((r) => r.status === "passed").length,
    failed: state.results.filter((r) => r.status === "failed").length,
  }),
);
