export const appwriteConfig = {
  endpoint:
    process.env.NEXT_PUBLIC_APPWRITE_ENDPOINT ||
    "https://sgp.cloud.appwrite.io/v1",
  projectId:
    process.env.NEXT_PUBLIC_APPWRITE_PROJECT_ID || "6b1fa5950009d0da20b3",
  databaseId: process.env.NEXT_PUBLIC_APPWRITE_DATABASE_ID || "agrilink",
  functionId: process.env.NEXT_PUBLIC_APPWRITE_FUNCTION_ID || "agrilink-api",
  bucketId: "agricultural-documents",
} as const;
