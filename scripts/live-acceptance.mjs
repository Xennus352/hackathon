/** Live acceptance run. Uses disposable accounts provisioned by MCP, never a server API key. */
import { readFileSync, writeFileSync } from "node:fs";
import assert from "node:assert/strict";
import { Client, Functions } from "node-appwrite";
import {
  Client as WebClient,
  Account,
  Realtime,
  TablesDB as WebTablesDB,
  Storage as WebStorage,
} from "appwrite";
const config = JSON.parse(
  readFileSync(new URL("../backend/schema.json", import.meta.url)),
);
const accounts = JSON.parse(
  readFileSync("/tmp/agrilink-test-accounts.json", "utf8"),
);
globalThis.window = globalThis;
const sessions = new Map();
const artifacts = [];
const results = [];
const persist = () =>
  writeFileSync(
    "/tmp/agrilink-test-artifacts.json",
    JSON.stringify({ artifacts, results }, null, 2),
  );
async function call(account, path, method = "GET", body, expected = 200) {
  const client = new Client()
    .setEndpoint(config.endpoint)
    .setProject(config.projectId);
  const secret = account && sessions.get(account.id);
  if (secret) client.setSession(secret);
  if (/^\/knowledge\/[^/]+\/process$/.test(path)) {
    const response = await fetch(`http://localhost:3000/api/backend${path}`, {
      method,
      headers: {
        "content-type": "application/json",
        origin: "http://localhost:3000",
        cookie: `agrilink-session=${secret}`,
      },
      body: JSON.stringify(body || {}),
    });
    const data = await response.json();
    if (response.status !== expected)
      throw new Error(`${path}: ${response.status} ${data.error || ""}`);
    return data;
  }
  const execution = await new Functions(client).createExecution({
    functionId: "agrilink-api",
    xpath: path,
    method: method,
    body: body ? JSON.stringify(body) : undefined,
    async: false,
  });
  let data;
  try {
    data = JSON.parse(execution.responseBody);
  } catch {
    throw new Error(
      `Invalid response: ${path} (${execution.responseStatusCode}); ${execution.errors || execution.status}`,
    );
  }
  if (execution.responseStatusCode !== expected)
    throw new Error(
      `${method} ${path}: expected ${expected}, received ${execution.responseStatusCode}; ${data.error || "unexpected response"}; ${execution.errors || ""}`,
    );
  return data;
}
async function test(name, fn) {
  try {
    await fn();
    results.push({ name, status: "passed" });
    console.log(`PASS ${name}`);
  } catch (e) {
    results.push({ name, status: "failed", error: e.message });
    console.log(`FAIL ${name}: ${e.message}`);
  }
  persist();
}
const IDForTest = () => `verify_signup_${Date.now()}`;
const remember = (table, row) => {
  artifacts.push({
    table,
    id: row.$id || row.id || row.reportId || row.orderId,
  });
  persist();
  return row;
};
const [superadmin, department, officer, shopA, shopB, otherOfficer] = accounts;
const web = (account) => {
  const c = new WebClient()
    .setEndpoint(config.endpoint)
    .setProject(config.projectId);
  if (account) c.setSession(sessions.get(account.id));
  return c;
};
await test("Live backend health", async () => {
  const health = await call(null, "/health");
  assert.equal(health.projectId, config.projectId);
});
for (const account of accounts) {
  await test(`Login ${account.role} ${account.id.endsWith("_4") ? "second shop" : ""}`, async () => {
    const result = await call(
      null,
      "/auth/login",
      "POST",
      { email: account.email, password: account.password },
      account.role === "none" ? 401 : 200,
    );
    if (account.role !== "none") {
      assert.ok(result.secret);
      sessions.set(account.id, result.secret);
    }
  });
}
writeFileSync(
  "/tmp/agrilink-test-sessions.json",
  JSON.stringify(Object.fromEntries(sessions)),
);
await test("Public account registration is disabled", async () => {
  let blocked = false;
  try {
    const created = await new Account(web(null)).create({
      userId: IDForTest(),
      email: `verify-signup-${Date.now()}@example.com`,
      password: crypto.randomUUID(),
    });
    remember("auth_users", created);
  } catch (e) {
    assert.equal(e.type, "user_count_exceeded");
    blocked = true;
  }
  assert.ok(blocked);
});
await test("Trusted administrator can provision staff despite public signup restriction", async () => {
  const created = await call(
    superadmin,
    "/staff",
    "POST",
    {
      email: `verify-staff-${Date.now()}@example.com`,
      name: "__VERIFY__ provisioned officer",
      role: "agriculture_officer",
      townships: ["Verify Township"],
      region: "Verification region",
      responsibilities: "__VERIFY__ crop review",
    },
    201,
  );
  remember("staff_profiles", created);
  remember("auth_users", created);
  const assignments = await call(
    superadmin,
    `/data/officer_assignments?parent=${created.id}`,
  );
  assert.equal(assignments.rows.length, 1);
  remember("officer_assignments", assignments.rows[0]);
});
await test("Shop cannot provision administrative users", () =>
  call(
    shopA,
    "/staff",
    "POST",
    { email: "forbidden@example.com", name: "Forbidden", role: "super_admin" },
    403,
  ));
