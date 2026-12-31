import { Client, Functions } from "node-appwrite";
import { InputFile } from "node-appwrite/file";
import { readFileSync, mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { execFileSync } from "node:child_process";
const schema = JSON.parse(
  readFileSync(new URL("../backend/schema.json", import.meta.url)),
);
if (!process.env.APPWRITE_API_KEY)
  throw new Error(
    "APPWRITE_API_KEY is required for deployment only (functions.read/functions.write). The application itself uses managed execution credentials.",
  );
const archive = join(
  mkdtempSync(join(tmpdir(), "agrilink-deploy-")),
  "function.tar.gz",
);
execFileSync("tar", [
  "-czf",
  archive,
  "-C",
  resolve("backend/agrilink-api"),
  "package.json",
  "src/main.mjs",
  "src/policy.mjs",
  "src/produce-listings.mjs",
  "src/farmer.mjs",
  "src/schema.json",
]);
const client = new Client()
  .setEndpoint(schema.endpoint)
  .setProject(schema.projectId)
  .setKey(process.env.APPWRITE_API_KEY)
  .addHeader("X-Appwrite-Reason", "Deploy the reviewed AgriLink API source");
const functions = new Functions(client);
const created = await functions.createDeployment({
  functionId: "agrilink-api",
  code: InputFile.fromPath(archive),
  activate: true,
  entrypoint: "src/main.mjs",
  commands: "npm install --omit=dev",
});
console.log(`Deployment ${created.$id} submitted.`);
for (let attempt = 0; attempt < 120; attempt++) {
  const deployment = await functions.getDeployment({
    functionId: "agrilink-api",
    deploymentId: created.$id,
  });
  if (deployment.status === "ready") {
    console.log("Deployment ready and activated.");
    process.exit(0);
  }
  if (["failed", "canceled"].includes(deployment.status))
    throw new Error(`Deployment failed: ${deployment.buildLogs}`);
  await new Promise((resolve) => setTimeout(resolve, 5000));
}
throw new Error(
  "Deployment is still pending. Inspect it in Appwrite before retrying.",
);
