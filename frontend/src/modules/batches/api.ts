import type { BatchSummary } from "../../../../shared/api";
async function failure(response: Response): Promise<never> {
  const body: unknown = await response.json();
  throw new Error(
    body &&
      typeof body === "object" &&
      "message" in body &&
      typeof body.message === "string"
      ? body.message
      : "Не удалось загрузить партии.",
  );
}
export async function listBatches(): Promise<BatchSummary[]> {
  const response = await fetch("/api/batches", {
    signal: AbortSignal.timeout(10000),
  });
  if (!response.ok) return failure(response);
  return response.json() as Promise<BatchSummary[]>;
}
export async function registerBatch(
  number: string,
  grade: string,
  passport: File,
): Promise<BatchSummary> {
  const form = new FormData();
  form.set("number", number);
  form.set("grade", grade);
  form.set("passport", passport);
  const response = await fetch("/api/batches", {
    method: "POST",
    body: form,
    signal: AbortSignal.timeout(60000),
  });
  if (!response.ok) return failure(response);
  return response.json() as Promise<BatchSummary>;
}
