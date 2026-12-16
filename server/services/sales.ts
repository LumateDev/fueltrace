import assert from "node:assert/strict";
import { encodeBytes32String as id } from "ethers";
import { catalog } from "../data/catalog";
import type { ChainContext } from "../chain/client";
import type { TransactionRecord } from "../../shared/api";
import { confirmed } from "./transactions";

export class SalesService {
  constructor(private readonly chain: ChainContext) {}
  private async station(stationId: string, tankId: string) {
    assert.ok(
      catalog.stations.some(
        (item) => item.stationId === stationId && item.tankIds.includes(tankId),
      ),
      "Неизвестный резервуар станции.",
    );
    const station = await this.chain.participants.getParticipant(id(stationId));
    assert.ok(station.active && station.role === 3n, "Ключ станции отозван.");
    return this.chain.provider.getSigner(station.signer);
  }
  async publish(
    stationId: string,
    tankId: string,
    deliveryIds: string[],
    records: TransactionRecord[],
  ) {
    assert.ok(deliveryIds.length > 0, "Выберите принятые поставки.");
    const signer = await this.station(stationId, tankId);
    const ids = deliveryIds.map(id);
    const [current, state] = await this.chain.trace.getSale(
      id(stationId),
      id(tankId),
    );
    if (
      state === 1n &&
      JSON.stringify(ids) === JSON.stringify([...current.deliveryIds])
    )
      return;
    await confirmed(
      this.chain.trace
        .connect(signer)
        .publishSale(id(stationId), id(tankId), ids),
      "Публикация наличия",
      records,
    );
  }
  async withdraw(
    stationId: string,
    tankId: string,
    records: TransactionRecord[],
  ) {
    const signer = await this.station(stationId, tankId);
    const [current, state] = await this.chain.trace.getSale(
      id(stationId),
      id(tankId),
    );
    if (state === 3n) return;
    assert.ok(current.forSale, "Сначала опубликуйте наличие.");
    await confirmed(
      this.chain.trace.connect(signer).withdrawSale(id(stationId), id(tankId)),
      "Снятие с продажи",
      records,
    );
  }
}
