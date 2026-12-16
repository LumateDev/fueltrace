import type { IncomingMessage } from "node:http";
export async function readBatchUpload(request: IncomingMessage) {
  const contentType = request.headers["content-type"] ?? "";
  if (!contentType.startsWith("multipart/form-data;"))
    throw new Error("Отправьте номер, марку и PDF-паспорт.");
  const chunks: Buffer[] = [];
  let size = 0;
  for await (const chunk of request) {
    const bytes = Buffer.isBuffer(chunk) ? chunk : Buffer.from(String(chunk));
    size += bytes.length;
    if (size > 11 * 1024 * 1024)
      throw new Error("Максимальный размер PDF — 10 МБ.");
    chunks.push(bytes);
  }
  const form = await new Response(new Uint8Array(Buffer.concat(chunks)), {
    headers: { "Content-Type": contentType },
  }).formData();
  for (const key of ["number", "grade", "passport"])
    if (form.getAll(key).length !== 1)
      throw new Error("Заполните все поля формы.");
  const number = form.get("number");
  const grade = form.get("grade");
  const file = form.get("passport");
  if (
    typeof number !== "string" ||
    typeof grade !== "string" ||
    !(file instanceof File)
  )
    throw new Error("Заполните все поля формы.");
  if (
    !file.name.toLowerCase().endsWith(".pdf") ||
    file.size === 0 ||
    file.size > 10 * 1024 * 1024
  )
    throw new Error("Выберите PDF размером до 10 МБ.");
  const bytes = Buffer.from(await file.arrayBuffer());
  if (bytes.subarray(0, 5).toString() !== "%PDF-")
    throw new Error("Выберите паспорт в формате PDF.");
  return { number: number.trim(), grade, filename: file.name, bytes };
}
