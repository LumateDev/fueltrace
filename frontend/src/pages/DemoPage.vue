<script setup lang="ts">
import { computed } from "vue";
import { storeToRefs } from "pinia";
import { useTraceStore } from "@/stores/trace";
import { scenarios, type Scenario } from "@/modules/trace/scenarios";
import ActionResultPanel from "@/components/trace/ActionResultPanel.vue";
import PassportActions from "@/components/trace/PassportActions.vue";
const store = useTraceStore();
const { snapshot, busy, result } = storeToRefs(store);
const first = computed(() =>
  snapshot.value?.deliveries.find((item) => item.deliveryId === "DELIVERY-001"),
);
function disabled(scenario: Scenario) {
  if (busy.value || !snapshot.value) return true;
  if (scenario.command === "wrong-hose")
    return first.value?.state !== "dispatched";
  if (scenario.command === "wrong-station")
    return first.value?.state === "accepted";
  const offer = snapshot.value.stations
    .find((item) => item.stationId === "STATION-01")
    ?.offers.find((item) => item.updatedAt);
  if (scenario.command === "withdraw")
    return !offer || offer.status === "withdrawn";
  if (scenario.command === "expiry") {
    const offsets = { before: -1, at: 0, after: 1 };
    return (
      !offer?.expiresAt ||
      offer.status === "withdrawn" ||
      snapshot.value.timestamp >=
        offer.expiresAt + offsets[scenario.boundary ?? "at"]
    );
  }
  return false;
}
</script>
<template>
  <main class="trace-page">
    <div class="trace-heading">
      <p class="eyebrow">ПРОВЕРКА ПО ТЗ</p>
      <h1>Демонстрация</h1>
      <p>Действия выполняются в локальной сети с разными ключами участников.</p>
    </div>
    <div class="reset-row">
      <p>Для повторения отказов начните сценарий заново.</p>
      <button
        :disabled="busy || !snapshot"
        @click="store.perform({ kind: 'demo', command: 'reset' })"
      >
        Начать заново
      </button>
    </div>
    <div class="scenarios">
      <section
        v-for="scenario in scenarios"
        :key="scenario.command + (scenario.boundary ?? '')"
      >
        <h2>{{ scenario.title }}</h2>
        <p>{{ scenario.detail }}</p>
        <button
          :disabled="disabled(scenario)"
          @click="
            store.perform({
              kind: 'demo',
              command: scenario.command,
              ...(scenario.boundary ? { boundary: scenario.boundary } : {}),
            })
          "
        >
          Выполнить
        </button>
      </section>
    </div>
    <section class="pdf-check">
      <h2>Проверить PDF в приложении</h2>
      <PassportActions batch-id="BATCH-95-001" scenarios />
    </section>
    <ActionResultPanel v-if="result" :result="result" />
  </main>
</template>
<style scoped lang="scss">
@use "@/assets/styles/tokens" as *;
.reset-row {
  display: flex;
  flex-wrap: wrap;
  justify-content: space-between;
  align-items: center;
  gap: 12px;
  margin-bottom: 24px;
  p {
    font-size: 13px;
    color: $muted;
  }
}
.scenarios {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 16px;
}
section {
  padding: 20px;
  background: white;
  border: 1px solid $border;
  border-radius: 12px;
  min-width: 0;
}
h2 {
  font-size: 16px;
}
section > p {
  font-size: 12px;
  color: $muted;
  margin: 10px 0 18px;
}
button {
  font: inherit;
  font-size: 12px;
  background: $accent;
  color: white;
  border: 0;
  padding: 9px 14px;
  border-radius: 6px;
  cursor: pointer;
}
button:disabled {
  opacity: 0.4;
  cursor: default;
}
.pdf-check {
  margin-top: 24px;
}
@media (max-width: $mobile) {
  .scenarios {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}
@media (max-width: $small) {
  .scenarios {
    grid-template-columns: 1fr;
  }
}
</style>