await test("Anonymous private report query rejected", () =>
  call(null, "/data/crop_reports", "GET", undefined, 401));
await test("Shop cannot query official knowledge", () =>
  call(shopA, "/data/knowledge_documents", "GET", undefined, 403));
await test("Officer cannot query administrative audit logs", () =>
  call(officer, "/data/audit_logs", "GET", undefined, 403));
await test("Persistent staff session and current profile", async () => {
  const r = await call(superadmin, "/me");
  assert.equal(r.profile.role, "super_admin");
});
let aShop, product, category, report, knowledge, file, order;
await test("Create shop profile A", async () => {
  aShop = remember(
    "shops",
    await call(
      shopA,
      "/data/shops",
      "POST",
      {
        name: "__VERIFY__ shop A",
        ownerName: "__VERIFY__",
        phone: "test-only",
        address: "__VERIFY__",
        township: "Verify Township",
      },
      201,
    ),
  );
});
await test("Create shop profile B", async () => {
  remember(
    "shops",
    await call(
      shopB,
      "/data/shops",
      "POST",
      {
        name: "__VERIFY__ shop B",
        ownerName: "__VERIFY__",
        phone: "test-only",
        address: "__VERIFY__",
        township: "Other Township",
      },
      201,
    ),
  );
});
await test("Cross-shop profile read denied", () =>
  call(shopB, `/data/shops/${aShop.$id}`, "GET", undefined, 403));
await test("Owner cannot self-verify shop", () =>
  call(
    shopA,
    `/data/shops/${aShop.$id}`,
    "PATCH",
    { status: "verified" },
    403,
  ));
await test("Department verifies shop", () =>
  call(department, `/data/shops/${aShop.$id}`, "PATCH", {
    status: "verified",
  }));
await test("Create product category", async () => {
  category = remember(
    "categories",
    await call(
      shopA,
      "/data/categories",
      "POST",
      { name: "__VERIFY__ seeds" },
      201,
    ),
  );
});
await test("Create real product", async () => {
  product = remember(
    "products",
    await call(
      shopA,
      "/data/products",
      "POST",
      {
        name: "__VERIFY__ seed",
        categoryId: category.$id,
        category: "Seeds",
        price: 1200,
        unit: "bag",
        available: true,
      },
      201,
    ),
  );
  assert.equal(product.stock, 0);
});
await test("Cross-shop product read denied", () =>
  call(shopB, `/data/products/${product.$id}`, "GET", undefined, 403));
await test("Cross-shop product mutation denied", () =>
  call(
    shopB,
    `/data/products/${product.$id}`,
    "PATCH",
    { name: "not allowed" },
    403,
  ));
await test("Owner can save an exact stock quantity", () =>
  call(shopA, `/data/products/${product.$id}`, "PATCH", { stock: 0, expectedStock: 0 }));
