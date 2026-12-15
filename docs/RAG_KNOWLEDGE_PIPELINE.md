# RAG Knowledge Pipeline

Department staff upload PDF, DOCX, TXT, CSV or JSON files into private Appwrite Storage, or enter text manually. Administrators start processing. The Next.js Node server extracts real text with PDFParse/Mammoth/CSV Parse/native UTF-8 and JSON parsers, normalizes Unicode, cleans text, chunks with overlap and Burmese punctuation boundaries, and computes real vectors with portable ONNX Runtime Web WASM.

The Appwrite Function transactionally claims the run and validates every resulting write. Chunks record document/version/run IDs, position, text, embedding/model/dimensions, language, crop, category, source and review state. Failures persist diagnostic logs. Scanned PDFs without text explicitly require OCR; no OCR result is fabricated.

Limits: 100,000 extracted characters, 180 chunks, 512 model tokens. Character chunks are up to 700 Unicode characters with 100-character overlap. Oversize token inputs fail explicitly. The ingestion request has a 300-second host budget. Keep its tab open; progress persists through independent Appwrite writes. Interrupted jobs can be reclaimed after ten minutes. Deploy Next with at least 2 GB RAM and a writable temporary directory.

## Identical embedding contract

| Property | Value |
| --- | --- |
| Semantic model | intfloat/multilingual-e5-small |
| Export | Xenova/multilingual-e5-small, onnx/model_quantized.onnx |
| Precision/dimensions | int8 / 384 |
| Pooling | Mean of unmasked tokens, then L2 normalization |
| Prefixes | passage: / query: (each followed by a space) |
| Maximum tokens | 512 |

Pinned SHA-256 checksums, checked for cached and downloaded assets:

```text
model_quantized.onnx  f80102d3f2a1229f387d3c81909990d8945513e347b0eab049f7de3c6f98c193
tokenizer.json        0b44a9d7b51c3c62626640cda0e2c2f70fdacdc25bbbd68038369d14ebdf4c39
tokenizer_config.json a1d6bc8734a6f635dc158508bef000f8e2e5a759c7d92f984b2c86e5ff53425b
```

The [model card](https://huggingface.co/intfloat/multilingual-e5-small) documents multilingual support and low-resource limitations; the [ONNX export](https://huggingface.co/Xenova/multilingual-e5-small) supplies compatible weights. Burmese Unicode extraction and normalized vector generation were tested. Agricultural retrieval quality still requires corpus-specific evaluation. Ingestion is document processing, not farmer-facing crop inference.

## Publication

`draft → processing → review → approved → published → archived`. Rejections/failures are explicit; administrators can create draft revisions. Generic metadata edits cannot change publication state. Publish/archive transactions write versioned events. Public retrieval checks the current parent publication and active run, excluding rejected, stale and unpublished chunks. Flutter applies changes atomically.

## VectorsDB limitation

VectorsDB tools exist, but database creation returned the current plan's one-database quota error. **No native VectorsDB resource exists.** Real embedding arrays are stored in `knowledge_chunks` in the shared structured database, then distributed for Flutter's local cosine search. No native vector similarity query is claimed. A future capacity increase can migrate the same vectors without changing the semantic model.
