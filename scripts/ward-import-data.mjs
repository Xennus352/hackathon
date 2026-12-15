import { createHash } from "node:crypto";

/** Preserve every source entry while assigning stable IDs for safe re-imports. */
export function wardRowsFromText(text, column = "wards") {
  const occurrences = new Map();
  return text.split(/\r?\n/).map(line => line.trim()).filter(Boolean).map(name => {
    const occurrence = (occurrences.get(name) || 0) + 1;
    occurrences.set(name, occurrence);
    const id = "w" + createHash("sha256").update(`${name}\0${occurrence}`).digest("hex").slice(0, 32);
    return { $id: id, [column]: name };
  });
}
