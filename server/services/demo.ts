import assert from "node:assert/strict";
import { encodeBytes32String as id, ZeroHash } from "ethers";
import { metadata as data, type RouteMetadata } from "../../shared/metadata";
import type {
  ActionResult,
  DemoCommand,
  ExpiryBoundary,
  TraceAction,
} from "../../shared/api";
import type { IFuelTraceRegistry } from "../generated/FuelTraceRegistry";
import type { ChainContext } from "../chain/client";
import { readHead } from "../chain/client";
import { verifyPdf } from "./passports";
import { confirmed, rejected } from "./transactions";

const roles: Readonly<Record<string, bigint>> = {
  Supplier: 1n,
  Carrier: 2n,
  Station: 3n,
};
export function route(entry: RouteMetadata): IFuelTraceRegistry.RouteStruct {
  return {
    batchId: id(entry.batchId),
    carrierId: id(entry.carrierId),
    truckId: id(entry.truckId),
    compartmentId: id(entry.compartmentId),
    hoseId: id(entry.hoseId),
    stationId: id(entry.stationId),
  };
}
function required<T>(entry: T | undefined, message: string): T {
  assert.ok(entry, message);
  return entry;
}
const sale = required(data.sales[0], "Нет учебной продажи.");
const firstDelivery = required(sale.deliveryIds[0], "Нет первой поставки.");

export class DemoService {
  readonly result: ActionResult = { message: "", transactions: [], checks: [] };
  constructor(private readonly chain: ChainContext) {}
  private get trace() {
    return this.chain.trace;
  }
  private get participants() {
    return this.chain.participants;
  }
  private signer(address: string) {
    return this.chain.provider.getSigner(address);
  }
  private sale() {
    return this.trace.getSale(id(sale.stationId), id(sale.tankId));
  }

