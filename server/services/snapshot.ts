import assert from "node:assert/strict";
import {
  decodeBytes32String as text,
  encodeBytes32String as id,
  ZeroHash,
} from "ethers";
import type { Metadata } from "../../shared/metadata";
import { catalog as data } from "../data/catalog";
import type {
  DeliveryView,
  HistoryEvent,
  OfferView,
  PassportStatus,
  PassportView,
  SaleStatus,
  TraceSnapshot,
  ParticipantView,
} from "../../shared/api";
import { readHead, type ChainContext } from "../chain/client";

export function passportMetadata(
  batchId: string,
  passportId: string,
):
  | { metadata: Metadata["passports"][number]; status?: never }
  | { status: PassportStatus; metadata?: never } {
  const metadata = data.passports.find((entry) => entry.batchId === batchId);
  if (!metadata) return { status: "MissingMetadata" };
  if (
    metadata.passportId !== passportId ||
    (metadata.pdfPath !== `passports/${passportId}.pdf` &&
      metadata.pdfPath !== `uploaded/${passportId}.pdf`)
  )
    return { status: "MetadataMismatch" };
  return { metadata };
}
export async function findPassport(chain: ChainContext, batchId: string) {
  const block = await readHead(chain);
  const batch = await chain.trace.getBatch(id(batchId), {
    blockTag: block.number,
  });
  if (batch.id === ZeroHash) return { status: "UnknownBatch" as const };
  return {
    ...passportMetadata(batchId, text(batch.passportId)),
    sha256: batch.sha256,
  };
}
export async function readSnapshot(
  chain: ChainContext,
): Promise<TraceSnapshot> {
  const block = await readHead(chain);
  const { trace, participants } = chain;
  const from = chain.deployment.deploymentBlock;
  const [registered, dispatched, unloaded, accepted, published] =
    await Promise.all([
      trace.queryFilter(trace.filters.BatchRegistered(), from, block.number),
      trace.queryFilter(trace.filters.DeliveryDispatched(), from, block.number),
      trace.queryFilter(trace.filters.UnloadRecorded(), from, block.number),
      trace.queryFilter(trace.filters.DeliveryAccepted(), from, block.number),
      trace.queryFilter(trace.filters.SaleUpdated(), from, block.number),
    ]);
  const registrations = new Map(
    registered.map((log) => [log.args.batchId, log]),
  );
  const dispatches = new Map(
    dispatched.map((log) => [log.args.deliveryId, log]),
  );
  const acceptedTanks = new Map(
    accepted.map((log) => [log.args.deliveryId, text(log.args.tankId)]),
  );
  const history = new Map<
    string,
    { event: HistoryEvent; block: number; index: number }[]
  >();
  function add(
    deliveryId: string,
    event: HistoryEvent,
    order: { blockNumber: number; index: number },
  ) {
    const records = history.get(deliveryId) ?? [];
    records.push({ event, block: order.blockNumber, index: order.index });
    history.set(deliveryId, records);
  }
  for (const log of dispatched)
    add(
      log.args.deliveryId,
      {
        type: "DeliveryDispatched",
        timestamp: Number(log.args.dispatchedAt),
        signer: log.args.signer,
        txHash: log.transactionHash,
      },
      log,
    );
  for (const log of unloaded)
    add(
      log.args.deliveryId,
      {
        type: "UnloadRecorded",
        timestamp: Number(log.args.recordedAt),
        signer: log.args.signer,
        txHash: log.transactionHash,
        occurredAt: Number(log.args.occurredAt),
        unloadId: text(log.args.unloadId),
      },
      log,
    );
  for (const log of accepted)
    add(
      log.args.deliveryId,
      {
        type: "DeliveryAccepted",
        timestamp: Number(log.args.acceptedAt),
        signer: log.args.signer,
        txHash: log.transactionHash,
        tankId: text(log.args.tankId),
      },
      log,
    );
  const tanks = new Map<string, [string, string]>();
  for (const log of published) {
    tanks.set(log.args.stationId + "/" + log.args.tankId, [
      log.args.stationId,
      log.args.tankId,
    ]);
    for (const key of log.args.deliveryIds)
      add(
        key,
        {
          type: "SaleUpdated",
          timestamp: Number(log.args.updatedAt),
          signer: log.args.signer,
          txHash: log.transactionHash,
          tankId: text(log.args.tankId),
          forSale: log.args.forSale,
        },
        log,
      );
  }
  const deliveryViews = new Map<string, DeliveryView>();
  await Promise.all(
    [...dispatches].map(async ([key, log]) => {
      const registration = registrations.get(log.args.batchId);
      assert.ok(registration, "В журнале отсутствует партия отгрузки.");
      const registeredEvent: HistoryEvent = {
        type: "BatchRegistered",
        timestamp: Number(registration.args.registeredAt),
        passportId: text(registration.args.passportId),
        signer: registration.args.signer,
        txHash: registration.transactionHash,
      };
      const stationId = text(log.args.stationId);
      const deliveryId = text(key);
      const current = await trace.getDelivery(key, { blockTag: block.number });
      const records = (history.get(key) ?? []).sort(
        (a, b) => a.block - b.block || a.index - b.index,
      );
      deliveryViews.set(key, {
        deliveryId,
        batchId: text(log.args.batchId),
        grade: text(registration.args.grade),
        stationId,
        stationName:
          data.participants.find((item) => item.participantId === stationId)
            ?.name ?? stationId,
        carrierId: text(log.args.carrierId),
        truckId: text(log.args.truckId),
        compartmentId: text(log.args.compartmentId),
        hoseId: text(log.args.hoseId),
        tankId: acceptedTanks.get(key) ?? null,
        state:
          current.state === 3n
            ? "accepted"
            : current.state === 2n
              ? "unloaded"
              : "dispatched",
        canUnload: data.hoses.some(
          (item) => item.hoseId === text(log.args.hoseId),
        ),
        canAccept: data.stations.some(
          (item) => item.stationId === stationId && item.tankIds.length > 0,
        ),
        history: [registeredEvent, ...records.map((item) => item.event)],
      });
    }),
  );
  function offer(
    tankId: string | null,
    grade: string,
    status: SaleStatus,
    keys: readonly string[],
    updatedAt: number | null = null,
    expiresAt: number | null = null,
  ): OfferView {
    const batches = new Map<string, PassportView>();
    for (const key of keys) {
      const delivery = deliveryViews.get(key);
      const dispatch = dispatches.get(key);
      assert.ok(delivery && dispatch);
      const registration = registrations.get(dispatch.args.batchId);
      assert.ok(registration);
      const batchId = delivery.batchId;
      if (!batches.has(batchId)) {
        const passportId = text(registration.args.passportId);
        const info = passportMetadata(batchId, passportId);
        const view: PassportView = {
          batchId,
          passportId,
          sha256: registration.args.sha256,
          deliveries: [],
        };
        if (info.status) view.metadataStatus = info.status;
        if (info.metadata)
          view.passport = {
            number: info.metadata.number,
            issuedOn: info.metadata.issuedOn,
            manufacturer: info.metadata.manufacturer,
            tests: info.metadata.tests,
            hasScenario: batchId === data.passportCheck.batchId,
          };
        batches.set(batchId, view);
      }
      batches.get(batchId)?.deliveries.push(delivery);
    }
    return {
      tankId,
      grade,
      status,
      updatedAt,
      expiresAt,
      batches: [...batches.values()],
    };
  }
  const byStation = new Map<string, OfferView[]>();
  function append(stationId: string, entry: OfferView) {
    const offers = byStation.get(stationId) ?? [];
    offers.push(entry);
    byStation.set(stationId, offers);
  }
  const listed = new Set<string>();
  const saleStatuses: readonly SaleStatus[] = [
    "unpublished",
    "available",
    "expired",
    "withdrawn",
  ];
  for (const keys of tanks.values()) {
    const [sale, state] = await trace.getSale(...keys, {
      blockTag: block.number,
    });
    append(
      text(sale.stationId),
      offer(
        text(sale.tankId),
        text(sale.grade),
        saleStatuses[Number(state)] ?? "unpublished",
        sale.deliveryIds,
        Number(sale.updatedAt),
        Number(sale.expiresAt) || null,
      ),
    );
    sale.deliveryIds.forEach((key) => listed.add(key));
  }
  const unlisted = new Map<
    string,
    {
      stationId: string;
      tankId: string | null;
      grade: string;
      deliveries: string[];
    }
  >();
  for (const [key, delivery] of deliveryViews) {
    if (listed.has(key)) continue;
    const groupKey = JSON.stringify([
      delivery.stationId,
      delivery.tankId,
      delivery.grade,
    ]);
    const group = unlisted.get(groupKey) ?? {
      stationId: delivery.stationId,
      tankId: delivery.tankId,
      grade: delivery.grade,
      deliveries: [],
    };
    group.deliveries.push(key);
    unlisted.set(groupKey, group);
  }
  for (const group of unlisted.values())
    append(
      group.stationId,
      offer(group.tankId, group.grade, "unpublished", group.deliveries),
    );
  const participantViews: ParticipantView[] = await Promise.all(
    data.participants.map(async (entry) => {
      const current = await participants.getParticipant(
        id(entry.participantId),
        { blockTag: block.number },
      );
      return {
        id: entry.participantId,
        name: entry.name,
        role: entry.role,
        signer: current.signer,
        active: current.active,
        kind: "participant",
      };
    }),
  );
  const hoseViews: ParticipantView[] = await Promise.all(
    data.hoses.map(async (entry) => {
      const current = await participants.getHose(id(entry.hoseId), {
        blockTag: block.number,
      });
      return {
        id: entry.hoseId,
        name: entry.hoseId,
        role: "Hose",
        signer: current.signer,
        active: current.active,
        kind: "hose",
        carrierId: entry.carrierId,
        carrierActive:
          participantViews.find((item) => item.id === entry.carrierId)
            ?.active ?? false,
      };
    }),
  );
  return {
    chainId: chain.deployment.chainId,
    block: block.number,
    timestamp: block.timestamp,
    stations: [...byStation]
      .map(([stationId, offers]) => ({
        stationId,
        offers,
        name:
          data.participants.find((item) => item.participantId === stationId)
            ?.name ?? stationId,
        address:
          data.stations.find((item) => item.stationId === stationId)
            ?.postalAddress ?? "Адрес не указан",
      }))
      .sort((a, b) => a.stationId.localeCompare(b.stationId)),
    deliveries: [...deliveryViews.values()].sort((a, b) =>
      a.deliveryId.localeCompare(b.deliveryId),
    ),
    participants: [...participantViews, ...hoseViews],
  };
}
