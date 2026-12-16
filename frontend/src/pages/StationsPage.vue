<script setup lang="ts">
import { computed, ref } from "vue";
import { storeToRefs } from "pinia";
import { useTraceStore } from "@/stores/trace";
import { formatFuelGrade } from "@/modules/batches/formatters";
import StationCard from "@/components/stations/StationCard.vue";
const { snapshot, loading } = storeToRefs(useTraceStore());
const query = ref("");
const onlyAvailable = ref(false);
const matches = computed(() => {
  const term = query.value.trim().toUpperCase();
  return (snapshot.value?.stations ?? [])
    .map((station) => ({
      ...station,
      offers: station.offers.filter(
        (offer) =>
          (!onlyAvailable.value || offer.status === "available") &&
          (!term ||
            offer.grade.includes(term) ||
            formatFuelGrade(offer.grade).includes(term) ||
            offer.batches.some((batch) => batch.batchId.includes(term))),
      ),
    }))
    .filter((station) => station.offers.length);
});
</script>
<template>
  <main class="trace-page">
    <div class="trace-heading">
      <p class="eyebrow">ДЛЯ ВОДИТЕЛЯ</p>
      <h1>Найти топливо</h1>
      <p>Наличие, адрес станции и паспорт принятой партии.</p>
    </div>
    <form class="filters" role="search" @submit.prevent>
      <label
        >Марка или партия<input
          v-model="query"
          type="search"
          placeholder="АИ-95 или номер партии"
      /></label>
      <label class="checkbox"
        ><input v-model="onlyAvailable" type="checkbox" />Только в
        наличии</label
      >
    </form>
    <p class="results-count">
      {{ loading ? "Читаем реестры…" : "Найдено АЗС: " + matches.length }}
    </p>
    <div class="stations">
      <StationCard
        v-for="station in matches"
        :key="station.stationId"
        :station="station"
        :inventory="
          snapshot?.stations.find(
            (item) => item.stationId === station.stationId,
          )
        "
      />
    </div>
    <p v-if="snapshot && !matches.length" class="empty">
      Станций с выбранной маркой и статусом пока нет.
    </p>
  </main>
</template>
<style scoped lang="scss">
@use "@/assets/styles/tokens" as *;
.filters {
  display: flex;
  align-items: end;
  gap: 24px;
  flex-wrap: wrap;
  background: white;
  border: 1px solid $border;
  border-radius: 12px;
  padding: 18px;
}
label {
  font-size: 12px;
  color: $muted;
  flex: 1;
  min-width: 200px;
}
input[type="search"] {
  display: block;
  width: 100%;
  min-width: 0;
  margin-top: 7px;
  border: 1px solid $border;
  border-radius: 6px;
  padding: 11px;
  font: inherit;
  color: $ink;
}
.checkbox {
  display: flex;
  gap: 8px;
  align-items: center;
  flex: 0 auto;
  padding-bottom: 10px;
  min-width: 0;
  color: $ink;
}
input[type="checkbox"] {
  accent-color: $accent;
}
.results-count {
  font-size: 12px;
  color: $muted;
  margin: 20px 0 12px;
}
.stations {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 20px;
}
.empty {
  color: $muted;
  padding: 20px 0;
}
@media (max-width: $mobile) {
  .stations {
    grid-template-columns: 1fr;
  }
}
</style>
