import test from "node:test";
import assert from "node:assert/strict";
import { Account, TablesDB } from "node-appwrite";
import handler from "../backend/agrilink-api/src/main.mjs";

const listing = {
  $id: "post", $createdAt: "2026-12-01", $updatedAt: "2026-12-01",
  product: "ပဲ", contact: "09123456789", condition: "Dry",
  price_unit: "တင်း", price_mmk: 75000, quantity_viss: 12.5,
  seller_name: "Test Seller", latitude: 16.84, longitude: 96.17,
};

async function request(t, {role = "shop_owner", active = true, method = "GET", page = "2"} = {}) {
  t.mock.method(Account.prototype, "get", async () => ({
    $id: "staff", status: true, labels: [role.replaceAll("_", "")],
  }));
  t.mock.method(TablesDB.prototype, "getRow", async () => ({ role, active }));
  const list = t.mock.method(TablesDB.prototype, "listRows", async () => ({
    total: 21, rows: [{ ...listing, private_field: "hidden" }],
  }));
  const response = await handler({
    req: { path: "/produce-listings", query: { page }, method,
      headers: role ? { "x-appwrite-user-jwt": "mock" } : {} },
    res: { json: (data, status = 200) => ({ data, status }) },
    error: assert.fail,
  });
  return { ...response, calls: list.mock.calls };
}

test("Shop owners see only listing fields, newest first, across all shops", async t => {
  const { status, data, calls } = await request(t);
  assert.equal(status, 200);
  assert.deepEqual(data, { total: 21, rows: [listing] });
  const [{ databaseId, tableId, queries }] = calls[0].arguments;
  assert.equal(databaseId, "agrilink");
  assert.equal(tableId, "produce_listings");
  assert.deepEqual(queries.map(raw => JSON.parse(raw)), [
    { method: "select", values: Object.keys(listing) },
    { method: "orderDesc", attribute: "$createdAt" },
    { method: "limit", values: [20] },
    { method: "offset", values: [20] },
  ]);
});

for (const [input, expected] of [
  [{role: ""}, 401], [{role: "department_admin"}, 403], [{active: false}, 403],
  [{method: "POST"}, 405], [{method: "PATCH"}, 405], [{method: "DELETE"}, 405],
  [{page: "0"}, 422],
]) {
  test(`Reject listing request ${JSON.stringify(input)} before reading posts`, async t => {
    const { status, calls } = await request(t, input);
    assert.equal(status, expected);
    assert.equal(calls.length, 0);
  });
}
