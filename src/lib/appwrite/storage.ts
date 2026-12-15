"use client";
import { api } from "./databases";
export async function uploadFile(file: File, kind: string) {
  const max =
    kind === "agricultural-documents" || kind === "department-resources"
      ? 10 * 1024 * 1024
      : 5 * 1024 * 1024;
  if (file.size > max)
    throw new Error(`Maximum file size: ${max / 1024 / 1024} MB`);
  const content = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result).split(",")[1]);
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
  return api<{ id: string; name: string }>("/files", {
    method: "POST",
    body: JSON.stringify({ kind, file: { name: file.name, content } }),
  });
}
export async function fileObjectUrl(id: string) {
  const data = await api<{ content: string; mime: string; name: string }>(
    `/files/${id}`,
  );
  const bytes = Uint8Array.from(atob(data.content), (c) => c.charCodeAt(0));
  return {
    url: URL.createObjectURL(new Blob([bytes], { type: data.mime })),
    name: data.name,
    mime: data.mime,
  };
}
