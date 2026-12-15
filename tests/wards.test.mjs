import test from "node:test";
import assert from "node:assert/strict";
import { wardRowsFromText } from "../scripts/ward-import-data.mjs";

test("Ward import preserves Burmese names and distinct repeated source entries", () => {
  const rows = wardRowsFromText("\uFEFF ပဲခူးရပ်ကွက် \r\n\r\nဝဲကြီးကျေးရွာအုပ်စု\nဝဲကြီးကျေးရွာအုပ်စု\n");
  assert.deepEqual(rows.map(row => row.wards), ["ပဲခူးရပ်ကွက်", "ဝဲကြီးကျေးရွာအုပ်စု", "ဝဲကြီးကျေးရွာအုပ်စု"]);
  assert.equal(new Set(rows.map(row => row.$id)).size, 3);
  assert.ok(rows.every(row => row.$id.length <= 36));
});
test("Re-importing or reordering the same ward list does not create additional IDs", () => {
  const first = wardRowsFromText("ပဲခူး\nတောင်ငူ\nပဲခူး");
  assert.deepEqual(wardRowsFromText("ပဲခူး\nတောင်ငူ\nပဲခူး"), first);
  assert.deepEqual(wardRowsFromText("ပဲခူး\nပဲခူး\nတောင်ငူ").map(row => row.$id).sort(), first.map(row => row.$id).sort());
});
