<script setup lang="ts">
import { storeToRefs } from "pinia";
import { useTraceStore } from "@/stores/trace";
import DeliveryCard from "@/components/deliveries/DeliveryCard.vue";
import CreateDeliveryForm from "@/components/deliveries/CreateDeliveryForm.vue";
const { snapshot, loading } = storeToRefs(useTraceStore());
</script>
<template>
  <main class="trace-page">
    <div class="trace-heading">
      <p class="eyebrow">ПУТЬ ТОПЛИВА</p>
      <h1>Поставки</h1>
      <p>
        Отгрузка → слив → приёмка. Каждое действие подтверждается своим ключом.
      </p>
    </div>
    <CreateDeliveryForm />
    <p v-if="loading">Читаем поставки…</p>
    <div class="deliveries">
      <DeliveryCard
        v-for="delivery in snapshot?.deliveries"
        :key="delivery.deliveryId"
        :delivery="delivery"
      />
    </div>
  </main>
</template>
<style scoped lang="scss">
@use "@/assets/styles/tokens" as *;
.deliveries {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 20px;
}
@media (max-width: $mobile) {
  .deliveries {
    grid-template-columns: 1fr;
  }
}
</style>
