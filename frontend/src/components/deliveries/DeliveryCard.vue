<script setup lang="ts">
import type { DeliveryView } from "../../../../shared/api";
import { useTraceStore } from "@/stores/trace";
import DeliveryHistory from "@/components/trace/DeliveryHistory.vue";
import { formatFuelGrade } from "@/modules/batches/formatters";
defineProps<{ delivery: DeliveryView }>();
const store = useTraceStore();
const labels = {
  dispatched: "Отгружена",
  unloaded: "Слив подтверждён",
  accepted: "Принята на АЗС",
};
</script>
<template>
  <article class="delivery-card">
    <div class="heading">
      <h2>{{ delivery.deliveryId }}</h2>
      <span>{{ labels[delivery.state] }}</span>
    </div>
    <p class="route">
      {{ formatFuelGrade(delivery.grade) }} → {{ delivery.stationName }}
    </p>
    <dl>
      <dt>Партия</dt>
      <dd>{{ delivery.batchId }}</dd>
      <dt>Бензовоз / отсек</dt>
      <dd>{{ delivery.truckId }} / {{ delivery.compartmentId }}</dd>
      <dt>Рукав</dt>
      <dd>{{ delivery.hoseId }}</dd>
      <dt>Резервуар</dt>
      <dd>{{ delivery.tankId ?? "Приёмка ожидается" }}</dd>
    </dl>
    <div class="actions">
      <button
        v-if="delivery.state === 'dispatched' && delivery.canUnload"
        :disabled="store.busy"
        @click="
          store.perform({
            kind: 'delivery',
            operation: 'unload',
            deliveryId: delivery.deliveryId,
          })
        "
      >
        Подтвердить слив
      </button>
      <button
        v-if="delivery.state === 'unloaded' && delivery.canAccept"
        :disabled="store.busy"
        @click="
          store.perform({
            kind: 'delivery',
            operation: 'accept',
            deliveryId: delivery.deliveryId,
          })
        "
      >
        Принять топливо
      </button>
    </div>
    <DeliveryHistory :events="delivery.history" />
  </article>
</template>
<style scoped lang="scss">
@use "@/assets/styles/tokens" as *;
.delivery-card {
  padding: 24px;
  background: white;
  border: 1px solid $border;
  border-radius: 14px;
  min-width: 0;
}
.heading {
  display: flex;
  gap: 10px;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
}
h2 {
  font-size: 17px;
}
.heading > span {
  font-size: 11px;
  background: #eff4ef;
  color: $accent;
  padding: 4px 8px;
  border-radius: 5px;
}
.route {
  font-size: 13px;
  margin-top: 14px;
}
dl {
  display: grid;
  grid-template-columns: minmax(0, 130px) minmax(0, 1fr);
  gap: 8px 12px;
  font-size: 12px;
  margin: 18px 0;
}
dt {
  color: $muted;
}
dd {
  margin: 0;
  overflow-wrap: anywhere;
}
button {
  border: 0;
  border-radius: 6px;
  background: $accent;
  color: white;
  padding: 10px 14px;
  font: inherit;
  font-size: 12px;
  cursor: pointer;
}
button:disabled {
  opacity: 0.5;
}
</style>
