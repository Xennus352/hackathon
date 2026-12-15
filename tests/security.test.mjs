import test from "node:test";
import assert from "node:assert/strict";
import {
  canRead,
  resolveProductShop,
  chunkText,
  validateImage,
  orderTransitions,
} from "../backend/agrilink-api/src/policy.mjs";
const owner = {
  userId: "owner-a",
  role: "shop_owner",
  shopId: "shop-a",
  active: true,
};
const officer = {
  userId: "officer-a",
  role: "agriculture_officer",
  active: true,
  townships: ["Township A"],
};
test("Shop identifier manipulation does not grant cross-shop access", () => {
  for (const table of [
    "orders",
    "order_items",
    "products",
    "categories",
    "inventory_transactions",
  ]) {
    assert.equal(canRead(owner, table, { shopId: "shop-b" }), false);
    assert.equal(canRead(owner, table, { shopId: "shop-a" }), true);
  }
  assert.equal(canRead(owner, "shops", { ownerId: "owner-b" }), false);
  assert.equal(canRead(owner, "knowledge_documents", {}), false);
});
test("Suspended profiles lose access even if their role and shop match", () =>
  assert.equal(
    canRead({ ...owner, active: false }, "orders", { shopId: "shop-a" }),
    false,
  ));
test("Officer access requires a matching township or an explicit assignment", () => {
  assert.equal(
    canRead(officer, "crop_reports", { township: "Township B" }),
    false,
  );
  assert.equal(
    canRead(officer, "crop_reports", { township: "Township A" }),
    true,
  );
  assert.equal(
    canRead(officer, "crop_reports", {
      township: "Township B",
      assignedOfficerId: "officer-a",
    }),
    true,
  );
  assert.equal(canRead(officer, "orders", { township: "Township A" }), false);
  assert.equal(canRead(officer, "audit_logs", {}), false);
});
test("An empty region assignment does not expose all reports", () =>
  assert.equal(
    canRead({ ...officer, townships: [] }, "crop_reports", {
      township: "Township B",
    }),
    false,
  ));
test("Completed and rejected orders cannot reenter the stock reservation lifecycle", () => {
  assert.deepEqual(orderTransitions.completed, []);
  assert.deepEqual(orderTransitions.rejected, []);
  assert.deepEqual(orderTransitions.cancelled, []);
});
test("Unicode chunking preserves Burmese and supplementary characters", () => {
  const text = "စပါးပင်ကို ပုံမှန်စစ်ဆေးပါ။ 🌱 Inspect fields.\n".repeat(100);
  const chunks = chunkText(text);
  assert.ok(chunks.length > 1);
  assert.ok(chunks.every((c) => Array.from(c).length <= 700));
  assert.ok(chunks.every((c) => !/[\uD800-\uDBFF]$/.test(c)));
  assert.ok(chunks.at(-1).endsWith("Inspect fields."));
});
test("File extensions alone cannot disguise executable text as a crop photograph", () => {
  assert.equal(
    validateImage(Buffer.from("<script>alert(1)</script>"), "png"),
    false,
  );
  assert.equal(
    validateImage(Buffer.from("ffd8ffe00000000000000000", "hex"), "png"),
    false,
  );
  assert.equal(
    validateImage(Buffer.from("89504e470d0a1a0a00000000", "hex"), "png"),
    true,
  );
});

test("Administrators choose a shop when creating products", () => {
  for (const role of ["super_admin", "department_admin"]) {
    const admin = { userId: "admin", role, active: true };
    assert.equal(resolveProductShop(admin, undefined, "shop-b"), "shop-b");
    assert.throws(() => resolveProductShop(admin, undefined, undefined), /Choose a shop/);
  }
});
test("Product writes cannot change ownership or cross shop boundaries", () => {
  const product = { shopId: "shop-a" };
  assert.equal(resolveProductShop(owner, undefined, undefined), "shop-a");
  assert.equal(resolveProductShop(owner, product, undefined), "shop-a");
  assert.throws(() => resolveProductShop(owner, undefined, "shop-b"), /own shop/);
  assert.throws(() => resolveProductShop(owner, { shopId: "shop-b" }), /Forbidden/);
  assert.throws(() => resolveProductShop({ userId: "admin", role: "super_admin", active: true }, product, "shop-b"), /cannot be moved/);
  assert.throws(() => resolveProductShop({ ...owner, active: false }, product), /Forbidden/);
  assert.throws(() => resolveProductShop({ ...officer, active: true }, undefined, "shop-a"), /Forbidden/);
});
