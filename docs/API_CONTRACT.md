# API Contract

Next proxies Function paths at `/api/backend/*`. Its `/api/auth/*` endpoints manage HTTP-only sessions. Staff mutations require a same-origin Origin header. Flutter calls the Function's public paths directly without an API key or farmer session. Inspect `responseStatusCode` in Appwrite execution responses.

Errors are `{error:string}`: 422 validation, 403 forbidden, 404 unavailable, 409 conflict, 429 throttled. Platform Auth errors can precede execution creation. All schemas/fields are documented in APPWRITE_SCHEMA.md.

| Method/path | Purpose |
| --- | --- |
| GET /health | Real project/database/model configuration. |
| GET /me | Authorized active user/profile. |
| GET /produce-listings?page=1 | Active shop owners only. Returns rows and total from produce_listings, newest first, 20 per page. Includes seller_name, latitude and longitude for each post. Older deployments returning Unknown endpoint use a session-scoped table read after /me verification. Quantity is always in ပိဿာ regardless of the price unit. |
| GET /data/:table[/:id] | Scoped rows or checked detail. Lists accept page (20/page), search, status; selected child tables accept parent. Returns rows,total. |
| POST/PATCH/DELETE /data/:table[/:id] | Strict allowed fields; protected workflows use dedicated endpoints. |
| POST /staff | Authorized provisioning: email, name, role, region, townships, responsibilities. Password set by recovery. |
| PATCH /staff/:id | Authorized activation/role/assignment changes; no self-escalation. |
| PATCH /profile | Own name and phone. |
| POST /files | kind,file:{name,content}; base64 content. Returns id,name,mime,size. |
| GET/DELETE /files/:id | Authorized download/preview or unreferenced deletion. |
| PATCH /reports/:id | status, assignedOfficerId, officerComments; assignment validates responsibility. |
| GET/POST /reports/:id/comments | Authorized history or {comment}. |
| POST /inventory | productId, signed nonzero integer quantity, reason; optional batchNumber/expiryDate. |
| PATCH /orders/:id | Valid next status; rejection requires rejectionReason. |
| PATCH /shop-orders/:id | Confirm or reject a pending Flutter order: `{status:"confirmed"}` or `{status:"rejected"}`. Checks shop ownership and updates the shared `shop_orders` row transactionally. Returns 409 if already decided. |
| GET /data/disease_detections | Admin-only detection reports from the shared Flutter table; searchable, paginated and read-only. |
| POST /knowledge/:id/process | Next proxy only: real extraction/embedding job. |
| POST /knowledge/:id/ingestion | Protected Function: claim run, validate chunk, update matching run progress. |
| POST /knowledge/:id/review | action: approve, reject, publish, archive, revise; optional reason. |

## Public paths

| Method/path | Contract |
| --- | --- |
| GET /public/locations | Up to 100 rows; optional cursor. |
| GET /public/announcements | Published, date-valid announcements. |
| GET /public/shops | Verified public profiles, 25/page; optional township/cursor. |
| GET /public/products?shopId=… | Approved available products in verified shop, 25/page; optional cursor. |
| GET /public/files/:id | Base64 bytes only for currently public-eligible referenced files. |
| POST /public/reports | township,city,cropType,images:[{name,content}] (1–3). Optional village/GPS/AI prediction/confidence/model version. Returns reportId,trackingToken. Server chooses unconfirmed status. |
| POST /public/orders | shopId,customerName,phone,township,deliveryMethod (pickup/delivery),idempotencyKey (16–64 chars),items:[{productId,quantity}]; optional address/notes. Returns orderId,reference,trackingToken. |
| POST /public/track | type (orders/crop_reports),reference,trackingToken. Returns limited authorized status fields. |
| GET /public/knowledge/manifest | Publication version, disease cache version and embedding contract. |
| GET /public/knowledge/changes?after=…&until=… | Ordered events; rows,next,hasMore, 50/page. |
| GET /public/knowledge/documents/:id | Published metadata/active chunks, 50/page; use next as cursor. |
| GET /public/diseases | Published disease guidance, 50/page; optional cursor. |

Never send client-calculated prices, arbitrary permissions/collections or confirmed diagnoses in anonymous submissions. Persist order idempotency keys across network retries. Duplicate keys conflict rather than reserving stock twice. Save the random tracking secret on the device; the backend stores only its hash.
