# Flutter Integration

The Flutter app is separate. Use the shared backend:

```text
Endpoint: https://sgp.cloud.appwrite.io/v1
Project: 6b1fa5950009d0da20b3
Database: agrilink
Function: agrilink-api
Physical bucket: agricultural-documents
```

The actual Android package ID must be registered before shipping; none was supplied. Farmers must not create anonymous or registered accounts. Call public paths using the current Functions SDK's `createExecution`, passing path, method and JSON body. Inspect both execution response status and body.

## Version-aware cache

1. Fetch `/public/knowledge/manifest`; save its publication watermark and model contract.
2. Fetch `/public/knowledge/changes?after=<localVersion>&until=<watermark>`, following `next` until `hasMore` is false. Publication versions are decimal strings; use 64-bit/arbitrary precision integers.
3. For publish events, fetch `/public/knowledge/documents/:id` and all chunk pages. Require event version/run to match the response. Archive events remove cached chunks.
4. A 404 means currently unpublished/archived: remove it locally. If superseded by a newer version, fetch a fresh manifest and retry. Commit the local batch and watermark atomically.
5. Keep the old usable cache offline. When `diseaseVersion` changes, replace the structured disease cache from every `/public/diseases` page.

Use `intfloat/multilingual-e5-small`, the `Xenova/multilingual-e5-small` ONNX int8 export, 384 dimensions, attention-mask mean pooling and L2 normalization. Prefix queries with `query: ` and passages with `passage: `, including Burmese. Limit inputs to 512 tokens. Verify the model/tokenizer checksums in RAG_KNOWLEDGE_PIPELINE.md. A model change requires complete re-embedding/cache replacement. Run cosine retrieval locally.

## Submissions

Submit crop bytes/metadata to `/public/reports`; predictions stay unverified. Submit product IDs/quantities to `/public/orders`; the server calculates prices and atomically reserves stock. Persist the returned reference and random tracking token securely. Tracking requires both values. Retry an order using its original idempotency key, never a fresh key after a lost response.

No public endpoint lists farmer reports, private photographs, customer contacts or private orders. Source/product file delivery uses the controlled public file endpoint. Local crop inference must not be replaced with a new server inference service.
