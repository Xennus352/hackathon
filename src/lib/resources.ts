export interface Field {
  key: string;
  type?:
    | "text"
    | "textarea"
    | "number"
    | "date"
    | "select"
    | "multi"
    | "checkbox"
    | "file";
  required?: boolean;
  options?: string[];
  table?: string;
  kind?: string;
  multiple?: boolean;
  accept?: string;
}
export interface Resource {
  table: string;
  title: string;
  columns: string[];
  fields: Field[];
  statuses?: string[];
  create?: boolean;
  remove?: boolean;
  adminOnly?: boolean;
  category?: string;
}
const f = (
  key: string,
  required = false,
  type: Field["type"] = "text",
): Field => ({ key, required, type });
const statuses = {
  reports: [
    "submitted",
    "ai_processed",
    "pending_review",
    "assigned",
    "under_investigation",
    "confirmed",
    "rejected",
    "resolved",
  ],
  orders: [
    "submitted",
    "pending",
    "accepted",
    "rejected",
    "processing",
    "ready_for_pickup",
    "out_for_delivery",
    "completed",
    "confirmed",
    "cancelled",
  ],
  knowledge: [
    "draft",
    "processing",
    "review",
    "approved",
    "published",
    "rejected",
    "failed",
    "archived",
  ],
};
export const resources: Record<string, Resource> = {
  "crop-reports": {
    table: "crop_reports",
    title: "crop-reports",
    columns: [
      "cropType",
      "township",
      "aiDiseasePrediction",
      "status",
      "submittedAt",
    ],
    fields: [],
    statuses: statuses.reports,
  },
  officers: {
    table: "staff_profiles",
    title: "officers",
    columns: ["name", "email", "role", "region", "status"],
    fields: [
      f("name", true),
      f("email", true),
      {
        key: "role",
        type: "select",
        required: true,
        options: [
          "agriculture_officer",
          "shop_owner",
          "department_admin",
          "super_admin",
        ],
      },
      f("region"),
      f("townships", false, "multi"),
      f("responsibilities", false, "textarea"),
    ],
    create: true,
    adminOnly: true,
  },
  "knowledge-upload": {
    table: "knowledge_documents",
    title: "knowledge-upload",
    columns: ["title", "language", "category", "version", "status"],
    fields: [
      { key: "fileId", type: "file", kind: "agricultural-documents", required: true, accept: ".xlsx,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" },
      f("title", true),
      f("description", false, "textarea"),
      f("category", true),
      f("cropType"),
      {
        key: "language",
        type: "select",
        required: true,
        options: ["my", "en"],
      },
      f("source", true),
      f("author", true),
      f("publicationDate", false, "date"),
    ],
    statuses: statuses.knowledge,
    create: true,
    adminOnly: true,
  },
  "service-requests": {
    table: "service_requests",
    title: "service-requests",
    columns: ["subject", "township", "status", "$createdAt"],
    fields: [
      f("subject", true),
      f("township", true),
      f("description", true, "textarea"),
      f("contact"),
      {
        key: "status",
        type: "select",
        options: ["submitted", "under_investigation", "resolved"],
      },
    ],
    statuses: ["submitted", "under_investigation", "resolved"],
    create: true,
    adminOnly: true,
  },
  announcements: {
    table: "announcements",
    title: "announcements",
    columns: ["title", "category", "status", "publishAt"],
    fields: [
      f("title", true),
      f("body", true, "textarea"),
      f("category"),
      f("townships", false, "multi"),
      f("publishAt", false, "date"),
      f("expiresAt", false, "date"),
      {
        key: "status",
        type: "select",
        required: true,
        options: ["draft", "published", "archived"],
      },
    ],
    statuses: ["draft", "published", "archived"],
    create: true,
    remove: true,
    adminOnly: true,
  },
  shops: {
    table: "shops",
    title: "shopRegistry",
    columns: ["name", "ownerName", "township", "status"],
    fields: [],
    statuses: ["pending", "verified", "rejected", "suspended"],
  },
  profile: {
    table: "shops",
    title: "profile",
    columns: ["name", "ownerName", "township", "status"],
    fields: [
      f("name", true),
      f("ownerName", true),
      f("phone", true),
      f("address", true, "textarea"),
      f("city"),
      f("township", true),
      f("village"),
      f("latitude", false, "number"),
      f("longitude", false, "number"),
      f("openingHours"),
      f("description", false, "textarea"),
      { key: "logoId", type: "file", kind: "product-images" },
      {
        key: "verificationFileIds",
        type: "file",
        kind: "shop-verification-documents",
        multiple: true,
      },
    ],
    create: true,
  },
  products: {
    table: "products",
    title: "products",
    columns: ["name", "category", "price", "stock", "available"],
    fields: [
      f("name", true),
      f("description", false, "textarea"),
      { key: "categoryId", type: "select", table: "categories" },
      f("category"),
      f("price", true, "number"),
      f("stock", true, "number"),
      f("unit", true),
      { key: "available", type: "checkbox", required: true },
      { key: "imageIds", type: "file", kind: "product-images", multiple: true },
    ],
    create: true,
    remove: true,
  },
  categories: {
    table: "categories",
    title: "categories",
    columns: ["name", "description", "$createdAt"],
    fields: [f("name", true), f("description", false, "textarea")],
    create: true,
    remove: true,
  },
  inventory: {
    table: "products",
    title: "inventory",
    columns: ["name", "category", "stock", "unit", "available"],
    fields: [],
  },
  orders: {
    table: "orders",
    title: "orders",
    columns: [
      "reference",
      "customerName",
      "phone",
      "total",
      "status",
      "$createdAt",
    ],
    fields: [],
    statuses: statuses.orders,
  },
};
resources["disease-knowledge"] = {
  ...resources["knowledge-upload"],
  title: "disease-knowledge",
  category: "disease",
  fields: resources["knowledge-upload"].fields.filter(field => field.key !== "category"),
  remove: true,
};
export const departmentSections = [
  "dashboard",
  "crop-reports",
  "farmers",
  "officers",
  "shops",
  "products",
  "disease-knowledge",
  "knowledge-upload",
  "service-requests",
  "announcements",
  "settings",
];
export const shopSections = [
  "dashboard",
  "profile",
  "products",
  "categories",
  "inventory",
  "orders",
  "farmer-posts",
  "customers",
  "settings",
];
