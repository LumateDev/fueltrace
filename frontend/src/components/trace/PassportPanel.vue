<script setup lang="ts">
import type { PassportView } from "../../../../shared/api";
import PassportActions from "./PassportActions.vue";
import DeliveryHistory from "./DeliveryHistory.vue";
import { passportLabels } from "@/modules/trace/passports";
defineProps<{ batch: PassportView }>();
const numberFormat = new Intl.NumberFormat("ru-RU");
</script>
<template>
  <details class="passport-panel">
    <summary>Партия {{ batch.batchId }} · {{ batch.passportId }}</summary>
    <template v-if="batch.passport">
      <dl>
        <dt>Номер паспорта</dt>
        <dd>{{ batch.passport.number ?? "В PDF" }}</dd>
        <dt>Дата выдачи</dt>
        <dd>{{ batch.passport.issuedOn ?? "В PDF" }}</dd>
        <dt>Изготовитель</dt>
        <dd>{{ batch.passport.manufacturer ?? "В PDF" }}</dd>
      </dl>
      <PassportActions :batch-id="batch.batchId" />
      <div v-if="batch.passport.tests.length" class="table-wrap">
        <table>
          <caption>
            Показатели партии
            {{
              batch.batchId
            }}
          </caption>
          <thead>
            <tr>
              <th>Показатель</th>
              <th>Значение</th>
              <th>Партия</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="test in batch.passport.tests" :key="test.name">
              <td>{{ test.name }}</td>
              <td>{{ numberFormat.format(test.value) }} {{ test.unit }}</td>
              <td>{{ batch.batchId }}</td>
            </tr>
          </tbody>
        </table>
      </div>
    </template>
    <p v-else>
      {{ passportLabels[batch.metadataStatus ?? "MissingMetadata"] }}
    </p>
    <p class="hash">SHA-256: {{ batch.sha256 }}</p>
    <div
      v-for="delivery in batch.deliveries"
      :key="delivery.deliveryId"
      class="delivery"
    >
      <p>
        {{ delivery.deliveryId }} · {{ delivery.truckId }} ·
        {{ delivery.hoseId }}
      </p>
      <DeliveryHistory :events="delivery.history" />
    </div>
  </details>
</template>
<style scoped lang="scss">
@use "@/assets/styles/tokens" as *;
.passport-panel {
  padding: 14px;
  border-radius: 8px;
  border: 1px solid $border;
  margin-top: 12px;
  background: #fcfdfc;
  font-size: 12px;
  min-width: 0;
}
summary {
  cursor: pointer;
  font-weight: 600;
  overflow-wrap: anywhere;
  color: $accent;
}
dl {
  display: grid;
  grid-template-columns: minmax(0, 100px) minmax(0, 1fr);
  gap: 6px 12px;
  margin: 16px 0;
}
dt {
  color: $muted;
}
dd {
  margin: 0;
  overflow-wrap: anywhere;
}
.table-wrap {
  overflow-x: auto;
  margin: 18px 0;
}
table {
  width: 100%;
  border-collapse: collapse;
  table-layout: fixed;
  font-size: 11px;
}
caption {
  text-align: left;
  font-weight: 600;
  margin-bottom: 10px;
}
th,
td {
  text-align: left;
  padding: 8px 4px;
  border-bottom: 1px solid $border;
  vertical-align: top;
  overflow-wrap: anywhere;
}
th:first-child {
  width: 48%;
}
.hash {
  font-size: 10px;
  overflow-wrap: anywhere;
  color: $muted;
}
.delivery {
  margin-top: 15px;
}
</style>
