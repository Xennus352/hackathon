# AgriLink Myanmar — Farmer AI Knowledge Dataset

**Dataset version:** 1.0.0  
**Language:** Burmese (Myanmar) primary; English/scientific names preserved for retrieval  
**Local-only status:** review-ready dataset — **not uploaded to Appwrite, not approved, not published**

This standalone dataset turns the supplied Myanmar crop pest/disease PDFs, ZIPs and pulse images into clean, topic-based RAG documents and chunks with real `intfloat/multilingual-e5-small` embeddings.

## At a glance

| Item | Value |
|---|---:|
| Unique source documents | 11 |
| Topic records (pest / disease / guideline) | 154 |
| Text documents | 11 |
| Pulse reference image records | 9 |
| Pulse image files copied into dataset | 9 |
| Total RAG chunks (including image-reference chunks) | 254 |
| Embedding model | `intfloat/multilingual-e5-small` |
| ONNX export (int8/WASM) | `Xenova/multilingual-e5-small` |
| Embedding dimensions | 384 |
| Max tokens per chunk (incl. `passage: `) | 294 / 512 |
| Max chunks in one document | 48 / 180 |
| Max document characters | 24074 / 100,000 |
| Embedding normalization | L2 normalized (max norm error 2.22e-16) |

## Files

- `documents.jsonl` — 11 document records with clean full text, metadata, content hashes and markdown paths.
- `chunks.jsonl` — 254 topic-aware RAG chunks, each with a 384-dimensional embedding and topic metadata.
- `image_references.jsonl` — 9 pulse image reference records (`filename`, `caption`, `visualDescription`, paths, SHA-256).
- `sources/*.md` — human-readable markdown per source document.
- `assets/pulses/` — the 9 original pulse images, referenced by relative paths.
- `manifest.json` — complete provenance, source hashes, deduplication notes, schema, counts and validation results.
- `README.md` — this guide.

## Sources and deduplication

Supplied inputs (13 items under the Telegram download folder) resolve to **11 unique documents**:

| Document id | Crop / topic | Category | Pages | Topics | Chunks |
|---|---|---|---|---:|---:|
| `farmlink-sesame` | နှမ်းတွင် ကျရောက်သော ဖျက်ပိုးနှင့် ရောဂါများ | pest_and_disease | 13 | 15 | 15 |
| `farmlink-onion` | ကြက်သွန်နီ/ကြက်သွန်ဖြူတွင် ကျရောက်သောပိုးနှင့် ရောဂါများ | pest_and_disease | 9 | 12 | 12 |
| `farmlink-tomato` | ခရမ်းချဉ်၊အာလူးတွင်ကျရောက်သောပိုးနှင့် ရောဂါများ | pest_and_disease | 17 | 22 | 22 |
| `farmlink-chili` | ငရုတ်တွင် ကျရောက်သော ဖျက်ပိုးများနှင့် ရောဂါများ | pest_and_disease | 11 | 15 | 15 |
| `farmlink-watermelon` | ဖရဲ/သခွားတွင် ကျရောက်သော ဖျက်ပိုးနှင့် ရောဂါများ | pest_and_disease | 13 | 16 | 16 |
| `farmlink-vegetables` | ဟင်းသီးဟင်းရွက်တွင် ကျရောက်သော ဖျက်ပိုးများနှင့် ရောဂါများ | pest_and_disease | 22 | 29 | 29 |
| `doa-extension-rice-diseases` | စပါးသီးနှံတွင် ကျရောက်တတ်သော ရောဂါများ (DOA e-Extension) | disease | 10 | 14 | 48 |
| `doa-extension-sugarcane-diseases` | ကြံတွင် ကျရောက်တတ်သော ရောဂါများ (DOA e-Extension) | disease | 3 | 4 | 8 |
| `doa-rice-pests` | စပါးသီးနှံတွင် ကျရောက်သော ဖျက်ပိုးများ (Rice Pests) | pest | 27 | 9 | 27 |
| `doa-rice-diseases` | စပါးသီးနှံတွင် ကျရောက်သော ရောဂါများ (Rice Diseases) | disease | 32 | 12 | 45 |
| `pulses-disease-guide` | ပဲမျိုးစုံ ရောဂါကာကွယ်ရေးနှင့် ဆေးအသုံးပြုမှု လမ်းညွှန် | disease | 2 | 6 | 17 |

Two supplied duplicates were deliberately collapsed:

- **Sesame PDF**: the `for sesame.zip` member and the standalone sesame PDF have the exact same SHA-256 (`4532ec9b1248f34a…`). One document is kept; both paths are listed in `manifest.json`.
- **Sugarcane PDF**: the standalone `ကြံတွင်...pdf` and the `for sugarcane.zip` member differ only in print timestamp/bytes; their extracted text is identical. One document is kept; both paths are listed in `manifest.json`.

## Document / chunk schema

