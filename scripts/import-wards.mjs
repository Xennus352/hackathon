import { Client, TablesDB, Query } from "node-appwrite";
import { readFileSync } from "node:fs";
import { wardRowsFromText } from "./ward-import-data.mjs";

const schema = JSON.parse(readFileSync(new URL("../backend/schema.json", import.meta.url), "utf8"));
if (!process.env.APPWRITE_API_KEY) throw new Error("APPWRITE_API_KEY is required for this import.");
const client = new Client()
  .setEndpoint(process.env.NEXT_PUBLIC_APPWRITE_ENDPOINT || schema.endpoint)
  .setProject(process.env.NEXT_PUBLIC_APPWRITE_PROJECT_ID || schema.projectId)
  .setKey(process.env.APPWRITE_API_KEY);
const db = new TablesDB(client);
const databaseId = process.env.NEXT_PUBLIC_APPWRITE_DATABASE_ID || schema.databaseId;
const source = process.argv[2] || "/home/kazue/ward.txt";

async function main() {
  let tableId = process.env.APPWRITE_WARDS_TABLE_ID;
  if (!tableId) {
    const matches = [];
    let cursor;
    do {
      const page = await db.listTables({ databaseId, queries: [Query.limit(100), ...(cursor ? [Query.cursorAfter(cursor)] : [])] });
      matches.push(...page.tables.filter(table => table.$id === "wards" || table.name === "wards"));
      cursor = page.tables.length === 100 ? page.tables.at(-1).$id : undefined;
    } while (cursor);
    if (matches.length !== 1) throw new Error("Set APPWRITE_WARDS_TABLE_ID to the existing wards table ID.");
    tableId = matches[0].$id;
  }
  const columns = await db.listColumns({ databaseId, tableId, queries: [Query.limit(100)] });
  const column = columns.columns.find(item => item.key === "wards") || columns.columns.find(item => item.key === "ward");
  if (!column || column.status !== "available") throw new Error("The ward name column must exist and be available before importing.");
  const rows = wardRowsFromText(readFileSync(source, "utf8"), column.key);
  if (!rows.length) throw new Error("The source file contains no ward entries.");
  const existing = new Set();
  let cursor;
  do {
    const page = await db.listRows({ databaseId, tableId, queries: [Query.select(["$id"]), Query.limit(100), ...(cursor ? [Query.cursorAfter(cursor)] : [])] });
    for (const row of page.rows) existing.add(row.$id);
    cursor = page.rows.length === 100 ? page.rows.at(-1).$id : undefined;
  } while (cursor);
  const pending = rows.filter(row => !existing.has(row.$id));
  for (let offset = 0; offset < pending.length; offset += 100) {
    await db.createRows({ databaseId, tableId, rows: pending.slice(offset, offset + 100) });
  }
  console.log(JSON.stringify({ sourceEntries: rows.length, imported: pending.length, alreadyPresent: rows.length - pending.length }));
}
main().catch(error => { console.error(error.message); process.exitCode = 1; });
