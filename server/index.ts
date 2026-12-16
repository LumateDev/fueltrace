import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { extname, resolve, sep } from "node:path";
import { apiPort, uiPort, root } from "./config";
import { ChainRuntime } from "./chain/runtime";
import { storage } from "./data/storage";
import { DemoService } from "./services/demo";
import { BatchesService } from "./services/batches";
import { DeliveriesService } from "./services/deliveries";
import { readSnapshot } from "./services/snapshot";
import { errorMessage } from "./services/transactions";
import { json, readBody } from "./http/responses";
import { parseAction } from "./http/actions";
import { readBatchUpload } from "./http/uploads";
import { servePassport } from "./http/passports";
import type { NewDeliveryInput } from "../shared/api";

const runtime = new ChainRuntime();
let ready = false;
let closing = false;
let initialization: Promise<void> | null = null;
function allowedOrigin(origin: string | undefined) {
  return (
    !origin ||
    [apiPort, uiPort].some(
      (port) =>
        origin === `http://127.0.0.1:${port}` ||
        origin === `http://localhost:${port}`,
    )
  );
}
function parseDelivery(value: unknown): NewDeliveryInput {
  if (!value || typeof value !== "object")
    throw new Error("Заполните реквизиты отгрузки.");
  const item = value as Record<string, unknown>;
  const fields = [
    "deliveryId",
    "batchId",
    "compartmentId",
    "hoseId",
    "stationId",
  ] as const;
  if (
    !fields.every(
      (key) => typeof item[key] === "string" && item[key].length > 0,
    )
  )
    throw new Error("Заполните все поля отгрузки.");
  return {
    deliveryId: String(item.deliveryId).trim(),
    batchId: String(item.batchId),
    compartmentId: String(item.compartmentId),
    hoseId: String(item.hoseId),
    stationId: String(item.stationId),
  };
}
const server = createServer(async (request, response) => {
  response.setHeader("Cache-Control", "no-store");
  response.setHeader("X-Content-Type-Options", "nosniff");
  try {
    const path = new URL(request.url ?? "/", "http://127.0.0.1").pathname;
    if (path === "/api/health" && request.method === "GET")
      return json(response, ready ? 200 : 503, {
        status: ready ? "Ready" : "Starting",
      });
    if (path.startsWith("/api/") && (!ready || closing))
      return json(response, 503, {
        status: "Starting",
        message: "Приложение запускается.",
      });
    if (request.method === "POST" && !allowedOrigin(request.headers.origin))
      return json(response, 403, {
        status: "Forbidden",
        message: "Недопустимый источник запроса.",
      });
    if (
      request.method === "GET" &&
      (path === "/api/state" || path === "/api/stations")
    )
      return json(response, 200, await readSnapshot(runtime.chain));
    if (request.method === "GET" && path === "/api/batches")
      return json(response, 200, await new BatchesService(runtime).list());
    if (request.method === "GET" && path === "/api/workflow")
      return json(
        response,
        200,
        new DeliveriesService(runtime.chain).options(),
      );
    if (request.method === "POST" && path === "/api/batches") {
      let input;
      try {
        input = await readBatchUpload(request);
      } catch (error) {
        return json(response, 400, {
          status: "InvalidRequest",
          message: errorMessage(error),
        });
      }
      const batch = await runtime.mutate(() =>
        new BatchesService(runtime).create(input),
      );
      return json(response, 201, batch);
    }
    if (request.method === "POST" && path === "/api/deliveries") {
      let input: NewDeliveryInput;
      try {
        input = parseDelivery(await readBody(request));
      } catch (error) {
        return json(response, 400, {
          status: "InvalidRequest",
          message: errorMessage(error),
        });
      }
      const result = await runtime.mutate(async () => {
        const result = {
          message: "Отгрузка оформлена.",
          transactions: [],
          checks: [],
        } satisfies import("../shared/api").ActionResult;
        await new DeliveriesService(runtime.chain).create(
          input,
          runtime,
          result.transactions,
        );
        return result;
      });
      return json(response, 201, result);
    }
    const pdf =
      /^\/api\/passports\/([A-Z0-9][A-Z0-9-]{0,30})\/(original|altered|missing)$/.exec(
        path,
      );
    if (request.method === "GET" && pdf) {
      const batchId = pdf[1];
      const variant = pdf[2];
      if (
        batchId &&
        (variant === "original" ||
          variant === "altered" ||
          variant === "missing")
      )
        return await servePassport(response, runtime.chain, batchId, variant);
    }
    if (request.method === "POST" && path === "/api/actions") {
      let action: import("../shared/api").TraceAction;
      try {
        action = parseAction(await readBody(request));
      } catch (error) {
        return json(response, 400, {
          status: "InvalidRequest",
          message: errorMessage(error),
        });
      }
      const result = await runtime.mutate(async () => {
        if (action.kind === "demo") {
          if (action.command === "reset") {
            await runtime.reset();
            const result = await new DemoService(runtime.chain).prepare();
            result.message =
              "Демонстрация начата заново. Партии и отгрузки сохранены; подтверждения выполняются заново.";
            return result;
          }
          return new DemoService(runtime.chain).demo(
            action.command,
            action.boundary,
          );
        }
        return new DemoService(runtime.chain).action(action);
      });
      return json(response, 200, result);
    }
    if (path.startsWith("/api/"))
      return json(response, 404, {
        status: "NotFound",
        message: "Действие не найдено.",
      });
    if (request.method !== "GET")
      return json(response, 405, { status: "MethodNotAllowed" });
    const dist = resolve(root, "dist");
    const file = resolve(dist, "." + decodeURIComponent(path));
    if (file !== dist && !file.startsWith(dist + sep))
      return json(response, 404, { status: "NotFound" });
    let bytes: Buffer;
    try {
      bytes = await readFile(file);
    } catch {
      if (extname(path)) return json(response, 404, { status: "NotFound" });
      bytes = await readFile(resolve(dist, "index.html"));
    }
    const mime: Record<string, string> = {
      ".js": "text/javascript",
      ".css": "text/css",
      ".pdf": "application/pdf",
      ".svg": "image/svg+xml",
      ".png": "image/png",
      ".html": "text/html; charset=utf-8",
    };
    response.writeHead(200, {
      "Content-Type": mime[extname(file)] ?? "text/html; charset=utf-8",
    });
    response.end(bytes);
  } catch (error) {
    console.error(errorMessage(error));
    json(response, request.method === "GET" ? 503 : 409, {
      status: request.method === "GET" ? "ChainUnavailable" : "ActionFailed",
      message: errorMessage(error),
    });
  }
});
async function close(code = 0) {
  if (closing) return;
  closing = true;
  ready = false;
  await initialization?.catch(() => undefined);
  try {
    if (server.listening)
      await new Promise<void>((resolve) => server.close(() => resolve()));
    await runtime.close();
  } catch (error) {
    console.error(errorMessage(error));
    code = 1;
  } finally {
    storage.close();
    process.exit(code);
  }
}
process.once("SIGINT", () => void close());
process.once("SIGTERM", () => void close());
process.once("disconnect", () => void close());
process.on("message", (message) => {
  if (message === "shutdown") void close();
});
try {
  await new Promise<void>((success, failure) => {
    server.once("error", failure);
    server.listen(apiPort, "127.0.0.1", () => {
      server.removeListener("error", failure);
      success();
    });
  });
  initialization = (async () => {
    const fresh = await runtime.start();
    if (fresh) await new DemoService(runtime.chain).prepare();
    await new BatchesService(runtime).recoverPending();
    await runtime.checkpoint();
    ready = true;
    console.log(`FuelTrace API http://127.0.0.1:${apiPort}`);
  })();
  await initialization;
} catch (error) {
  console.error(errorMessage(error));
  await close(1);
}
