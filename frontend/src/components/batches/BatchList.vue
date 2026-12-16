<script setup lang="ts">
import BatchCard from "./BatchCard.vue";
import type { Batch } from "@/modules/batches/types";

defineProps<{ batches: readonly Batch[] }>();
</script>

<template>
  <section aria-labelledby="batches-title">
    <div class="list-heading">
      <h2 id="batches-title">Список партий</h2>
      <span class="count">{{ batches.length }}</span>
    </div>
    <div class="batch-list">
      <BatchCard v-for="batch in batches" :key="batch.number" :batch="batch" />
    </div>
  </section>
</template>

<style scoped lang="scss">
@use "@/assets/styles/tokens" as *;

.list-heading {
  display: flex;
  align-items: center;
  gap: 9px;
  margin-top: 3px;
  h2 {
    font-size: 16px;
    font-weight: 600;
    letter-spacing: -0.2px;
  }
}
.count {
  background: #e7ede9;
  color: #68806e;
  font-size: 11px;
  line-height: 21px;
  min-width: 23px;
  padding: 0 6px;
  text-align: center;
  border-radius: 6px;
}
.batch-list {
  display: grid;
  gap: 16px;
  margin-top: 20px;
}
@media (max-width: $mobile) {
  .batch-list {
    margin-top: 16px;
  }
}
</style>
