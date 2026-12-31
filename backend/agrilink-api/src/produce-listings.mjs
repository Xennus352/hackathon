import { Query } from "node-appwrite";
import { z } from "zod";
import { assert } from "./policy.mjs";

const fields = [
  "$id", "$createdAt", "$updatedAt", "product", "contact",
  "condition", "price_unit", "price_mmk", "quantity_viss",
  "seller_name", "latitude", "longitude",
];

export async function listProduce(db, databaseId, profile, pageNumber) {
  assert(profile?.active && profile.role === "shop_owner");
  const page = z.coerce.number().int().min(1).max(10000).safeParse(pageNumber ?? 1);
  assert(page.success, "Invalid page", 422);
  const { rows, total } = await db.listRows({
    databaseId,
    tableId: "produce_listings",
    queries: [
      Query.select(fields), Query.orderDesc("$createdAt"),
      Query.limit(20), Query.offset((page.data - 1) * 20),
    ],
  });
  return {
    total,
    rows: rows.map(row => Object.fromEntries(fields.map(key => [key, row[key]]))),
  };
}