await test("Transactional inventory adjustment", async () => {
  remember(
    "inventory_transactions",
    await call(
      shopA,
      "/inventory",
      "POST",
      {
        productId: product.$id,
        quantity: 5,
        reason: "__VERIFY__ initial stock",
      },
      201,
    ),
  );
  const p = await call(shopA, `/data/products/${product.$id}`);
  assert.equal(p.stock, 5);
});
await test("Products do not need a separate approval", async () => {
  const saved = await call(shopA, `/data/products/${product.$id}`);
  assert.equal(saved.approvalStatus, "approved");
});
await test("Farmer product discovery", async () => {
  const r = await call(null, `/public/products?shopId=${aShop.$id}`);
  assert.ok(r.rows.some((p) => p.$id === product.$id));
});
const image = {
  name: "verification.png",
  content:
    "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAusB9Wl2VbQAAAAASUVORK5CYII=",
};
let imageFile;
await test("Product image upload to Appwrite Storage", async () => {
  imageFile = remember(
    "file_records",
    await call(
      shopA,
      "/files",
      "POST",
      { kind: "product-images", file: image },
      201,
    ),
  );
  await call(shopA, `/data/products/${product.$id}`, "PATCH", {
    imageIds: [imageFile.id],
  });
});
await test("Image preview and download", async () => {
  const r = await call(shopA, `/files/${imageFile.id}`);
  assert.equal(r.mime, "image/png");
  assert.ok(r.content.length > 0);
});
await test("Other shop cannot read private file", () =>
  call(shopB, `/files/${imageFile.id}`, "GET", undefined, 403));
await test("Reject a forged image", () =>
  call(
    shopA,
    "/files",
    "POST",
    {
      kind: "product-images",
      file: {
        name: "fake.png",
        content: Buffer.from("not an image").toString("base64"),
      },
    },
    415,
  ));
