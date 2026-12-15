import "server-only";
import { invoke } from "./appwrite/server";
import { processKnowledge, extract } from "@/backend/agrilink-api/src/knowledge.mjs";
import type { Row } from "./appwrite/types";
/** Next.js performs document embeddings; Appwrite validates and stores every write. */
export async function ingestKnowledge(documentId: string) {
  const started = await invoke<{ document: Row; runId: string }>(`/knowledge/${documentId}/ingestion`, "POST", { action: "start" });
  return processKnowledge({
    document: started.document,
    runId: started.runId,
    readFile: async (fileId: string) => {
      const file = await invoke<{ content: string; name: string }>(`/files/${fileId}`);
      return extract(Buffer.from(file.content, "base64"), file.name);
    },
    saveChunk: (data: Record<string, unknown>) => invoke(`/knowledge/${documentId}/ingestion`, "POST", { action: "chunk", runId: started.runId, data }),
    update: (data: Record<string, unknown>) => invoke<Row>(`/knowledge/${documentId}/ingestion`, "POST", { action: "update", runId: started.runId, data }),
  });
}