Document records include: `id`, `slug`, `title`, `description`, `category`, `cropType`, `cropTypeEn`, `language`, `source`, `sourceUrl`, `author`, `version`, `status`, `text`, `contentHash`, `markdownPath`, `sourceFiles`, `pages`, `topicCount`, `chunkCount`, `embeddingModel`, `embeddingDimensions`, `datasetVersion`, `notes`.

Chunk records include: `id`, `documentId`, `documentVersion`, `position`, `text`, `embedding`, `embeddingModel`, `embeddingDimensions`, `language`, `cropType`, `category`, `source`, `status`, `sectionTitle`, `sectionType`, `topicTitle`, `topicType`, `scientificName`, `metaLine`, `topicChunkIndex`, `tokenCount`. Pulse image chunks additionally carry `imageReferenceId`, `imageFile`, `imagePath`, `imageSha256`, `imageCaption`, `imageVisualDescription`. Image reference records include `id`, `filename`, `caption`, `visualDescription`, `cropType`, `language`, `source`, `status`, `documentId`, `relatedSectionTitle`, `relatedTopic`, `imagePath`, `sourcePath`, `sha256`, `bytes`, `mimeType`.

All local records (documents, chunks and image references) use `status: "review"` to indicate review-ready, not uploaded/approved/published.

## Embedding contract

These chunks are compatible with the repository RAG pipeline (`backend/agrilink-api/src/knowledge.mjs`):

1. Model: `intfloat/multilingual-e5-small` (ONNX export `Xenova/multilingual-e5-small`, quantized int8).
2. Dimensions: **384**.
3. Pooling: **mean** over token states; then **L2 normalization**.
4. Prefix: `passage: ` for documents/chunks, `query: ` for queries.
5. Token limit: **512** tokens (including the prefix).
6. Chunk `text` values are stored **without** the prefix, matching the repository pipeline. Querying in the app should use the repo helper, e.g. `embed([question], 'query: ')`, then cosine similarity against `chunk.embedding`.

The embeddings in `chunks.jsonl` were generated by actually importing and running the repository `embed()` function against the checksum-verified ONNX model assets — they are not placeholders.

### Chunking

Chunking is **topic-aware**. Each pest, disease, guideline or image-reference topic is composed with a short context header (`သီးနှံ- …`, `အမျိုးအစား- …`, title) so each passage is self-explanatory, then split with the repository `chunkText()` function. The short context header is repeated on every split chunk (reserved within the 700-character budget), and overlap is 100 characters by default. Every final chunk was tokenized and verified to be ≤ 512 tokens. Every document satisfies the repository limits of ≤ 100,000 characters and ≤ 180 chunks.

## Cleaning and fidelity notes

- **Farm Link Myanmar PDFs**: Unicode NFC normalization, spurious Burmese spacing repair, repeated-mark repair and WinResearcher glyph-order artifact repair.
- **DOA e-Extension pages**: section-aware extraction; one pest/disease topic per record; control fields retained; obvious spacing/typographical artifacts normalized.
- **Rice.pdf / Rice1.pdf**: legacy ASCII-mapped `WinResearcher` Type1C spans converted with `knayi-myscript` `fontConvert(text, 'unicode', 'win')`; Arial/Times/Symbol spans preserved. Four-column tables were reconstructed by x-boundaries; column labels are explicit metadata headings; content subheads retained. The Rice1 page 4 salt seed-treatment instruction is kept as a separate paragraph.
- **Pulses scanned guide**: OCR-assisted transcription (Tesseract Myanmar) of the supplied 2-page scan, with glyph-box detection and visual verification against the original scan. Missing glyph boxes in the original scan are preserved as **□** (147 occurrences in the pulses document); no missing words were invented for those boxes.
- **Pulse images**: all 9 original files are copied to `assets/pulses/` and described with `filename`, `caption` and `visualDescription` in `image_references.jsonl`; each also has a searchable RAG chunk attached to the pulses document.

## Suggested use

```js
// Query example using the repository helper:
import { embed } from './backend/agrilink-api/src/knowledge.mjs';
const [queryVector] = await embed([userQuestion], 'query: ');
// cosine similarity = dot product because both sides are L2-normalized
```

Filter chunks by `cropType`, `topicType`, `category` or `documentId` when helpful for farmer-facing retrieval. For answers, cite the source document title and note that local records are `review` status until a human officer approves them.

## Validation summary

- 11 documents, 254 chunks, 9 image reference records.
- Every chunk is 384-dimensional, L2-normalized and ≤ 512 tokens (max 294).
- Every document is ≤ 100,000 characters (max 24074) and ≤ 180 chunks (max 48).
- Every `contentHash` matches the document `text` and markdown file on disk.
- No Appwrite credentials were available or used; **no upload, approval or production record creation occurred**.

See `manifest.json` for hashes, source provenance and machine-readable validation details.