await test("Authorized unreferenced file deletion removes Storage data", async () => {
  const uploaded = remember(
    "file_records",
    await call(
      shopA,
      "/files",
      "POST",
      { kind: "product-images", file: image },
      201,
    ),
  );
  await call(shopA, `/files/${uploaded.id}`, "DELETE");
  await call(shopA, `/files/${uploaded.id}`, "GET", undefined, 404);
});
await test("Optional product fields can be cleared", async () => {
  await call(shopA, `/data/products/${product.$id}`, "PATCH", {
    description: "Temporary description",
  });
  await call(shopA, `/data/products/${product.$id}`, "PATCH", {
    description: "",
  });
  const p = await call(shopA, `/data/products/${product.$id}`);
  assert.equal(p.description, "");
});
await test("Anonymous crop report with private image", async () => {
  report = await call(
    null,
    "/public/reports",
    "POST",
    {
      township: "Verify Township",
      city: "__VERIFY__",
      cropType: "__VERIFY__ rice",
      aiDiseasePrediction: "__VERIFY__ prediction",
      aiConfidence: 0.82,
      images: [image],
    },
    201,
  );
  remember("crop_reports", report);
  const r = await call(department, `/data/crop_reports/${report.reportId}`);
  assert.equal(r.status, "ai_processed");
  assert.notEqual(r.status, "confirmed");
  for (const id of r.imageIds) remember("file_records", { $id: id });
});
await test("Anonymous direct database and private image access denied", async () => {
  let denied = false;
  try {
    await new WebTablesDB(web(null)).getRow({
      databaseId: "agrilink",
      tableId: "crop_reports",
      rowId: report.reportId,
    });
  } catch (e) {
    assert.ok([401, 403, 404].includes(e.code));
    if (e.code === 404) assert.equal(e.type, "row_not_found");
    denied = true;
  }
  assert.ok(denied);
  const row = await call(department, `/data/crop_reports/${report.reportId}`);
  const url = new WebStorage(web(null)).getFileView({
    bucketId: config.buckets[0].id,
    fileId: row.imageIds[0],
  });
  const response = await fetch(url);
  assert.ok([401, 403, 404].includes(response.status));
});
await test("Direct Appwrite cross-shop read is denied", async () => {
  let denied = false;
  try {
    await new WebTablesDB(web(shopB)).getRow({
      databaseId: "agrilink",
      tableId: "products",
      rowId: product.$id,
    });
  } catch (e) {
    assert.ok([401, 403, 404].includes(e.code));
    if (e.code === 404) assert.equal(e.type, "row_not_found");
    denied = true;
  }
  assert.ok(denied);
});
await test("Officer township authorization", async () => {
  await call(officer, `/data/crop_reports/${report.reportId}`);
  await call(
    otherOfficer,
    `/data/crop_reports/${report.reportId}`,
    "GET",
    undefined,
    403,
  );
});
await test("Report assignment and verified diagnosis persist", async () => {
  await call(department, `/reports/${report.reportId}`, "PATCH", {
    status: "assigned",
    assignedOfficerId: officer.id,
  });
  await call(officer, `/reports/${report.reportId}`, "PATCH", {
    status: "confirmed",
    officerComments: "__VERIFY__ department verification",
  });
  const r = await call(department, `/data/crop_reports/${report.reportId}`);
  assert.equal(r.status, "confirmed");
  assert.equal(r.assignedOfficerId, officer.id);
});
await test("Officer comments persist", async () => {
  remember(
    "report_comments",
    await call(
      officer,
      `/reports/${report.reportId}/comments`,
      "POST",
      { comment: "__VERIFY__ review comment" },
      201,
    ),
  );
  const r = await call(officer, `/reports/${report.reportId}/comments`);
  assert.ok(r.rows.length);
});
await test("Farmer report tracking requires secret token", async () => {
  const r = await call(null, "/public/track", "POST", {
    type: "crop_reports",
    reference: report.reportId,
    trackingToken: report.trackingToken,
  });
  assert.equal(r.status, "confirmed");
  await call(
    null,
    "/public/track",
    "POST",
    {
      type: "crop_reports",
      reference: report.reportId,
      trackingToken: "0".repeat(64),
    },
    404,
  );
});
const orderInput = () => ({
  shopId: aShop.$id,
  customerName: "__VERIFY__ farmer",
  phone: "test-only",
  township: "Verify Township",
  deliveryMethod: "pickup",
  idempotencyKey: crypto.randomUUID(),
  items: [{ productId: product.$id, quantity: 3 }],
});
await test("Concurrent order stock reservation prevents overselling", async () => {
  const make = async () => {
    try {
      const r = await call(null, "/public/orders", "POST", orderInput(), 201);
      remember("orders", r);
      return r;
    } catch {
      return null;
    }
  };
  const submitted = await Promise.all([make(), make()]);
  assert.equal(submitted.filter(Boolean).length, 1);
  order = submitted.find(Boolean);
  const p = await call(shopA, `/data/products/${product.$id}`);
  assert.equal(p.stock, 2);
});
await test("Shop isolation for orders", async () => {
  await call(shopB, `/data/orders/${order.orderId}`, "GET", undefined, 403);
  const list = await call(shopB, "/data/orders");
  assert.equal(list.total, 0);
});
await test("Order processing lifecycle", async () => {
  for (const status of [
    "accepted",
    "processing",
    "ready_for_pickup",
    "completed",
  ])
    await call(shopA, `/orders/${order.orderId}`, "PATCH", { status });
  const r = await call(shopA, `/data/orders/${order.orderId}`);
  assert.equal(r.status, "completed");
});
await test("Completed order cannot be reopened", () =>
  call(shopA, `/orders/${order.orderId}`, "PATCH", { status: "pending" }, 409));
