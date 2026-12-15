# Appwrite Functions

Deployed ID: `agrilink-api`. Runtime: Node.js 22. Entrypoint: `src/main.mjs`. Source: `backend/agrilink-api`. Dependencies: node-appwrite 33 and Zod 4.

Execution is public because farmers have no accounts. Only `/public/*`, `/health` and explicit authentication operations accept guests. Other paths verify a real JWT, active user/profile and permitted role.

The Function uses Appwrite's injected per-execution `x-appwrite-key`. Its accepted scopes are users.read, users.write, sessions.write, documents.read, documents.write, files.read and files.write. The project supports document-scope aliases for its shared structured database; runtime code uses the current TablesDB API, verified by live operations. No browser or repository API key is needed.

It implements authorization, transactional writes/audits, officer assignments, private uploads, farmer reports, stock reservation, order transitions, review/publication and synchronization.

## Ingestion runtime

Native ONNX failed on Alpine's musl libc, and loading the multilingual model exceeded the default 512 MB Function memory. Extraction and portable WASM embeddings run in the **Next.js Node server**, with at least **2 GB RAM** recommended. Crop-photo inference remains local to Flutter.

The Function claims each ingestion run transactionally, validates every chunk/model/vector and persists progress. Only authorized department administrators can write ingestion results. Publication requires separate approval. Stale processing runs can be reclaimed after ten minutes.

## Redeployment

Package `package.json`, `src/main.mjs`, `src/policy.mjs` and `src/schema.json` as a gzip tar archive. Deploy to the existing ID using MCP `functions_create_deployment`, or the supplied `node scripts/deploy-function.mjs` with an authorized maintenance key. The script waits for build readiness. Do not recreate infrastructure on application startup.
