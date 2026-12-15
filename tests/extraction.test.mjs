import test from "node:test";
import assert from "node:assert/strict";
import { extract } from "../backend/agrilink-api/src/knowledge.mjs";
import JSZip from "jszip";
const passage = "စပါးပင်ကို ပုံမှန်စစ်ဆေးပါ။ Inspect rice fields regularly.";
test("TXT extraction preserves Burmese Unicode", async () =>
  assert.equal(await extract(Buffer.from(passage), "knowledge.txt"), passage));
test("CSV and JSON extraction return actual document contents", async () => {
  assert.match(
    await extract(
      Buffer.from(`crop,guidance\nrice,"${passage}"`),
      "knowledge.csv",
    ),
    /စပါးပင်/,
  );
  assert.match(
    await extract(
      Buffer.from(JSON.stringify({ guidance: passage })),
      "knowledge.json",
    ),
    /Inspect rice fields/,
  );
});
test("DOCX extraction reads OpenXML paragraphs with Burmese text", async () => {
  const zip = new JSZip();
  zip.file(
    "[Content_Types].xml",
    '<?xml version="1.0"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/></Types>',
  );
  zip.file(
    "_rels/.rels",
    '<?xml version="1.0"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/></Relationships>',
  );
  zip.file(
    "word/document.xml",
    `<?xml version="1.0" encoding="UTF-8"?><w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:body><w:p><w:r><w:t>${passage}</w:t></w:r></w:p></w:body></w:document>`,
  );
  const result = await extract(
    await zip.generateAsync({ type: "nodebuffer" }),
    "knowledge.docx",
  );
  assert.match(result, /စပါးပင်/);
});
test("PDF extraction reads text from a real PDF object stream", async () => {
  const text =
    "Temporary agricultural extraction verification. Inspect rice fields regularly.";
  const stream = `BT /F1 12 Tf 72 720 Td (${text}) Tj ET`;
  const objects = [
    "<< /Type /Catalog /Pages 2 0 R >>",
    "<< /Type /Pages /Kids [3 0 R] /Count 1 >>",
    "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 4 0 R >> >> /Contents 5 0 R >>",
    "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>",
    `<< /Length ${stream.length} >>\nstream\n${stream}\nendstream`,
  ];
  let pdf = "%PDF-1.4\n";
  const offsets = [0];
  for (let n = 0; n < objects.length; n++) {
    offsets.push(Buffer.byteLength(pdf));
    pdf += `${n + 1} 0 obj\n${objects[n]}\nendobj\n`;
  }
  const start = Buffer.byteLength(pdf);
  pdf += `xref\n0 6\n0000000000 65535 f \n${offsets
    .slice(1)
    .map((o) => String(o).padStart(10, "0") + " 00000 n ")
    .join(
      "\n",
    )}\ntrailer\n<< /Size 6 /Root 1 0 R >>\nstartxref\n${start}\n%%EOF`;
  assert.match(
    await extract(Buffer.from(pdf), "knowledge.pdf"),
    /Inspect rice fields/,
  );
});