await test("Location and service request writes persist", async () => {
  const loc = remember(
    "agricultural_locations",
    await call(
      department,
      "/data/agricultural_locations",
      "POST",
      {
        name: "__VERIFY__ location",
        region: "Verification",
        city: "Verification",
        township: "Verify Township",
      },
      201,
    ),
  );
  const locations = await call(null, "/public/locations");
  assert.ok(locations.rows.some((r) => r.$id === loc.$id));
  const request = remember(
    "service_requests",
    await call(
      department,
      "/data/service_requests",
      "POST",
      {
        township: "Verify Township",
        subject: "__VERIFY__ request",
        description: "Test request",
        status: "submitted",
      },
      201,
    ),
  );
  await call(department, `/data/service_requests/${request.$id}`, "PATCH", {
    status: "resolved",
  });
  assert.equal(
    (await call(department, `/data/service_requests/${request.$id}`)).status,
    "resolved",
  );
});
await test("Structured disease knowledge is publishable only by department administrators", async () => {
  const disease = remember(
    "disease_knowledge",
    await call(
      department,
      "/data/disease_knowledge",
      "POST",
      {
        name: "__VERIFY__ disease",
        burmeseName: "စမ်းသပ်မှတ်တမ်း",
        affectedCrops: ["__VERIFY__"],
        symptoms: "Verification only",
        prevention: "Verification only",
        treatment: "Verification only",
        safetyPrecautions: "Not agricultural advice",
        references: "Acceptance test",
        status: "draft",
      },
      201,
    ),
  );
  await call(
    shopA,
    `/data/disease_knowledge/${disease.$id}`,
    "PATCH",
    { status: "published" },
    403,
  );
  let published = await call(null, "/public/diseases");
  assert.ok(!published.rows.some((r) => r.$id === disease.$id));
  await call(department, `/data/disease_knowledge/${disease.$id}`, "PATCH", {
    status: "published",
  });
  published = await call(null, "/public/diseases");
  assert.ok(published.rows.some((r) => r.$id === disease.$id));
  await call(department, `/data/disease_knowledge/${disease.$id}`, "PATCH", {
    status: "archived",
  });
});
await test("Announcement publishing", async () => {
  const a = remember(
    "announcements",
    await call(
      department,
      "/data/announcements",
      "POST",
      {
        title: "__VERIFY__ announcement",
        body: "Acceptance test only",
        status: "published",
      },
      201,
    ),
  );
  const result = await call(null, "/public/announcements");
  assert.ok(result.rows.some((row) => row.$id === a.$id));
  await call(department, `/data/announcements/${a.$id}`, "PATCH", {
    status: "archived",
  });
});
function verificationPdf() {
  const stream = "BT /F1 12 Tf 72 720 Td (Synthetic acceptance-test content. Inspect rice fields regularly. Never publish this as agricultural advice.) Tj ET";
  const objects = [
    "<< /Type /Catalog /Pages 2 0 R >>",
    "<< /Type /Pages /Kids [3 0 R] /Count 1 >>",
    "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 4 0 R >> >> /Contents 5 0 R >>",
    "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>",
    `<< /Length ${stream.length} >>\nstream\n${stream}\nendstream`,
  ];
  let pdf = "%PDF-1.4\n";
  const offsets = [];
  for (const [index, object] of objects.entries()) {
    offsets.push(Buffer.byteLength(pdf));
    pdf += `${index + 1} 0 obj\n${object}\nendobj\n`;
  }
  const start = Buffer.byteLength(pdf);
  pdf += `xref\n0 6\n0000000000 65535 f \n${offsets.map(offset => String(offset).padStart(10, "0") + " 00000 n ").join("\n")}\ntrailer\n<< /Size 6 /Root 1 0 R >>\nstartxref\n${start}\n%%EOF`;
  return Buffer.from(pdf).toString("base64");
}
await test("Document upload to real Storage", async () => {
  file = remember(
    "file_records",
    await call(
      department,
      "/files",
      "POST",
      {
        kind: "agricultural-documents",
        file: {
          name: "verification.pdf",
          content: verificationPdf(),
        },
      },
      201,
    ),
  );
});
await test("Create unpublished knowledge", async () => {
  knowledge = remember(
    "knowledge_documents",
    await call(
      department,
      "/data/knowledge_documents",
      "POST",
      {
        title: "__VERIFY__ knowledge",
        category: "test",
        language: "my",
        source: "Acceptance test only",
        author: "Verification",
        fileId: file.id,
      },
      201,
    ),
  );
  await call(
    null,
    `/public/knowledge/documents/${knowledge.$id}`,
    "GET",
    undefined,
    404,
  );
});
await test("Actual extraction chunking and multilingual embeddings", async () => {
  await call(department, `/knowledge/${knowledge.$id}/process`, "POST", {});
  const d = await call(
    department,
    `/data/knowledge_documents/${knowledge.$id}`,
  );
  assert.equal(d.status, "review");
  assert.equal(d.embeddingDimensions, 384);
  const chunks = await call(
    department,
    `/data/knowledge_chunks?parent=${knowledge.$id}`,
  );
  assert.ok(chunks.rows.length);
  for (const c of chunks.rows) {
    remember("knowledge_chunks", c);
    assert.equal(c.embedding.length, 384);
    assert.ok(c.embedding.every(Number.isFinite));
  }
});
await test("Approval publication and Flutter synchronization", async () => {
  await call(department, `/knowledge/${knowledge.$id}/review`, "POST", {
    action: "approve",
  });
  await call(department, `/knowledge/${knowledge.$id}/review`, "POST", {
    action: "publish",
  });
  const publicFile = await call(null, `/public/files/${file.id}`);
  assert.ok(publicFile.content);
  const manifest = await call(null, "/public/knowledge/manifest");
  assert.ok(manifest.version > 0);
  const changes = await call(
    null,
    `/public/knowledge/changes?after=0&until=${manifest.version}`,
  );
  assert.ok(changes.rows.some((row) => row.documentId === knowledge.$id));
  const content = await call(
    null,
    `/public/knowledge/documents/${knowledge.$id}`,
  );
  assert.ok(content.chunks.length > 0);
  await call(department, `/knowledge/${knowledge.$id}/review`, "POST", {
    action: "archive",
  });
  await call(
    null,
    `/public/knowledge/documents/${knowledge.$id}`,
    "GET",
    undefined,
    404,
  );
});
await test("Search filtering and pagination against Appwrite", async () => {
  const list = await call(
    department,
    "/data/shops?search=VERIFY&status=verified&page=1",
  );
  assert.ok(list.rows.some((s) => s.$id === aShop.$id));
  const page = await call(department, "/data/shops?page=2");
  assert.equal(page.rows.length, 0);
});
await test("Pagination crosses a real twenty-record page boundary", async () => {
  for (let i = 0; i < 21; i++)
    remember(
      "announcements",
      await call(
        department,
        "/data/announcements",
        "POST",
        {
          title: `__VERIFY__ pagination ${i}`,
          body: "Temporary pagination fixture",
          category: "verification",
          status: "draft",
        },
        201,
      ),
    );
  const first = await call(department, "/data/announcements?page=1");
  const second = await call(department, "/data/announcements?page=2");
  assert.equal(first.rows.length, 20);
  assert.ok(second.rows.length > 0);
  assert.ok(first.rows.every((r) => !second.rows.some((s) => s.$id === r.$id)));
});
await test("Authorized Next.js delete persists without a request body", async () => {
  const category = remember(
    "categories",
    await call(
      shopA,
      "/data/categories",
      "POST",
      { name: "__VERIFY__ deletable" },
      201,
    ),
  );
  const response = await fetch(
    `http://localhost:3000/api/backend/data/categories/${category.$id}`,
    {
      method: "DELETE",
      headers: {
        origin: "http://localhost:3000",
        cookie: `agrilink-session=${sessions.get(shopA.id)}`,
      },
    },
  );
  assert.equal(response.status, 200);
  await call(shopA, `/data/categories/${category.$id}`, "GET", undefined, 404);
});
await test("Dashboard uses persisted order totals", async () => {
  const dashboard = await call(shopA, "/dashboard/shop");
  assert.equal(dashboard.metrics.completedOrders, 1);
  assert.equal(dashboard.metrics.monthlySales, 3600);
  assert.equal(dashboard.popularProducts[0].quantitySold, 3);
  assert.equal(dashboard.popularProducts[0].total, 3600);
});
await test("Suspension blocks existing sessions", async () => {
  await call(superadmin, `/staff/${otherOfficer.id}`, "PATCH", {
    active: false,
  });
  let denied = false;
  try {
    await call(otherOfficer, "/me");
  } catch {
    denied = true;
  }
  assert.ok(denied);
  await call(superadmin, `/staff/${otherOfficer.id}`, "PATCH", {
    active: true,
  });
});
await test("Realtime delivers authorized data changes", async () => {
  const client = new WebClient()
    .setEndpoint(config.endpoint)
    .setProject(config.projectId)
    .setSession(sessions.get(shopA.id));
  const token = await new Account(client).createJWT({ duration: 900 });
  client.setJWT(token.jwt);
  const realtime = new Realtime(client);
  let resolveEvent;
  const received = new Promise((resolve) => {
    resolveEvent = resolve;
  });
  const sub = await realtime.subscribe(
    `databases.agrilink.collections.products.documents.${product.$id}`,
    (event) => resolveEvent(event),
  );
  try {
    await new Promise((resolve) => setTimeout(resolve, 1500));
    await call(shopA, `/data/products/${product.$id}`, "PATCH", {
      description: "__VERIFY__ realtime update",
    });
    const event = await Promise.race([
      received,
      new Promise((_, reject) =>
        setTimeout(
          () => reject(new Error("Realtime notification timeout")),
          15000,
        ),
      ),
    ]);
    assert.equal(event.payload.$id, product.$id);
  } finally {
    await sub.unsubscribe();
    await realtime.disconnect();
  }
});
await test("Logout invalidates the session", async () => {
  const client = new WebClient()
    .setEndpoint(config.endpoint)
    .setProject(config.projectId)
    .setSession(sessions.get(officer.id));
  await new Account(client).deleteSession({ sessionId: "current" });
  await call(officer, "/me", "GET", undefined, 401);
});
await test('Knowledge revision synchronization excludes superseded chunks',async()=>{await call(department,`/knowledge/${knowledge.$id}/review`,'POST',{action:'revise'});await call(department,`/knowledge/${knowledge.$id}/process`,'POST',{});await call(department,`/knowledge/${knowledge.$id}/review`,'POST',{action:'approve'});const before=await call(null,'/public/knowledge/manifest');await call(department,`/knowledge/${knowledge.$id}/review`,'POST',{action:'publish'});const after=await call(null,'/public/knowledge/manifest');assert.equal(Number(after.version),Number(before.version)+1);const changes=await call(null,`/public/knowledge/changes?after=${before.version}&until=${after.version}`);assert.equal(changes.rows.length,1);assert.equal(changes.rows[0].documentVersion,2);const published=await call(null,`/public/knowledge/documents/${knowledge.$id}`);assert.ok(published.chunks.every(c=>c.documentVersion===2&&c.runId===published.document.processingRunId));await call(department,`/knowledge/${knowledge.$id}/review`,'POST',{action:'archive'});});
await test('Role changes revoke historical direct shop read grants',async()=>{const profile=await call(shopB,'/me');const shopId=profile.profile.shopId;await call(superadmin,`/staff/${shopB.id}`,'PATCH',{role:'agriculture_officer'});try{const login=await call(null,'/auth/login','POST',{email:shopB.email,password:shopB.password});sessions.set(shopB.id,login.secret);let denied=false;try{await new WebTablesDB(web(shopB)).getRow({databaseId:'agrilink',tableId:'shops',rowId:shopId});}catch(e){assert.equal(e.code,404);assert.equal(e.type,'row_not_found');denied=true;}assert.ok(denied);}finally{await call(superadmin,`/staff/${shopB.id}`,'PATCH',{role:'shop_owner'});}});
await test('Role changes revoke historical private file API access',async()=>{const login=await call(null,'/auth/login','POST',{email:shopB.email,password:shopB.password});sessions.set(shopB.id,login.secret);const file=remember('file_records',await call(shopB,'/files','POST',{kind:'shop-verification-documents',file:image},201));await call(superadmin,`/staff/${shopB.id}`,'PATCH',{role:'agriculture_officer'});try{const moved=await call(null,'/auth/login','POST',{email:shopB.email,password:shopB.password});sessions.set(shopB.id,moved.secret);await call(shopB,`/files/${file.id}`,'GET',undefined,403);}finally{await call(superadmin,`/staff/${shopB.id}`,'PATCH',{role:'shop_owner'});}});

persist();
console.log(
  JSON.stringify({
    passed: results.filter((r) => r.status === "passed").length,
    failed: results.filter((r) => r.status === "failed").length,
  }),
);
process.exitCode = results.some((r) => r.status === "failed") ? 1 : 0;
