import test from "node:test";
import assert from "node:assert/strict";
import { extract } from "../backend/agrilink-api/src/knowledge.mjs";
import { readFileSync } from "node:fs";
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
test("XLSX extraction reads shared strings, inline strings and Burmese rows", async () => {
  const zip = new JSZip();
  zip.file(
    "[Content_Types].xml",
    '<?xml version="1.0"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/><Override PartName="/xl/sharedStrings.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sharedStrings+xml"/></Types>',
  );
  zip.file(
    "_rels/.rels",
    '<?xml version="1.0"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>',
  );
  zip.file(
    "xl/workbook.xml",
    '<?xml version="1.0"?><workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets><sheet name="Knowledge" sheetId="1" r:id="rId1"/></sheets></workbook>',
  );
  zip.file(
    "xl/sharedStrings.xml",
    `<?xml version="1.0"?><sst xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><si><t>${passage}</t></si></sst>`,
  );
  zip.file(
    "xl/worksheets/sheet1.xml",
    `<?xml version="1.0"?><worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><sheetData><row r="1"><c r="A1" t="s"><v>0</v></c><c r="B1" t="inlineStr"><is><t>Inspect &amp; treat</t></is></c></row><row r="2"><c r="A2" t="inlineStr"><is><t>စပါး</t></is></c><c r="B2"><v>42</v></c></row></sheetData></worksheet>`,
  );
  const result = await extract(
    await zip.generateAsync({ type: "nodebuffer" }),
    "knowledge.xlsx",
  );
  assert.match(result, /စပါးပင်/);
  assert.match(result, /Inspect & treat/);
  assert.match(result, /စပါး \| 42/);
});

test("Sample Excel template is extractable and keeps Burmese knowledge rows", async () => {
  const sample = readFileSync(
    new URL("../public/samples/knowledge-upload-sample.xlsx", import.meta.url),
  );
  const result = await extract(sample, "knowledge-upload-sample.xlsx");
  assert.match(result, /crop \| problem_type \| topic/);
  assert.match(result, /စပါးဂုတ်ကျိုးရောဂါ/);
  assert.match(result, /ပျပိုး/);
});

test("PDF files are not accepted as knowledge sources", async () => {
  await assert.rejects(
    () => extract(Buffer.from("%PDF-1.4\n"), "knowledge.pdf"),
    /Supported knowledge formats/,
  );
});
