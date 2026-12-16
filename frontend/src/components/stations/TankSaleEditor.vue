<script setup lang="ts">
import { computed, reactive, watch } from "vue";
import type { StationView, DeliveryView } from "../../../../shared/api";
import { useTraceStore } from "@/stores/trace";
import { formatFuelGrade } from "@/modules/batches/formatters";
const props = defineProps<{ station: StationView }>();
const store = useTraceStore();
const selected = reactive<Record<string, string[]>>({});
const groups = computed(() => {
  const tanks = new Map<
    string,
    {
      key: string;
      tankId: string;
      grade: string;
      deliveries: DeliveryView[];
      defaults: string[];
    }
  >();
  for (const offer of props.station.offers) {
    if (!offer.tankId) continue;
    const key = offer.tankId + "/" + offer.grade;
    const group = tanks.get(key) ?? {
      key,
      tankId: offer.tankId,
      grade: offer.grade,
      deliveries: [],
      defaults: [],
    };
    for (const batch of offer.batches)
      for (const delivery of batch.deliveries) {
        if (
          delivery.state === "accepted" &&
          !group.deliveries.some(
            (item) => item.deliveryId === delivery.deliveryId,
          )
        )
          group.deliveries.push(delivery);
        if (offer.updatedAt && !group.defaults.includes(delivery.deliveryId))
          group.defaults.push(delivery.deliveryId);
      }
    if (group.deliveries.length) tanks.set(key, group);
  }
  return [...tanks.values()];
});
watch(
  groups,
  (groups) => {
    for (const key of Object.keys(selected))
      if (!groups.some((group) => group.key === key)) delete selected[key];
    for (const group of groups) {
      const choices = group.deliveries.map((delivery) => delivery.deliveryId);
      selected[group.key] =
        selected[group.key]?.filter((id) => choices.includes(id)) ??
        (group.defaults.length ? group.defaults : choices);
    }
  },
  { immediate: true },
);
</script>
<template>
  <details v-for="group in groups" :key="group.key" class="sale-editor">
    <summary>
      Состав продажи · {{ group.tankId }} · {{ formatFuelGrade(group.grade) }}
    </summary>
    <form
      @submit.prevent="
        store.perform({
          kind: 'sale',
          operation: 'publish',
          stationId: station.stationId,
          tankId: group.tankId,
          deliveryIds: selected[group.key] ?? [],
        })
      "
    >
      <p>
        Выберите принятые поставки, топливо которых сейчас продаётся из
        резервуара.
      </p>
      <label v-for="delivery in group.deliveries" :key="delivery.deliveryId">
        <input
          v-model="selected[group.key]"
          type="checkbox"
          :value="delivery.deliveryId"
          :disabled="store.busy"
        />
        <span
          >{{ delivery.batchId }}<small>{{ delivery.deliveryId }}</small></span
        >
      </label>
      <button :disabled="store.busy || !selected[group.key]?.length">
        Опубликовать выбранные партии
      </button>
    </form>
  </details>
</template>
<style scoped lang="scss">
@use "@/assets/styles/tokens" as *;
.sale-editor {
  margin-top: 20px;
  border-top: 1px solid $border;
  padding-top: 16px;
  font-size: 12px;
}
summary {
  cursor: pointer;
  color: $accent;
  font-weight: 600;
  overflow-wrap: anywhere;
}
form {
  margin-top: 15px;
}
p {
  color: $muted;
  line-height: 1.6;
  margin-bottom: 12px;
}
label {
  display: flex;
  gap: 8px;
  align-items: start;
  margin: 12px 0;
  overflow-wrap: anywhere;
}
input {
  accent-color: $accent;
  margin-top: 3px;
}
small {
  display: block;
  color: $muted;
  font-size: 10px;
}
button {
  font: inherit;
  border: 0;
  border-radius: 6px;
  padding: 10px 12px;
  color: white;
  background: $accent;
  cursor: pointer;
  margin-top: 8px;
}
button:disabled {
  opacity: 0.5;
  cursor: default;
}
</style>
