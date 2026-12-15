# AgriLink Myanmar

Burmese-first Department of Agriculture and agricultural shop portals, built with Next.js App Router and a real shared Appwrite backend. Flutter is developed separately and uses the controlled public APIs documented here.

The connected backend is configured in Appwrite project `6b1fa5950009d0da20b3` (Singapore), database `agrilink`, trusted Function `agrilink-api`, and protected Storage bucket `agricultural-documents`.

```bash
npm ci
cp .env.example .env.local
npm run dev
```

Open http://localhost:3000. The initial administrator is `captain@gmail.com`; use password recovery to set its password. No credentials are committed. Staff and shop-owner accounts are provisioned by administrators; farmers do not need accounts.

Production: `npm run build` then `npm run start`. Use Node.js 22+, HTTPS and at least 2 GB memory for document extraction/embeddings. The application requires no static server API key: the deployed Appwrite Function uses its managed per-execution key.

## Features

- Department reports, township/officer access, verification, comments, staff assignments and announcements.
- Real knowledge uploads, PDF/DOCX/TXT/CSV/JSON extraction, Burmese-compatible embeddings, review, publication and version-aware Flutter synchronization.
- Shop profiles, approval, product images, categories, inventory history, transactional stock reservations and order lifecycles.
- Server-enforced roles and ownership, private farmer photographs, distributed throttling and audit records.
- Permission-filtered realtime updates, actual-data analytics, bilingual interfaces and persistent light/dark themes.

## Backend limits

The current plan rejected a second database and additional buckets. Real normalized vectors are stored in `knowledge_chunks` for Flutter's local retrieval; **native VectorsDB is not provisioned**. Logical file categories share the protected bucket with file-level permissions. Document ingestion runs in Next because the default Function memory cannot accommodate the multilingual model. No paid upgrade or fake-data fallback is used.

## Documentation

- [Schema and IDs](docs/APPWRITE_SCHEMA.md)
- [Permissions](docs/APPWRITE_PERMISSIONS.md)
- [Storage](docs/APPWRITE_STORAGE.md)
- [Functions](docs/APPWRITE_FUNCTIONS.md)
- [Flutter integration](docs/FLUTTER_INTEGRATION.md)
- [Knowledge pipeline](docs/RAG_KNOWLEDGE_PIPELINE.md)
- [API contract](docs/API_CONTRACT.md)
- [Security](docs/SECURITY.md)
- [Deployment](docs/DEPLOYMENT.md)
- [Testing report](docs/TESTING_REPORT.md)

Run `npm run typecheck`, `npm run lint` and `npm test`. Live acceptance tests require disposable Appwrite fixtures; see the deployment guide. No mock production records are seeded.

Landscape photograph: [Unsplash](https://unsplash.com/). Fonts: locally hosted Manrope and Noto Sans Myanmar.
