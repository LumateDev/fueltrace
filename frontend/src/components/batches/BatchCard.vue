<script setup lang="ts">
import AppIcon from "@/components/ui/AppIcon.vue";
import PassportActions from "@/components/trace/PassportActions.vue";
import { formatFuelGrade } from "@/modules/batches/formatters";
import type { Batch } from "@/modules/batches/types";

defineProps<{ batch: Batch }>();
</script>

<template>
  <article class="batch-card" :aria-label="'Партия ' + batch.number">
    <div class="batch-heading">
      <div>
        <p class="card-label">НОМЕР ПАРТИИ</p>
        <h2>Партия {{ batch.number }}</h2>
      </div>
      <span class="fuel-mark"><AppIcon name="fuel" /></span>
    </div>
    <p class="fuel-grade">Бензин {{ formatFuelGrade(batch.grade) }}</p>
    <PassportActions
      v-if="batch.verificationId"
      :batch-id="batch.verificationId"
      :fallback-url="batch.passportUrl"
    />
    <a
      v-else
      :href="batch.passportUrl"
      target="_blank"
      rel="noopener"
      class="passport-button"
    >
      <AppIcon name="document" />
      Открыть паспорт качества
      <span class="link-arrow" aria-hidden="true">↗</span>
    </a>
  </article>
</template>

<style scoped lang="scss">
@use "@/assets/styles/tokens" as *;

.batch-card {
  background: $surface;
  border: 1px solid $border;
  border-radius: $card-radius;
  padding: 24px;
  box-shadow: 0 3px 6px #19372903;
  min-width: 0;
}
.batch-heading {
  display: flex;
  align-items: start;
  justify-content: space-between;
  gap: 16px;
}
.card-label {
  font-size: 9px;
  font-weight: 650;
  letter-spacing: 1.2px;
  color: #8a9690;
  margin-bottom: 5px;
}
h2 {
  font-size: 16px;
  font-weight: 600;
  letter-spacing: -0.25px;
  overflow-wrap: anywhere;
}
.fuel-mark {
  color: #42705a;
  width: 38px;
  height: 41px;
  background: #f0f5f1;
  display: grid;
  place-items: center;
  border-radius: 10px;
  flex-shrink: 0;
}
.fuel-grade {
  font-size: 24px;
  font-weight: 500;
  letter-spacing: -0.7px;
  margin: 18px 0 9px;
}
.passport-button {
  display: flex;
  align-items: center;
  gap: 8px;
  padding-top: 16px;
  margin-top: 20px;
  border-top: 1px solid $subtle-border;
  font-size: 12px;
  font-weight: 550;
  color: #3e6d55;
  text-decoration: none;
  .app-icon {
    width: 18px;
    height: 18px;
  }
  &:hover {
    color: #153c28;
  }
}
.link-arrow {
  margin-left: auto;
  font-size: 17px;
  color: #8a9c90;
}
@media (max-width: $small) {
  .batch-card {
    padding: 21px;
  }
  h2 {
    font-size: 14px;
  }
  .passport-button {
    font-size: 11px;
  }
}
</style>
