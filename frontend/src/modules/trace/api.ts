import type {
  ActionResult,
  TraceAction,
  TraceSnapshot,
} from "../../../../shared/api";
async function request<T>(path: string, options: RequestInit = {}): Promise<T> {
  const response = await fetch(path, {
    ...options,
    signal: AbortSignal.timeout(options.method === "POST" ? 60000 : 10000),
  });
  const body: unknown = await response.json();
  if (!response.ok) {
    const message =
      body &&
      typeof body === "object" &&
      "message" in body &&
      typeof body.message === "string"
        ? body.message
        : "Не удалось связаться с локальной сетью.";
    throw new Error(message);
  }
  return body as T;
}
export const readTrace = () => request<TraceSnapshot>("/api/state");
export const executeAction = (action: TraceAction) =>
  request<ActionResult>("/api/actions", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(action),
  });

export const readWorkflow = () =>
  request<import("../../../../shared/api").WorkflowOptions>("/api/workflow");
export const createDelivery = (
  input: import("../../../../shared/api").NewDeliveryInput,
) =>
  request<ActionResult>("/api/deliveries", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(input),
  });
