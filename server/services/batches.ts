import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import {
  encodeBytes32String as id,
  decodeBytes32String as text,
  ZeroHash,
} from "ethers";
import {
  metadata as original,
  type PassportMetadata,
} from "../../shared/metadata";
import type { BatchSummary } from "../../shared/api";
import { catalog } from "../data/catalog";
import { storage } from "../data/storage";
import { readHead } from "../chain/client";
import type { ChainRuntime } from "../chain/runtime";
import type { readBatchUpload } from "../http/uploads";

export class BatchesService {
  constructor(private readonly runtime: ChainRuntime) {}
  async list(): Promise<BatchSummary[]> {
    const head = await readHead(this.runtime.chain);
    return Promise.all(
      catalog.passports.map(async (item) => {
        const batch = await this.runtime.chain.trace.getBatch(
          id(item.batchId),
          { blockTag: head.number },
        );
        assert.ok(
          batch.id !== ZeroHash && batch.sha256 === item.sha256,
          "Запись партии не совпадает с локальным каталогом.",
        );
        return {
          number: item.batchId,
          grade: text(batch.grade),
          passportUrl: `/api/passports/${item.batchId}/original`,
          verificationId: item.batchId,
        };
      }),
    );
  }
  async create(
    input: Awaited<ReturnType<typeof readBatchUpload>>,
  ): Promise<BatchSummary> {
    const { number, grade, bytes, filename } = input;
    assert.ok(
      /^[A-Z0-9][A-Z0-9-]{0,30}$/.test(number),
      "Номер: до 31 символа — заглавные латинские буквы, цифры и дефис.",
    );
    assert.ok(
      original.passports.some((item) => item.grade === grade),
      "Выберите марку бензина.",
    );
    assert.ok(
      !catalog.passports.some((item) => item.batchId === number) &&
        !storage.hasBatch(number),
      "Партия с таким номером уже есть.",
    );
    const chain = this.runtime.chain;
    assert.equal(
      (await chain.trace.getBatch(id(number))).id,
      ZeroHash,
      "Партия с таким номером уже есть.",
    );
    const suppliers = original.participants.filter(
      (item) => item.role === "Supplier",
    );
    assert.equal(suppliers.length, 1, "Выберите поставщика.");
    const supplier = suppliers[0];
    assert.ok(supplier);
    const currentSupplier = await chain.participants.getParticipant(
      id(supplier.participantId),
    );
    assert.ok(
      currentSupplier.active && currentSupplier.role === 1n,
      "Ключ поставщика отозван.",
    );
    const sha256 = "0x" + createHash("sha256").update(bytes).digest("hex");
    const known = original.passports.find((item) => item.sha256 === sha256);
    const record: PassportMetadata = {
      batchId: number,
      passportId:
        "P-" +
        createHash("sha256")
          .update(number)
          .digest("hex")
          .slice(0, 29)
          .toUpperCase(),
      supplierId: supplier.participantId,
      grade,
      pdfPath: "",
      sha256,
      signer: currentSupplier.signer.toLowerCase(),
      registeredAt: 0,
      tests: known ? structuredClone(known.tests) : [],
      ...(known
        ? {
            number: known.number,
            issuedOn: known.issuedOn,
            manufacturer: known.manufacturer,
          }
        : {}),
    };
    record.pdfPath = `uploaded/${record.passportId}.pdf`;
    storage.stageBatch(record, bytes, filename);
    try {
      const signer = await chain.provider.getSigner(currentSupplier.signer);
      const transaction = await chain.trace
        .connect(signer)
        .registerBatch(
          id(number),
          id(record.supplierId),
          id(grade),
          id(record.passportId),
          sha256,
        );
      storage.setTransaction("batches", number, transaction.hash);
      const receipt = await transaction.wait(1, 15000);
      assert.ok(receipt?.status === 1, "Регистрация партии не подтверждена.");
      record.registeredAt = Number(
        (await chain.trace.getBatch(id(number))).registeredAt,
      );
      storage.completeBatch(
        record,
        transaction.hash,
        await this.runtime.backup(),
      );
      return {
        number,
        grade,
        passportUrl: `/api/passports/${number}/original`,
        verificationId: number,
      };
    } catch (error) {
      const current = await chain.trace.getBatch(id(number)).catch(() => null);
      if (current?.id === ZeroHash || (current && current.sha256 !== sha256))
        storage.discardPending("batches", number);
      throw error;
    }
  }
  async recoverPending() {
    const chain = this.runtime.chain;
    for (const item of storage.pendingBatches()) {
      const registered = await chain.trace.getBatch(id(item.record.batchId));
      if (
        registered.id !== ZeroHash &&
        registered.sha256 === item.record.sha256 &&
        registered.passportId === id(item.record.passportId)
      ) {
        item.record.registeredAt = Number(registered.registeredAt);
        storage.completeBatch(
          item.record,
          item.hash,
          await this.runtime.backup(),
        );
      } else storage.discardPending("batches", item.record.batchId);
    }
    for (const item of storage.pendingDispatches()) {
      const registered = await chain.trace.getDelivery(
        id(item.record.deliveryId),
      );
      if (
        registered.id !== ZeroHash &&
        registered.route.batchId === id(item.record.batchId)
      ) {
        item.record.dispatchedAt = Number(registered.dispatchedAt);
        storage.completeDispatch(
          item.record,
          item.hash,
          await this.runtime.backup(),
        );
      } else storage.discardPending("dispatches", item.record.deliveryId);
    }
  }
}
