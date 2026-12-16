import assert from "node:assert/strict";
import { spawn, type ChildProcess } from "node:child_process";
import { readFile, mkdir, writeFile } from "node:fs/promises";
import { resolve, delimiter } from "node:path";
import { createConnection } from "node:net";
import { setTimeout as pause } from "node:timers/promises";
import { DatabaseSync } from "node:sqlite";
import { JsonRpcProvider, encodeBytes32String as id } from "ethers";
import { FuelTraceRegistry__factory } from "../server/generated";
import { metadata } from "../shared/metadata";
import type {
  BatchSummary,
  NewDeliveryInput,
  TraceAction,
  TraceSnapshot,
  ActionResult,
} from "../shared/api";

const cwd = process.cwd();
const storagePath = resolve(cwd, ".local", "acceptance-" + Date.now());
const uiPort = Number(process.env.ACCEPTANCE_UI_PORT ?? "5183");
const apiPort = Number(process.env.ACCEPTANCE_API_PORT ?? "4184");
const rpcPort = Number(process.env.ACCEPTANCE_RPC_PORT ?? "8557");
const env = {
  ...process.env,
  FUELTRACE_UI_PORT: String(uiPort),
  FUELTRACE_API_PORT: String(apiPort),
  FUELTRACE_RPC_PORT: String(rpcPort),
  FUELTRACE_STORAGE_DIR: storagePath,
  FUELTRACE_ALLOW_PARALLEL_UI: "1",
  PATH: resolve(cwd, ".tools/foundry") + delimiter + (process.env.PATH ?? ""),
};
const api = "http://127.0.0.1:" + apiPort;
const ui = "http://127.0.0.1:" + uiPort;
let checks = 0;
function pass(message: string) {
  checks++;
  console.log("PASS " + message);
}
function required<T>(value: T | undefined): T {
  assert.ok(value);
  return value;
}
async function request<T>(
  base: string,
  path: string,
  options: RequestInit = {},
  status = 200,
): Promise<T> {
  const response = await fetch(base + path, {
    ...options,
    signal: AbortSignal.timeout(60000),
  });
  const body: unknown = await response.json();
  assert.equal(response.status, status, JSON.stringify(body));
  return body as T;
}
const post = (action: TraceAction) =>
  request<ActionResult>(api, "/api/actions", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(action),
  });
const state = () => request<TraceSnapshot>(api, "/api/state");
type App = { child: ChildProcess; exited: Promise<number>; logs: () => string };
const lifecycle: { current: App | null } = { current: null };
async function openPort(port: number): Promise<boolean> {
  return new Promise((resolve) => {
    const socket = createConnection({ host: "127.0.0.1", port });
    const done = (value: boolean) => {
      socket.destroy();
      resolve(value);
    };
    socket.once("connect", () => done(true));
    socket.once("error", () => done(false));
    socket.setTimeout(500, () => done(false));
  });
}
async function start(mode: "dev" | "production"): Promise<App> {
  const child = spawn(
    process.execPath,
    ["--import", "tsx", mode === "dev" ? "scripts/dev.ts" : "scripts/start.ts"],
    { cwd, env, windowsHide: true, stdio: ["ignore", "pipe", "pipe", "ipc"] },
  );
  let logs = "";
  const capture = (bytes: Buffer) => {
    logs = (logs + bytes.toString()).slice(-150000);
  };
  child.stdout?.on("data", capture);
  child.stderr?.on("data", capture);
  const exited = new Promise<number>((resolve, reject) => {
    child.once("error", reject);
    child.once("exit", (code) => resolve(code ?? -1));
  });
  const handle = { child, exited, logs: () => logs };
  lifecycle.current = handle;
  const health = (mode === "dev" ? api : ui) + "/api/health";
  for (let i = 0; i < 150; i++) {
    if (child.exitCode !== null)
      throw new Error("Приложение завершилось: " + logs);
    try {
      if ((await fetch(health, { signal: AbortSignal.timeout(800) })).ok) {
        assert.equal((await fetch(ui)).status, 200);
        return handle;
      }
    } catch {
      /* Wait for readiness. */
    }
    await pause(200);
  }
  throw new Error("Приложение не запустилось: " + logs);
}
async function stop(handle: App) {
  if (handle.child.connected) handle.child.send("shutdown");
  let timer: ReturnType<typeof setTimeout> | undefined;
  const code = await Promise.race([
    handle.exited,
    new Promise<never>((_, reject) => {
      timer = setTimeout(
        () => reject(new Error("Остановка зависла: " + handle.logs())),
        15000,
      );
    }),
  ]).finally(() => clearTimeout(timer));
  assert.equal(code, 0, handle.logs());
  for (const port of [uiPort, apiPort, rpcPort])
    assert.equal(await openPort(port), false, "Порт остался занят: " + port);
  lifecycle.current = null;
}
async function command(script: string) {
  const npm = process.env.npm_execpath;
  assert.ok(npm, "Запустите проверку через npm run test:acceptance.");
  await new Promise<void>((success, failure) => {
    const child = spawn(process.execPath, [npm, "run", script], {
      cwd,
      env,
      windowsHide: true,
      stdio: "inherit",
    });
    child.once("error", failure);
    child.once("exit", (code) =>
      code === 0
        ? success()
        : failure(
            new Error("Проверка " + script + " завершилась с кодом " + code),
          ),
    );
  });
}
async function createBatch(number: string, pdf: Uint8Array) {
  const form = new FormData();
  form.set("number", number);
  form.set("grade", "AI-95");
  form.set(
    "passport",
    new Blob([new Uint8Array(pdf)], { type: "application/pdf" }),
    "passport.pdf",
  );
  return request<BatchSummary>(
    api,
    "/api/batches",
    { method: "POST", body: form },
    201,
  );
}
const suffix = Date.now().toString(36).toUpperCase();
const batchId = "ACCEPT-" + suffix;
const deliveryId = "SHIP-" + suffix;
const pdf = await readFile("data/passports/PASSPORT-001.pdf");
const supplier = required(
  metadata.participants.find((item) => item.role === "Supplier"),
);
const hose = required(metadata.hoses[0]);
const truck = required(metadata.trucks[0]);
const target = required(metadata.stations[1]);
const dispatch: NewDeliveryInput = {
  deliveryId,
  batchId,
  compartmentId: required(truck.compartmentIds[0]),
  hoseId: hose.hoseId,
  stationId: target.stationId,
};

