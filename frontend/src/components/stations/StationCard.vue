<script setup lang="ts">
import type { StationView } from "../../../../shared/api";
import { useTraceStore } from "@/stores/trace";
import { saleLabels, formatTimestamp } from "@/modules/trace/formatters";
import { formatFuelGrade } from "@/modules/batches/formatters";
import PassportPanel from "@/components/trace/PassportPanel.vue";
import TankSaleEditor from "./TankSaleEditor.vue";
defineProps<{ station: StationView; inventory?: StationView }>();
const store = useTraceStore();
</script>
<template>
  <article class="station-card">
    <header>
      <p class="eyebrow">{{ station.stationId }}</p>
      <h2>{{ station.name }}</h2>
      <p class="address">{{ station.address }}</p>
    </header>
    <section
      v-for="offer in station.offers"
      :key="(offer.tankId ?? '') + offer.grade + offer.batches[0]?.batchId"
      class="offer"
    >
      <div class="offer-title">
        <h3>
          {{ formatFuelGrade(offer.grade) }}
          <span v-if="offer.tankId">· {{ offer.tankId }}</span>
        </h3>
        <span class="badge" :class="offer.status">{{
          saleLabels[offer.status]
        }}</span>
      </div>
      <p class="dates">
        Обновлено: {{ formatTimestamp(offer.updatedAt)
        }}<template v-if="offer.expiresAt"
          ><br />Актуально до: {{ formatTimestamp(offer.expiresAt) }}</template
        >
      </p>
      <p
        v-if="offer.status !== 'unpublished' && offer.batches.length > 1"
        class="mixed"
      >
        Смешанное хранение. Для каждой партии указан отдельный паспорт.
        Показатели не описывают качество смеси.
      </p>
      <PassportPanel
        v-for="batch in offer.batches"
        :key="batch.batchId"
        :batch="batch"
      />
      <div
        v-if="
          offer.tankId &&
          offer.batches.every((batch) =>
            batch.deliveries.every((delivery) => delivery.state === 'accepted'),
          )
        "
        class="sale-actions"
      >
        <button
          :disabled="store.busy"
          @click="
            store.perform({
              kind: 'sale',
              operation: 'publish',
              stationId: station.stationId,
              tankId: offer.tankId,
              deliveryIds: offer.batches.flatMap((batch) =>
                batch.deliveries.map((delivery) => delivery.deliveryId),
              ),
            })
          "
        >
          {{
            offer.status === "unpublished"
              ? "Опубликовать наличие"
              : "Обновить наличие"
          }}
        </button>
        <button
          v-if="offer.status === 'available' || offer.status === 'expired'"
          :disabled="store.busy"
          @click="
            store.perform({
              kind: 'sale',
              operation: 'withdraw',
              stationId: station.stationId,
              tankId: offer.tankId,
            })
          "
        >
          Снять с продажи
        </button>
      </div>
    </section>
    <TankSaleEditor :station="inventory ?? station" />
  </article>
</template>
<style scoped lang="scss">
@use "@/assets/styles/tokens" as *;
.station-card {
  background: $surface;
  border: 1px solid $border;
  border-radius: 14px;
  padding: 24px;
  min-width: 0;
}
.eyebrow {
  font-size: 10px;
  color: $muted;
}
h2 {
  font-size: 21px;
  margin: 6px 0;
}
.address,
.dates {
  font-size: 12px;
  color: $muted;
}
.offer {
  margin-top: 22px;
  border-top: 1px solid $border;
  padding-top: 18px;
}
.offer-title {
  display: flex;
  justify-content: space-between;
  align-items: center;
  flex-wrap: wrap;
  gap: 8px;
}
h3 {
  margin: 0;
  font-size: 16px;
  span {
    font-size: 12px;
    color: $muted;
    font-weight: 400;
  }
}
.badge {
  padding: 4px 8px;
  border-radius: 6px;
  background: #f0f2f0;
  font-size: 11px;
  color: #68786c;
}
.available {
  background: #eaf4ed;
  color: $accent;
}
.expired {
  background: #fff2db;
  color: #956625;
}
.withdrawn {
  background: #fff0ec;
  color: #9c5646;
}
.dates {
  margin-top: 10px;
  line-height: 1.8;
}
.mixed {
  font-size: 12px;
  background: #fff6e8;
  padding: 12px;
  margin: 15px 0;
  border-radius: 6px;
  color: #86642e;
}
.sale-actions {
  display: flex;
  gap: 8px;
  flex-wrap: wrap;
  margin-top: 16px;
}
button {
  font: inherit;
  font-size: 12px;
  border: 1px solid $border;
  border-radius: 6px;
  padding: 8px 10px;
  background: white;
  color: $accent;
  cursor: pointer;
}
button:disabled {
  opacity: 0.5;
  cursor: wait;
}
@media (max-width: $small) {
  .station-card {
    padding: 18px;
  }
}
</style>
