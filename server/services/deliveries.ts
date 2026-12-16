import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import {
  encodeBytes32String as id,
  decodeBytes32String as text,
  ZeroHash,
} from "ethers";
import { catalog } from "../data/catalog";
import { storage } from "../data/storage";
import { readHead, type ChainContext } from "../chain/client";
import type { ChainRuntime } from "../chain/runtime";
import type {
  NewDeliveryInput,
  TransactionRecord,
  WorkflowOptions,
} from "../../shared/api";
import type { Metadata } from "../../shared/metadata";
import { confirmed } from "./transactions";

export class DeliveriesService {
  constructor(private readonly chain: ChainContext) {}
  options(): WorkflowOptions {
    return {
      batches: catalog.passports.map((item) => ({
        id: item.batchId,
        grade: item.grade,
      })),
      compartments: catalog.trucks.flatMap((truck) =>
        truck.compartmentIds.map((key) => ({
          id: key,
          truckId: truck.truckId,
          carrierId: truck.carrierId,
        })),
      ),
      hoses: catalog.hoses.map((item) => ({
        id: item.hoseId,
        carrierId: item.carrierId,
      })),
      stations: catalog.stations.map((item) => ({
        id: item.stationId,
        name:
          catalog.participants.find(
            (participant) => participant.participantId === item.stationId,
          )?.name ?? item.stationId,
        tankIds: item.tankIds,
      })),
    };
  }
  async create(
    input: NewDeliveryInput,
    runtime: ChainRuntime,
    records: TransactionRecord[],
  ) {
    assert.ok(
      /^[A-Z0-9][A-Z0-9-]{0,30}$/.test(input.deliveryId),
      "Номер отгрузки: до 31 символа — A–Z, цифры и дефис.",
    );
    assert.ok(
      !storage.hasDispatch(input.deliveryId) &&
        !catalog.dispatches.some(
          (item) => item.deliveryId === input.deliveryId,
        ),
      "Отгрузка с таким номером уже есть.",
    );
    assert.equal(
      (await this.chain.trace.getDelivery(id(input.deliveryId))).id,
      ZeroHash,
      "Отгрузка с таким номером уже есть.",
    );
    const batch = catalog.passports.find(
      (item) => item.batchId === input.batchId,
    );
    const truck = catalog.trucks.find((item) =>
      item.compartmentIds.includes(input.compartmentId),
    );
    const hose = catalog.hoses.find((item) => item.hoseId === input.hoseId);
    const station = catalog.stations.find(
      (item) => item.stationId === input.stationId,
    );
    assert.ok(batch, "Партия не найдена.");
    assert.ok(
      truck && hose && station,
      "Выберите отсек, рукав и АЗС из списка.",
    );
    assert.equal(
      truck.carrierId,
      hose.carrierId,
      "Рукав и бензовоз принадлежат разным перевозчикам.",
    );
    const supplier = await this.chain.participants.getParticipant(
      id(batch.supplierId),
    );
    assert.ok(
      supplier.active && supplier.role === 1n,
      "Ключ поставщика отозван.",
    );
    const record: Metadata["dispatches"][number] = {
      deliveryId: input.deliveryId,
      batchId: batch.batchId,
      carrierId: truck.carrierId,
      truckId: truck.truckId,
      compartmentId: input.compartmentId,
      hoseId: hose.hoseId,
      stationId: station.stationId,
      signer: supplier.signer.toLowerCase(),
      dispatchedAt: 0,
    };
    storage.stageDispatch(record);
    try {
      const sender = await this.chain.provider.getSigner(supplier.signer);
      const tx = await this.chain.trace
        .connect(sender)
        .dispatchDelivery(id(record.deliveryId), {
          batchId: id(record.batchId),
          carrierId: id(record.carrierId),
          truckId: id(record.truckId),
          compartmentId: id(record.compartmentId),
          hoseId: id(record.hoseId),
          stationId: id(record.stationId),
        });
      storage.setTransaction("dispatches", record.deliveryId, tx.hash);
      const receipt = await tx.wait(1, 15000);
      assert.ok(receipt?.status === 1, "Отгрузка не подтверждена.");
      record.dispatchedAt = Number(
        (await this.chain.trace.getDelivery(id(record.deliveryId)))
          .dispatchedAt,
      );
      storage.completeDispatch(record, tx.hash, await runtime.backup());
      records.push({
        label: "Отгрузка " + record.deliveryId,
        txHash: receipt.hash,
        signer: receipt.from,
        status: 1,
        events: receipt.logs.length,
      });
    } catch (error) {
      const current = await this.chain.trace
        .getDelivery(id(record.deliveryId))
        .catch(() => null);
      if (
        current?.id === ZeroHash ||
        (current && current.route.batchId !== id(record.batchId))
      )
        storage.discardPending("dispatches", record.deliveryId);
      throw error;
    }
  }
  async unload(deliveryId: string, records: TransactionRecord[]) {
    const current = await this.chain.trace.getDelivery(id(deliveryId));
    assert.ok(current.id !== ZeroHash, "Отгрузка не найдена.");
    if (current.state >= 2n) return;
    const hose = await this.chain.participants.getHose(current.route.hoseId);
    const carrier = await this.chain.participants.getParticipant(
      current.route.carrierId,
    );
    assert.ok(
      hose.active && carrier.active,
      "Доступ рукава или перевозчика отозван.",
    );
    const signer = await this.chain.provider.getSigner(hose.signer);
    const predefined = catalog.unloads.find(
      (item) => item.deliveryId === deliveryId,
    );
    const unloadId =
      predefined?.unloadId ??
      "U-" +
        createHash("sha256")
          .update(deliveryId)
          .digest("hex")
          .slice(0, 29)
          .toUpperCase();
    const head = await readHead(this.chain);
    await confirmed(
      this.chain.trace.connect(signer).recordUnload(
        id(deliveryId),
        id(unloadId),
        {
          batchId: current.route.batchId,
          carrierId: current.route.carrierId,
          truckId: current.route.truckId,
          compartmentId: current.route.compartmentId,
          hoseId: current.route.hoseId,
          stationId: current.route.stationId,
        },
        head.timestamp,
      ),
      "Слив " + unloadId,
      records,
    );
  }
  async accept(deliveryId: string, records: TransactionRecord[]) {
    const current = await this.chain.trace.getDelivery(id(deliveryId));
    assert.ok(current.id !== ZeroHash, "Отгрузка не найдена.");
    if (current.state === 3n) return;
    assert.equal(current.state, 2n, "Сначала подтвердите слив.");
    const stationId = text(current.route.stationId);
    const station = await this.chain.participants.getParticipant(
      current.route.stationId,
    );
    assert.ok(station.active && station.role === 3n, "Ключ станции отозван.");
    const predefined = catalog.acceptances.find(
      (item) => item.deliveryId === deliveryId,
    );
    const tanks = catalog.stations.find(
      (item) => item.stationId === stationId,
    )?.tankIds;
    const tankId =
      predefined?.tankId ?? (tanks?.length === 1 ? tanks[0] : undefined);
    assert.ok(tankId, "Не выбран резервуар станции.");
    const signer = await this.chain.provider.getSigner(station.signer);
    await confirmed(
      this.chain.trace
        .connect(signer)
        .acceptDelivery(id(deliveryId), current.unloadId, id(tankId)),
      "Приёмка " + deliveryId,
      records,
    );
  }
}