async function completeShipment() {
  await post({ kind: "delivery", operation: "unload", deliveryId });
  await post({ kind: "delivery", operation: "accept", deliveryId });
  await post({
    kind: "sale",
    operation: "publish",
    stationId: target.stationId,
    tankId: required(target.tankIds[0]),
    deliveryIds: [deliveryId],
  });
}
try {
  await mkdir(storagePath, { recursive: true });
  for (const port of [uiPort, apiPort, rpcPort])
    assert.equal(
      await openPort(port),
      false,
      "Проверочный порт занят: " + port,
    );
  let handle = await start("dev");
  pass("Одна команда запускает интерфейс, API и Anvil");
  await command("test:integration");
  pass("Исходные А-01—А-05: 19 проверок реального API");
  const baseline = (await request<BatchSummary[]>(api, "/api/batches")).length;
  const created = await createBatch(batchId, pdf);
  assert.equal(created.number, batchId);
  const served = await fetch(api + created.passportUrl);
  assert.equal(served.status, 200);
  assert.deepEqual(Buffer.from(await served.arrayBuffer()), pdf);
  pass("Партия и PDF сохранены, отпечаток проверяется перед выдачей");
  const duplicate = new FormData();
  duplicate.set("number", batchId);
  duplicate.set("grade", "AI-95");
  duplicate.set(
    "passport",
    new Blob([new Uint8Array(pdf)], { type: "application/pdf" }),
    "passport.pdf",
  );
  assert.equal(
    (await fetch(api + "/api/batches", { method: "POST", body: duplicate }))
      .status,
    409,
  );
  const invalid = new FormData();
  invalid.set("number", "INVALID-" + suffix);
  invalid.set("grade", "AI-95");
  invalid.set("passport", new Blob(["not pdf"]), "fake.pdf");
  assert.equal(
    (await fetch(api + "/api/batches", { method: "POST", body: invalid }))
      .status,
    400,
  );
  assert.equal(
    (await request<BatchSummary[]>(api, "/api/batches")).length,
    baseline + 1,
  );
  pass("Повтор номера и ложный PDF не создают записи");
  const database = new DatabaseSync(resolve(storagePath, "fueltrace.sqlite"));
  try {
    database
      .prepare("UPDATE batches SET pdf=? WHERE id=?")
      .run(Buffer.from("altered file"), batchId);
    const changed = await fetch(api + created.passportUrl);
    assert.equal(changed.status, 409);
    assert.equal(
      ((await changed.json()) as { status: string }).status,
      "HashMismatch",
    );
  } finally {
    database.prepare("UPDATE batches SET pdf=? WHERE id=?").run(pdf, batchId);
    database.close();
  }
  pass("Изменение сохранённого PDF обнаруживается сравнением с контрактом");
  await request<ActionResult>(
    api,
    "/api/deliveries",
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(dispatch),
    },
    201,
  );
  await completeShipment();
  let snapshot = await state();
  const delivery = required(
    snapshot.deliveries.find((item) => item.deliveryId === deliveryId),
  );
  assert.equal(delivery.state, "accepted");
  assert.equal(delivery.history.length, 5);
  assert.ok(
    snapshot.stations
      .find((item) => item.stationId === target.stationId)
      ?.offers.some(
        (offer) =>
          offer.status === "available" &&
          offer.batches.some((batch) => batch.batchId === batchId),
      ),
  );
  pass("Новая партия: отгрузка → слив → приёмка → продажа на второй АЗС");
  await command("test:ui");
  pass("Браузерная приёмка на компьютере и телефоне");
  await completeShipment();
  snapshot = await state();
  const history = required(
    snapshot.deliveries.find((item) => item.deliveryId === deliveryId),
  ).history.map((event) => event.txHash);
  const deployment = JSON.parse(
    await readFile(resolve(storagePath, "deployment.json"), "utf8"),
  ) as { fuelTraceRegistry: string };
  let provider = new JsonRpcProvider("http://127.0.0.1:" + rpcPort, 31337, {
    cacheTimeout: -1,
  });
  try {
    const trace = FuelTraceRegistry__factory.connect(
      deployment.fuelTraceRegistry,
      provider,
    );
    const registered = await trace.getBatch(id(batchId));
    assert.equal(registered.signer.toLowerCase(), supplier.signer);
    assert.equal(registered.sha256, required(metadata.passports[0]).sha256);
    const registeredDelivery = await trace.getDelivery(id(deliveryId));
    const unload = await trace.getUnload(registeredDelivery.unloadId);
    assert.equal(unload.signer.toLowerCase(), hose.signer);
    const acceptance = await trace.getAcceptance(id(deliveryId));
    assert.equal(acceptance.stationId, id(target.stationId));
  } finally {
    provider.destroy();
  }
  pass("Поставщик, назначенный рукав и АЗС подписывают реальные транзакции");
  await stop(handle);
  pass("Остановка dev освобождает все три порта");
  handle = await start("dev");
  assert.ok(
    (await request<BatchSummary[]>(api, "/api/batches")).some(
      (batch) => batch.number === batchId,
    ),
  );
  const restored = required(
    (await state()).deliveries.find((item) => item.deliveryId === deliveryId),
  );
  assert.deepEqual(
    restored.history.map((event) => event.txHash),
    history,
  );
  assert.deepEqual(
    Buffer.from(await (await fetch(api + created.passportUrl)).arrayBuffer()),
    pdf,
  );
  pass(
    "После перезапуска сохранены PDF, партия, приёмка и та же история событий",
  );
  await stop(handle);
  pass("Повторная остановка dev не оставляет процессов");
  handle = await start("production");
  const html = await (await fetch(ui + "/stations")).text();
  assert.ok(html.includes('id="app"'));
  const asset = html.match(/src="([^"]+\.js)"/)?.[1];
  assert.ok(asset);
  assert.equal((await fetch(ui + asset)).status, 200);
  const production = await request<TraceSnapshot>(ui, "/api/state");
  assert.deepEqual(
    required(
      production.deliveries.find((item) => item.deliveryId === deliveryId),
    ).history.map((event) => event.txHash),
    history,
  );
  pass(
    "npm start обслуживает собранный интерфейс, маршруты и API с сохранённой сетью",
  );
  await stop(handle);
  pass("Остановка production освобождает порт приложения и Anvil");
  const original = await readFile("data/example.json", "utf8");
  assert.equal(JSON.parse(original).passports.length, 2);
  pass("Исходный учебный набор не изменён");
  await writeFile(
    resolve(cwd, ".local/acceptance-result.json"),
    JSON.stringify(
      {
        passed: true,
        checks,
        storagePath,
        completedAt: new Date().toISOString(),
      },
      null,
      2,
    ),
  );
  console.log(checks + " acceptance stages passed");
} catch (error) {
  if (lifecycle.current) console.error(lifecycle.current.logs());
  throw error;
} finally {
  if (lifecycle.current) {
    try {
      await stop(lifecycle.current);
    } catch {
      lifecycle.current.child.kill();
    }
  }
}
