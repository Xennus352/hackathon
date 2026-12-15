import assert from "node:assert/strict";
import { embed } from "../backend/agrilink-api/src/knowledge.mjs";
const vectors = await embed([
  "စပါးပင်ကို ပုံမှန်စစ်ဆေးပါ။ Inspect rice fields regularly.",
  "ရေစုပ်စက်နှင့် လယ်ယာသုံးကိရိယာများ။ Irrigation pumps and farming machinery.",
]);
for (const vector of vectors) {
  assert.equal(vector.length, 384);
  assert.ok(vector.every(Number.isFinite));
  assert.ok(Math.abs(Math.hypot(...vector) - 1) < 0.0001);
}
console.log(
  JSON.stringify({
    model: "intfloat/multilingual-e5-small",
    dimensions: 384,
    burmeseUnicode: true,
    normalized: true,
    runtime: "ONNX Runtime Web WASM",
    distinctPassageSimilarity: vectors[0].reduce(
      (sum, v, i) => sum + v * vectors[1][i],
      0,
    ),
  }),
);

const passages = await embed([
  "Inspect rice plants in the field for visible changes in the leaves.",
  "The symphony orchestra plays classical music at a concert hall.",
]);
const [query] = await embed(["စပါးပင်ကို ပုံမှန်စစ်ဆေးပါ။"], "query: ");
const scores = passages.map((p) =>
  p.reduce((sum, v, i) => sum + v * query[i], 0),
);
assert.ok(
  scores[0] > scores[1],
  "Burmese query must rank the related English agricultural passage first",
);
console.log(
  JSON.stringify({
    burmeseEnglishRetrievalSanity: true,
    relatedScore: scores[0],
    unrelatedScore: scores[1],
  }),
);
