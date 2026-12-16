import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { extname, resolve, sep } from "node:path";
import { apiPort, root } from "./config";
import { ChainRuntime } from "./chain/runtime";
import { DemoService } from "./services/demo";
import { readSnapshot } from "./services/snapshot";
import { errorMessage } from "./services/transactions";
import { json, readBody } from "./http/responses";
import { parseAction } from "./http/actions";
import { servePassport } from "./http/passports";

const runtime = new ChainRuntime();
try {
  const fresh = await runtime.start();
  if (fresh) await new DemoService(runtime.chain).prepare();
  const server = createServer(async (request, response) => {
    response.setHeader("Cache-Control", "no-store");
    response.setHeader("X-Content-Type-Options", "nosniff");
    try {
      const path = new URL(request.url ?? "/", "http://127.0.0.1").pathname;
      if (request.method === "GET" && path === "/api/health")
        return json(response, 200, { status: "Ready" });
      if (
        request.method === "GET" &&
        (path === "/api/state" || path === "/api/stations")
      )
        return json(response, 200, await readSnapshot(runtime.chain));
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
        const origin = request.headers.origin;
        if (
          origin &&
          !/^http:\/\/(127\.0\.0\.1|localhost):(5173|4174)$/.test(origin)
        )
          return json(response, 403, {
            status: "Forbidden",
            message: "Недопустимый источник запроса.",
          });
        let action;
        try {
          action = parseAction(await readBody(request));
        } catch (error) {
          return json(response, 400, {
            status: "InvalidRequest",
            message: errorMessage(error),
          });
        }
        const result = await runtime.mutate(async () => {
          if (action.kind === "demo" && action.command === "reset") {
            await runtime.reset();
            const result = await new DemoService(runtime.chain).prepare();
            result.message =
              "Демонстрация начата заново. Паспорта и отгрузки зарегистрированы.";
            return result;
          }
          const service = new DemoService(runtime.chain);
          if (action.kind === "demo") {
            if (action.command === "reset")
              throw new Error("Сброс уже обработан.");
            return service.demo(action.command, action.boundary);
          }
          return service.action(action);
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
  server.listen(apiPort, "127.0.0.1", () =>
    console.log(`FuelTrace API http://127.0.0.1:${apiPort}`),
  );
  server.on("error", (error) => {
    console.error(error);
    runtime.close();
    process.exitCode = 1;
  });
  function close() {
    server.close();
    runtime.close();
    process.exit(0);
  }
  process.once("SIGINT", close);
  process.once("SIGTERM", close);
  process.once("disconnect", close);
  process.on("message", (message) => {
    if (message === "shutdown") close();
  });
} catch (error) {
  console.error(errorMessage(error));
  runtime.close();
  process.exitCode = 1;
}