  async prepare() {
    for (const entry of data.passports)
      assert.equal(
        (await verifyPdf(entry.pdfPath, entry.sha256)).status,
        "Verified",
        entry.passportId,
      );
    const admin = await this.signer(data.administrator.signer);
    for (const entry of data.participants) {
      const current = await this.participants.getParticipant(
        id(entry.participantId),
      );
      if (current.id === ZeroHash)
        await confirmed(
          this.participants
            .connect(admin)
            .setParticipant(
              id(entry.participantId),
              required(roles[entry.role], "Неизвестная роль."),
              entry.signer,
            ),
          entry.participantId,
          this.result.transactions,
        );
      else
        assert.deepEqual(
          [current.role, current.signer.toLowerCase(), current.active],
          [roles[entry.role], entry.signer, true],
          entry.participantId,
        );
    }
    for (const entry of data.hoses) {
      const current = await this.participants.getHose(id(entry.hoseId));
      if (current.id === ZeroHash)
        await confirmed(
          this.participants
            .connect(admin)
            .setHose(id(entry.hoseId), id(entry.carrierId), entry.signer),
          entry.hoseId,
          this.result.transactions,
        );
      else
        assert.deepEqual(
          [current.carrierId, current.signer.toLowerCase(), current.active],
          [id(entry.carrierId), entry.signer, true],
          entry.hoseId,
        );
    }
    for (const entry of data.passports) {
      const current = await this.trace.getBatch(id(entry.batchId));
      if (current.id === ZeroHash)
        await confirmed(
          this.trace
            .connect(await this.signer(entry.signer))
            .registerBatch(
              id(entry.batchId),
              id(entry.supplierId),
              id(entry.grade),
              id(entry.passportId),
              entry.sha256,
            ),
          entry.batchId,
          this.result.transactions,
        );
      else
        assert.deepEqual(
          [
            current.supplierId,
            current.grade,
            current.passportId,
            current.sha256,
            current.signer.toLowerCase(),
          ],
          [
            id(entry.supplierId),
            id(entry.grade),
            id(entry.passportId),
            entry.sha256,
            entry.signer,
          ],
          entry.batchId,
        );
    }
    for (const entry of data.dispatches) {
      const current = await this.trace.getDelivery(id(entry.deliveryId));
      if (current.id === ZeroHash)
        await confirmed(
          this.trace
            .connect(await this.signer(entry.signer))
            .dispatchDelivery(id(entry.deliveryId), route(entry)),
          "Отгрузка " + entry.deliveryId,
          this.result.transactions,
        );
      else {
        const expected = route(entry);
        for (const key of [
          "batchId",
          "carrierId",
          "truckId",
          "compartmentId",
          "hoseId",
          "stationId",
        ] as const)
          assert.equal(current.route[key], expected[key], entry.deliveryId);
        assert.equal(current.signer.toLowerCase(), entry.signer);
      }
    }
    this.result.message = "Реестры и три отгрузки готовы.";
    return this.result;
  }
  private async unloadArgs(deliveryId: string) {
    const entry = required(
      data.unloads.find((item) => item.deliveryId === deliveryId),
      "В исходном наборе нет события слива для этой поставки.",
    );
    const block = await readHead(this.chain);
    return [
      id(deliveryId),
      id(entry.unloadId),
      route(entry),
      block.timestamp,
    ] as const;
  }
  async unload(deliveryId: string) {
    const entry = required(
      data.unloads.find((item) => item.deliveryId === deliveryId),
      "Для этой отгрузки в учебном наборе не задан слив.",
    );
    const current = await this.trace.getDelivery(id(deliveryId));
    if (current.state === 1n)
      await confirmed(
        this.trace
          .connect(await this.signer(entry.signer))
          .recordUnload(...(await this.unloadArgs(deliveryId))),
        "Слив " + entry.unloadId,
        this.result.transactions,
      );
    else {
      const recorded = await this.trace.getUnload(current.unloadId);
      assert.deepEqual(
        [recorded.id, recorded.deliveryId, recorded.signer.toLowerCase()],
        [id(entry.unloadId), id(deliveryId), entry.signer],
      );
    }
    this.result.message = "Слив подтверждён.";
  }
  async accept(deliveryId: string) {
    await this.unload(deliveryId);
    const entry = required(
      data.acceptances.find((item) => item.deliveryId === deliveryId),
      "В исходном наборе нет приёмки для этой поставки.",
    );
    const current = await this.trace.getAcceptance(id(deliveryId));
    if (current.deliveryId === ZeroHash)
      await confirmed(
        this.trace
          .connect(await this.signer(entry.signer))
          .acceptDelivery(id(deliveryId), id(entry.unloadId), id(entry.tankId)),
        "Приёмка " + deliveryId,
        this.result.transactions,
      );
    else
      assert.deepEqual(
        [
          current.stationId,
          current.tankId,
          current.unloadId,
          current.signer.toLowerCase(),
        ],
        [
          id(entry.stationId),
          id(entry.tankId),
          id(entry.unloadId),
          entry.signer,
        ],
      );
    this.result.message = "Поставка принята. Продажа публикуется отдельно.";
  }
  async publish(deliveryIds: string[]) {
    for (const deliveryId of deliveryIds) await this.accept(deliveryId);
    const [current, state] = await this.sale();
    const ids = deliveryIds.map(id);
    if (
      state !== 1n ||
      JSON.stringify(ids) !== JSON.stringify([...current.deliveryIds])
    )
      await confirmed(
        this.trace
          .connect(await this.signer(sale.signer))
          .publishSale(id(sale.stationId), id(sale.tankId), ids),
        "Публикация наличия",
        this.result.transactions,
      );
    assert.equal((await this.sale())[1], 1n);
    this.result.message = "Наличие опубликовано на два часа.";
  }
  async withdraw() {
    const [current, state] = await this.sale();
    if (state !== 3n) {
      assert.equal(current.forSale, true, "Сначала опубликуйте наличие.");
      await confirmed(
        this.trace
          .connect(await this.signer(sale.signer))
          .withdrawSale(id(sale.stationId), id(sale.tankId)),
        "Снятие с продажи",
        this.result.transactions,
      );
    }
    assert.equal((await this.sale())[1], 3n);
    this.result.message = "Топливо снято с продажи.";
  }
  private async snapshot(deliveryId: string, unloadId: string) {
    const records = await Promise.all([
      this.trace.getDelivery(deliveryId),
      this.trace.getUnload(unloadId),
      this.trace.getAcceptance(deliveryId),
      this.sale().then(([current]) => current),
    ]);
    return JSON.stringify(records, (_key, value: unknown) =>
      typeof value === "bigint" ? value.toString() : value,
    );
  }
  private async negative(
    command: "wrong-hose" | "wrong-station" | "repeat-unload",
  ) {
    const unload = required(
      data.unloads.find((entry) => entry.deliveryId === firstDelivery),
      "Нет слива.",
    );
    if (command === "wrong-station") {
      const delivery = await this.trace.getDelivery(id(firstDelivery));
      assert.ok(
        delivery.state < 3n,
        "Поставка уже принята. Начните демонстрацию заново.",
      );
      await this.unload(firstDelivery);
      const entry = required(
        data.acceptances.find((item) => item.deliveryId === firstDelivery),
        "Нет приёмки.",
      );
      const other = required(
        data.participants.find(
          (item) =>
            item.role === "Station" && item.participantId !== entry.stationId,
        ),
        "Нет второй станции.",
      );
      const action = this.trace.connect(
        await this.signer(other.signer),
      ).acceptDelivery;
      const args = [
        id(firstDelivery),
        id(entry.unloadId),
        id(entry.tankId),
      ] as const;
      await rejected(
        () => action.staticCall(...args),
        () => action.send(...args, { gasLimit: 500000 }),
        () => this.snapshot(args[0], args[1]),
        "Unauthorized",
        this.result.transactions,
      );
    } else {
      if (command === "repeat-unload") await this.unload(firstDelivery);
      else
        assert.equal(
          (await this.trace.getDelivery(id(firstDelivery))).state,
          1n,
          "Слив уже состоялся. Начните демонстрацию заново.",
        );
      const signer =
        command === "wrong-hose"
          ? required(
              data.hoses.find((hose) => hose.hoseId !== unload.hoseId),
              "Нет второго рукава.",
            ).signer
          : unload.signer;
      const action = this.trace.connect(await this.signer(signer)).recordUnload;
      const args = await this.unloadArgs(firstDelivery);
      await rejected(
        () => action.staticCall(...args),
        () => action.send(...args, { gasLimit: 500000 }),
        () => this.snapshot(args[0], args[1]),
        command === "wrong-hose" ? "Unauthorized" : "InvalidDeliveryState",
        this.result.transactions,
      );
    }
    this.result.checks.push({
      label: "Отказ без побочных записей",
      detail:
        "Квитанция status=0, events=0. Состояние поставки, слива, приёмки и продажи не изменилось.",
    });
    this.result.message = "Проверка пройдена: недопустимое действие отклонено.";
  }
  private async passportCheck() {
    const original = required(
      data.passports.find(
        (item) => item.batchId === data.passportCheck.batchId,
      ),
      "Нет паспорта.",
    );
    const registered = await this.trace.getBatch(id(original.batchId));
    assert.equal(registered.passportId, id(original.passportId));
    for (const [path, expected] of [
      [original.pdfPath, "Verified"],
      [data.passportCheck.alteredPdfPath, "HashMismatch"],
      [data.passportCheck.missingPdfPath, "MissingFile"],
    ] as const) {
      const actual = await verifyPdf(path, registered.sha256);
      assert.equal(actual.status, expected);
      this.result.checks.push({ label: expected, detail: path });
    }
    this.result.message =
      "Оригинальный, изменённый и отсутствующий паспорта проверены.";
  }
  private async expiry(boundary?: ExpiryBoundary) {
    const [current] = await this.sale();
    assert.equal(current.forSale, true, "Сначала опубликуйте наличие.");
    const offsets = { before: -1, at: 0, after: 1 };
    const points: ExpiryBoundary[] = boundary
      ? [boundary]
      : ["before", "at", "after"];
    for (const point of points) {
      const timestamp = Number(current.expiresAt) + offsets[point];
      const head = await readHead(this.chain);
      assert.ok(
        head.timestamp < timestamp,
        "Этот момент уже прошёл. Обновите наличие.",
      );
      await this.chain.provider.send("evm_setNextBlockTimestamp", [timestamp]);
      await this.chain.provider.send("evm_mine", []);
      const block = await readHead(this.chain);
      const [, state] = await this.trace.getSale(
        id(sale.stationId),
        id(sale.tankId),
        { blockTag: block.number },
      );
      assert.equal(block.timestamp, timestamp);
      assert.equal(state, point === "before" ? 1n : 2n);
      this.result.checks.push({
        label: point === "before" ? "Наличие актуально" : "Наличие истекло",
        detail: `+${timestamp - Number(current.updatedAt)} секунд по времени блока Anvil.`,
      });
    }
    this.result.message = "Граница двух часов проверена.";
  }
  async access(entity: "participant" | "hose", key: string, active: boolean) {
    const admin = this.participants.connect(
      await this.signer(data.administrator.signer),
    );
    if (entity === "hose") {
      const entry = required(
        data.hoses.find((item) => item.hoseId === key),
        "Рукав не найден.",
      );
      await confirmed(
        active
          ? admin.setHose(id(key), id(entry.carrierId), entry.signer)
          : admin.revokeHose(id(key)),
        active ? "Ключ рукава восстановлен" : "Ключ рукава отозван",
        this.result.transactions,
      );
    } else {
      const entry = required(
        data.participants.find((item) => item.participantId === key),
        "Участник не найден.",
      );
      await confirmed(
        active
          ? admin.setParticipant(
              id(key),
              required(roles[entry.role], "Неизвестная роль."),
              entry.signer,
            )
          : admin.revokeParticipant(id(key)),
        active ? "Ключ участника восстановлен" : "Ключ участника отозван",
        this.result.transactions,
      );
    }
    this.result.message = active ? "Ключ активен." : "Ключ отозван.";
  }
  async demo(
    command: Exclude<DemoCommand, "reset">,
    boundary?: ExpiryBoundary,
  ) {
    switch (command) {
      case "prepare":
        await this.prepare();
        break;
      case "accept":
        await this.accept(firstDelivery);
        break;
      case "happy":
        await this.publish([firstDelivery]);
        break;
      case "mixed":
        await this.publish(sale.deliveryIds);
        break;
      case "wrong-hose":
      case "wrong-station":
      case "repeat-unload":
        await this.negative(command);
        break;
      case "passport":
        await this.passportCheck();
        break;
      case "expiry":
        await this.expiry(boundary);
        break;
      case "withdraw":
        await this.withdraw();
        break;
    }
    return this.result;
  }
  async action(action: Exclude<TraceAction, { kind: "demo" }>) {
    if (action.kind === "delivery")
      await this[action.operation](action.deliveryId);
    if (action.kind === "access")
      await this.access(action.entity, action.id, action.active);
    if (action.kind === "sale") {
      assert.equal(
        action.stationId,
        sale.stationId,
        "В исходном наборе продажа предусмотрена только для АЗС «Контур».",
      );
      assert.equal(action.tankId, sale.tankId, "Неизвестный резервуар.");
      if (action.operation === "withdraw") await this.withdraw();
      else {
        assert.ok(action.deliveryIds?.length, "Выберите принятые поставки.");
        for (const key of action.deliveryIds)
          assert.ok(
            sale.deliveryIds.includes(key),
            "Поставка не относится к этой продаже.",
          );
        await this.publish(action.deliveryIds);
      }
    }
    return this.result;
  }
}
