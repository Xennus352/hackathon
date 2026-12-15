import { readFileSync } from "node:fs";
import { Client, Functions } from "node-appwrite";
import assert from "node:assert/strict";
const schema = JSON.parse(readFileSync("backend/schema.json"));
const accounts = JSON.parse(readFileSync("/tmp/agrilink-test-accounts.json"));
const sessions = JSON.parse(readFileSync("/tmp/agrilink-test-sessions.json"));
const state = JSON.parse(readFileSync("/tmp/agrilink-test-artifacts.json"));
const department = accounts[1];
const knowledge = state.artifacts.find(
  (a) => a.table === "knowledge_documents",
);
async function call(path, method = "GET", body) {
  if (/^\/knowledge\/[^/]+\/process$/.test(path)) {
    const response = await fetch(`http://localhost:3000/api/backend${path}`, {
      method,
      headers: {
        "content-type": "application/json",
        origin: "http://localhost:3000",
        cookie: `agrilink-session=${sessions[department.id]}`,
      },
      body: JSON.stringify(body || {}),
    });
    const result = await response.json();
    if (!response.ok)
      throw new Error(`${path}: ${response.status} ${result.error}`);
    return result;
  }
  const client = new Client()
    .setEndpoint(schema.endpoint)
    .setProject(schema.projectId)
    .setSession(sessions[department.id]);
  const e = await new Functions(client).createExecution({
    functionId: "agrilink-api",
    xpath: path,
    method,
    body: body ? JSON.stringify(body) : undefined,
  });
  const result = JSON.parse(e.responseBody || "{}");
  if (e.responseStatusCode >= 400)
    throw new Error(
      `${path}: ${e.responseStatusCode} ${result.error}; ${e.errors}`,
    );
  return result;
}
console.log("Processing real Appwrite knowledge file with WASM embeddings…");
try {
  const processed = await call(
    `/knowledge/${knowledge.id}/process`,
    "POST",
    {},
  );
  assert.equal(processed.status, "review");
  console.log("PASS extraction, chunking and embedding generation");
  const chunks = await call(`/data/knowledge_chunks?parent=${knowledge.id}`);
  assert.ok(chunks.rows.length);
  assert.equal(chunks.rows[0].embedding.length, 384);
  console.log("PASS vectors persisted in shared Appwrite database");
  await call(`/knowledge/${knowledge.id}/review`, "POST", {
    action: "approve",
  });
  await call(`/knowledge/${knowledge.id}/review`, "POST", {
    action: "publish",
  });
  console.log("PASS department approval and publishing");
  const manifest = await call("/public/knowledge/manifest");
  const published = await call(`/public/knowledge/documents/${knowledge.id}`);
  assert.ok(published.chunks.length);
  console.log(
    "PASS Flutter manifest and chunk retrieval",
    JSON.stringify({
      version: manifest.version,
      dimensions: manifest.dimensions,
    }),
  );
  await call(`/knowledge/${knowledge.id}/review`, "POST", {
    action: "archive",
  });
  console.log("PASS knowledge archival");
} catch (error) {
  console.error(error.message);
  const doc = await call(`/data/knowledge_documents/${knowledge.id}`);
  console.error(
    JSON.stringify({ status: doc.status, processingLog: doc.processingLog }),
  );
  process.exitCode = 1;
}
