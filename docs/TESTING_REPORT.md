# Testing Report

Tested against the real connected Appwrite project and a local production Next.js server. Temporary users and data were created solely for acceptance testing; they are removed after verification. No production mocks or seeded dashboard data are used.

## Result

- 64 live acceptance/security checks passed. Three initial failures were investigated and specifically retested: Appwrite masks direct read denial with 404, and its built-in sequence field does not support the required range queries. An explicit transactional publication counter fixes synchronization.
- 11 local tests passed: seven authorization/Unicode/file-signature cases and four actual document extraction cases covering TXT, CSV, JSON, DOCX and PDF.
- Real normalized 384-dimensional Burmese vectors were generated. A Burmese query ranked a related English agricultural passage above an unrelated music passage (0.8645 versus 0.7645). This is a sanity check, not a domain accuracy benchmark.
- Production build and TypeScript checks passed. Lint passed.
- Backend audit: 23 collections, 230 attributes, 81 available indexes, document security and matching permissions. The protected physical bucket has file security, encryption, antivirus and metadata stripping enabled.

## Live checks

| Check | Result |
| --- | --- |
| Live backend health | passed |
| Login super_admin  | passed |
| Login department_admin  | passed |
| Login agriculture_officer  | passed |
| Login shop_owner  | passed |
| Login shop_owner second shop | passed |
| Login agriculture_officer  | passed |
| Login none  | passed |
| Public account registration is disabled | passed |
| Trusted administrator can provision staff despite public signup restriction | passed |
| Shop cannot provision administrative users | passed |
| Anonymous private report query rejected | passed |
| Shop cannot query official knowledge | passed |
| Officer cannot query administrative audit logs | passed |
| Persistent staff session and current profile | passed |
| Create shop profile A | passed |
| Create shop profile B | passed |
| Cross-shop profile read denied | passed |
| Owner cannot self-verify shop | passed |
| Department verifies shop | passed |
| Create product category | passed |
| Create real product | passed |
| Cross-shop product read denied | passed |
| Cross-shop product mutation denied | passed |
| Owner cannot directly change stock | passed |
| Transactional inventory adjustment | passed |
| Department approves product | passed |
| Farmer product discovery | passed |
| Product image upload to Appwrite Storage | passed |
| Image preview and download | passed |
| Other shop cannot read private file | passed |
| Reject a forged image | passed |
| Authorized unreferenced file deletion removes Storage data | passed |
| Optional product fields can be cleared | passed |
| Anonymous crop report with private image | passed |
| Anonymous direct database and private image access denied | passed |
| Direct Appwrite cross-shop read is denied | passed |
| Officer township authorization | passed |
| Report assignment and verified diagnosis persist | passed |
| Officer comments persist | passed |
| Farmer report tracking requires secret token | passed |
| Concurrent order stock reservation prevents overselling | passed |
| Shop isolation for orders | passed |
| Order processing lifecycle | passed |
| Completed order cannot be reopened | passed |
| Location and service request writes persist | passed |
| Structured disease knowledge is publishable only by department administrators | passed |
| Announcement publishing | passed |
| Document upload to real Storage | passed |
| Create unpublished knowledge | passed |
| Actual extraction chunking and multilingual embeddings | passed |
| Approval publication and Flutter synchronization | passed |
| Search filtering and pagination against Appwrite | passed |
| Pagination crosses a real twenty-record page boundary | passed |
| Authorized Next.js delete persists without a request body | passed |
| Dashboard uses persisted order totals | passed |
| Suspension blocks existing sessions | passed |
| Realtime delivers authorized data changes | passed |
| Logout invalidates the session | passed |
| Knowledge revision synchronization excludes superseded chunks | passed |
| Role changes revoke historical direct shop read grants | passed |
| Role changes revoke historical private file API access | passed |
| Popular products aggregate completed order items | passed |
| Officer assignment and activity history load | passed |

## Browser and visual verification

Real browser sign-in worked for both department and shop accounts, including production Secure cookies on localhost. Burmese/English switching and persisted dark mode worked. Announcement creation/publication was submitted through the actual form; a missing-body DELETE parsing error found during QA was fixed and its authorized deletion was retested successfully.

The authenticated portals were visually inspected at 1440, 1024, 768 and 390 pixel widths using headless Chromium captures. Data tables scroll within their panels on small screens. Fonts are locally hosted. The design skill’s landing-page layout checker could not analyze the workspace structure; its screenshot runner and direct browser checks were used instead. No claim is made that the landing-page-specific automated checker passed.

The supplied official logo and title “တောင်သူ့မိတ်ဆွေ” were verified through the LAN address, including actual browser sign-in, persisted authenticated requests, loaded product rows and completed-order popularity totals. Cross-origin login requests were rejected. Next internal URLs used the bind address; origin checks now validate the browser Host while retaining CSRF protection. Appwrite rejects HTTP recovery redirects for network addresses; localhost recovery was accepted.

## Environment boundaries

Native VectorsDB creation and additional buckets were rejected by current plan quotas. Real vectors use the shared database and Flutter local retrieval; logical Storage categories share one protected bucket. Native ONNX was incompatible with the Function runtime, and model loading exceeded its 512 MB memory. Real ingestion now runs in Next with portable WASM and Appwrite-validated writes.

The production build stalled under the restricted execution sandbox; the same build completed successfully with the required execution permissions. The local server received a termination signal during visual review and was restarted; the shop portal then loaded correctly.

The Flutter application was not built, as requested. Public synchronization/submission contracts were tested with real requests, but device-specific Android model execution, GPS and UI cannot be certified without the separately maintained app. Public website hosting/domain registration is not performed by this repository build; deployment requirements are documented.
