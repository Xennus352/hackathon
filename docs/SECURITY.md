# Security

Next stores the real Appwrite session secret in an HTTP-only SameSite cookie and validates mutation origins. The Function independently verifies the user JWT, Auth status, active profile and server-controlled role. Hidden buttons and frontend preferences are not authorization. Realtime uses short-lived user JWTs. Privileged API keys never enter browser code; the application needs no static server key.

Anonymous farmers use strict, controlled endpoints. They cannot choose collection IDs, permissions, prices, stock or confirmed report statuses. Private report images and verification documents never receive public Storage grants. Order/report tracking uses 256-bit random tokens, stored only as SHA-256 hashes and compared in constant time.

Ownership filters apply to lists and individual records. Stock operations are atomic inside transactions. Orders, items, reservations, notifications and audit records commit together. Invalid/repeated transitions are rejected; cancellation/rejection restores reservations once. Officers access assigned reports or their townships. Assignment checks an active officer and matching township; AI predictions never auto-confirm.

Role-and-user-specific labels make historical direct read grants revocable. Role transitions temporarily block the account and revoke its previous label. Client database/storage mutations are denied. Published chunk retrieval checks the current parent state/run on every page, and publication/archive events commit transactionally.

Forms and backend validate data independently. Uploads enforce size, MIME/extension policy and magic signatures. The bucket enables encryption/antivirus. CSV exports neutralize spreadsheet formulas. Errors appear inline inside forms/dialogs and as notifications; server errors do not reveal stacks or credentials.

Distributed database counters throttle login/recovery/public traffic/tracking/reports/orders. Current global limits include 20 reports/hour and 30 orders/hour. Before high-volume launch, tune quotas and add per-device challenge or attestation to prevent distributed quota exhaustion. Clearing browser storage cannot reset backend counters.

Audit rows are immutable to clients. Source text/processing diagnostics remain department-only. Suspension and password changes use Appwrite Auth. Operational deployment requires HTTPS, the final web/Android platform registrations, at least 2 GB Next memory for ingestion, backups, private-data retention and expired counter cleanup. Native VectorsDB and five physical buckets are unavailable on the current plan; the documented supported alternatives are explicit.

## Trusted LAN access

Production cookies are Secure by default. `LAN_HTTP_ORIGIN` allows a cookie over HTTP only for the explicitly configured local origin. This is for a trusted local network; use HTTPS and remove the override for public hosting. The server binds all interfaces for same-network access.
