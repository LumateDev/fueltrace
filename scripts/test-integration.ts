import { deploymentFile } from "../server/config";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFile } from "node:fs/promises";
import type { ActionResult, TraceAction, TraceSnapshot } from "../shared/api";
import { metadata } from "../shared/metadata";
import {
  connectContracts,
  createProvider,
  readHead,
  type Deployment,
} from "../server/chain/client";

const base = "http://127.0.0.1:" + (process.env.FUELTRACE_API_PORT ?? "4174");
let checks = 0;
async function state() {
  const response = await fetch(base + "/api/state");
  assert.equal(response.status, 200);
  return (await response.json()) as TraceSnapshot;
}
async function action(input: TraceAction, expectedStatus = 200) {
  const response = await fetch(base + "/api/actions", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(input),
  });
  const result = (await response.json()) as ActionResult;
  assert.equal(response.status, expectedStatus, JSON.stringify(result));
  return result;
}
async function demo(
  command:
    | "reset"
    | "wrong-hose"
    | "wrong-station"
    | "repeat-unload"
    | "accept"
    | "happy"
    | "mixed"
    | "withdraw",
  boundary?: never,
) {
  return action({ kind: "demo", command, ...(boundary ? { boundary } : {}) });
}
function station(snapshot: TraceSnapshot) {
  const result = snapshot.stations.find(
    (item) => item.stationId === "STATION-01",
  );
  assert.ok(result);
  return result;
}
function offer(snapshot: TraceSnapshot) {
  const result = station(snapshot).offers.find((item) => item.updatedAt);
  assert.ok(result);
  return result;
}
function pass(label: string) {
  checks++;
  console.log("PASS " + label);
}

await demo("reset");
const initial = await state();
assert.ok(initial.deliveries.length >= 3);
assert.equal(initial.participants.length, 6);
assert.ok(
  initial.stations.every((station) =>
    station.offers.every((offer) => offer.status === "unpublished"),
  ),
);
pass("А-01: исходные паспорта, участники и три отгрузки");

for (const command of [
  "wrong-hose",
  "wrong-station",
  "repeat-unload",
] as const) {
  const result = await demo(command);
  assert.equal(result.transactions.at(-1)?.status, 0);
  assert.equal(result.transactions.at(-1)?.events, 0);
  assert.ok(
    result.checks.some((check) => check.label.includes("без побочных")),
  );
  pass("А-02: " + command);
}
await demo("accept");
assert.equal(
  (await state()).deliveries.find((item) => item.deliveryId === "DELIVERY-001")
    ?.state,
  "accepted",
);
assert.ok(
  station(await state()).offers.every(
    (offer) => offer.status === "unpublished",
  ),
);
pass("А-04: приёмка не публикует продажу");
await demo("happy");
assert.equal(offer(await state()).status, "available");
assert.equal(
  (await state()).deliveries.find((item) => item.deliveryId === "DELIVERY-001")
    ?.history.length,
  5,
);
pass("А-01: пять подтверждённых событий поставки");

for (const [variant, status] of [
  ["original", 200],
  ["altered", 409],
  ["missing", 404],
] as const) {
  const response = await fetch(base + "/api/passports/BATCH-95-001/" + variant);
  assert.equal(response.status, status);
  if (variant === "original") {
    const hash =
      "0x" +
      createHash("sha256")
        .update(Buffer.from(await response.arrayBuffer()))
        .digest("hex");
    assert.equal(hash, metadata.passports[0]?.sha256);
  } else
    assert.equal(
      ((await response.json()) as { status: string }).status,
      variant === "altered" ? "HashMismatch" : "MissingFile",
    );
  pass("А-03: " + variant);
}
assert.equal(
  (await fetch(base + "/api/passports/UNKNOWN/original")).status,
  404,
);
pass("Неизвестная партия отклоняется");

await demo("mixed");
const mixed = offer(await state());
assert.equal(mixed.batches.length, 2);
assert.deepEqual(
  mixed.batches.map((batch) => batch.passport?.tests[0]?.value),
  [95.8, 96.2],
);
pass("А-05: смешение сохраняет паспорта и показатели обеих партий");
for (const boundary of ["before", "at", "after"] as const) {
  const result = await action({ kind: "demo", command: "expiry", boundary });
  assert.equal(
    offer(await state()).status,
    boundary === "before" ? "available" : "expired",
  );
  assert.ok(
    result.checks[0]?.detail.includes(
      String(boundary === "before" ? 7199 : boundary === "at" ? 7200 : 7201),
    ),
  );
  pass("А-04: expiry " + boundary);
}
await demo("mixed");
assert.equal(offer(await state()).status, "available");
await demo("withdraw");
assert.equal(offer(await state()).status, "withdrawn");
pass("Обновление и немедленное снятие наличия");

for (const [entity, id] of [
  ["hose", "HOSE-01"],
  ["participant", "CARRIER-01"],
] as const) {
  await demo("reset");
  await action({ kind: "access", entity, id, active: false });
  await action(
    { kind: "delivery", operation: "unload", deliveryId: "DELIVERY-001" },
    409,
  );
  assert.equal(
    (await state()).deliveries.find(
      (item) => item.deliveryId === "DELIVERY-001",
    )?.state,
    "dispatched",
  );
  await action({ kind: "access", entity, id, active: true });
  await action({
    kind: "delivery",
    operation: "unload",
    deliveryId: "DELIVERY-001",
  });
  assert.equal(
    (await state()).deliveries.find(
      (item) => item.deliveryId === "DELIVERY-001",
    )?.state,
    "unloaded",
  );
  pass("Отзыв и восстановление доступа: " + id);
}
const invalid = await fetch(base + "/api/actions", {
  method: "POST",
  headers: { "Content-Type": "application/json" },
  body: '{"kind":"shell","command":"anything"}',
});
assert.equal(invalid.status, 400);
const foreign = await fetch(base + "/api/actions", {
  method: "POST",
  headers: {
    "Content-Type": "application/json",
    Origin: "https://example.com",
  },
  body: '{"kind":"demo","command":"reset"}',
});
assert.equal(foreign.status, 403);
pass("Недопустимые команды и сторонний origin отклоняются");

const provider = createProvider();
try {
  const deployment = JSON.parse(
    await readFile(deploymentFile, "utf8"),
  ) as Deployment;
  assert.throws(() =>
    connectContracts(provider, { ...deployment, chainId: 1 }),
  );
  await assert.rejects(() =>
    readHead(
      connectContracts(provider, {
        ...deployment,
        fuelTraceRegistry: "0x0000000000000000000000000000000000000001",
      }),
    ),
  );
  await assert.rejects(() =>
    readHead(
      connectContracts(provider, {
        ...deployment,
        fuelTraceRegistry: deployment.participantRegistry,
      }),
    ),
  );
  pass("ID сети, наличие контрактов и связь реестров проверяются");
} finally {
  provider.destroy();
}
await demo("reset");
console.log(`${checks} integration checks passed`);
