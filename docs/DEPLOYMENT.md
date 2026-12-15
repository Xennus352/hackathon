# Deployment

The Appwrite database, permissions, Storage bucket, Auth policy and trusted Function are already configured in the connected Hackathon project. The Next application can run against them without a privileged key.

```bash
npm ci
cp .env.example .env.local
npm run build
npm run start
```

Open http://localhost:3000. On this computer’s current Wi-Fi, other devices can use **http://192.168.20.211:3000**. Both start commands bind to `0.0.0.0`. The exact LAN hostname is registered in Appwrite for browser access. `.env.local` sets `LAN_HTTP_ORIGIN=http://192.168.20.211:3000` so login cookies work on this trusted HTTP origin. Leave this option unset on public deployments and use HTTPS. If DHCP changes the address, update the environment value and register the new Appwrite web hostname. Devices must share a network that allows client communication; this computer and server must remain running. Appwrite requires HTTPS for password recovery on network addresses. Set/reset passwords from `http://localhost:3000` on the host computer, or configure HTTPS for remote recovery. The initial super administrator uses `captain@gmail.com`; use password recovery to set a password. No password is embedded or supplied in the repository. For local editing, run `npm run dev`.

## Production host

Use Node.js 22+, HTTPS, at least **2 GB RAM**, a writable temporary directory and request execution of up to 300 seconds. The first embedding job downloads approximately 130 MB of checksum-verified model/tokenizer assets; persistent warm storage reduces repeated downloads. Allow outbound access to Appwrite and Hugging Face. A conventional Node container/VM is appropriate; short-lived edge runtimes are not.

Set the four public Appwrite values from `.env.example` when building. The public endpoint/project/database/function IDs are not credentials. No APPWRITE_API_KEY is needed by Next: managed Function credentials handle privileged operations. Never add an API key to NEXT_PUBLIC variables.

Register the final web hostname and actual Android package in Appwrite using MCP or the supported Project API before release. The Android package and public hosting domain were not provided. Keep localhost registered for local recovery links. Configure the final hostname before requesting production recovery emails.

Deploy Function changes separately using Appwrite MCP or `node scripts/deploy-function.mjs` with an authorized maintenance key supplied only to that process. The script updates the existing Function and polls its deployment. Application startup never creates duplicate collections or buckets. Schema changes require a reviewed additive migration; preserve existing data.

## Verification

```bash
npm run typecheck
npm run lint
npm test
```

Live tests use disposable accounts and real Appwrite operations. Provision them through MCP, or run `node scripts/provision-live-tests.mjs` with an authorized maintenance key. With the production Next server running, run `npm run test:live`, then clean up with MCP or `node scripts/cleanup-live-tests.mjs`. Credentials and fixture IDs are written only under `/tmp`; never commit them. Run these tests in an appropriate project with the owner's authorization.

The current plan permits one database, one bucket and a 512 MB Function. Logical file categories and real embedding arrays in the shared database are the documented supported alternatives. Next performs ingestion to avoid the Function's model memory limit. No paid upgrade was made. See TESTING_REPORT.md for actual acceptance results.
