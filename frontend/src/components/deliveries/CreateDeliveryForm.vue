<script setup lang="ts">
import { useDeliveryForm } from "@/composables/useDeliveryForm";
import { formatFuelGrade } from "@/modules/batches/formatters";
const { store, options, error, values, submit } = useDeliveryForm();
</script>
<template>
  <details class="create-dispatch">
    <summary>Оформить отгрузку</summary>
    <p v-if="error" role="alert">{{ error }}</p>
    <form v-if="options" @submit.prevent="submit">
      <div class="field">
        <label for="dispatch-number">Номер отгрузки</label
        ><input
          id="dispatch-number"
          v-model="values.deliveryId"
          maxlength="31"
          required
          :disabled="store.busy"
          autocomplete="off"
        />
      </div>
      <div class="field">
        <label for="dispatch-batch">Партия</label
        ><select
          id="dispatch-batch"
          v-model="values.batchId"
          required
          :disabled="store.busy"
        >
          <option value="" disabled>Выберите партию</option>
          <option
            v-for="batch in options.batches"
            :key="batch.id"
            :value="batch.id"
          >
            {{ batch.id }} · {{ formatFuelGrade(batch.grade) }}
          </option>
        </select>
      </div>
      <div class="field">
        <label for="dispatch-compartment">Отсек бензовоза</label
        ><select
          id="dispatch-compartment"
          v-model="values.compartmentId"
          required
          :disabled="store.busy"
        >
          <option value="" disabled>Выберите отсек</option>
          <option
            v-for="compartment in options.compartments"
            :key="compartment.id"
            :value="compartment.id"
          >
            {{ compartment.id }}
          </option>
        </select>
      </div>
      <div class="field">
        <label for="dispatch-hose">Сливной рукав</label
        ><select
          id="dispatch-hose"
          v-model="values.hoseId"
          required
          :disabled="store.busy"
        >
          <option value="" disabled>Выберите рукав</option>
          <option v-for="hose in options.hoses" :key="hose.id" :value="hose.id">
            {{ hose.id }}
          </option>
        </select>
      </div>
      <div class="field">
        <label for="dispatch-station">АЗС назначения</label
        ><select
          id="dispatch-station"
          v-model="values.stationId"
          required
          :disabled="store.busy"
        >
          <option value="" disabled>Выберите АЗС</option>
          <option
            v-for="station in options.stations"
            :key="station.id"
            :value="station.id"
          >
            {{ station.name }}
          </option>
        </select>
      </div>
      <button :disabled="store.busy">
        {{ store.busy ? "Подтверждаем…" : "Создать отгрузку" }}
      </button>
    </form>
  </details>
</template>
<style scoped lang="scss">
@use "@/assets/styles/tokens" as *;
.create-dispatch {
  padding: 20px;
  border: 1px solid $border;
  background: white;
  border-radius: 12px;
  margin-bottom: 24px;
}
summary {
  color: $accent;
  font-weight: 600;
  cursor: pointer;
}
form {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 16px;
  margin-top: 20px;
}
.field {
  min-width: 0;
}
label {
  font-size: 12px;
  color: $muted;
}
input,
select {
  width: 100%;
  min-width: 0;
  display: block;
  font: inherit;
  font-size: 14px;
  padding: 11px;
  border: 1px solid $border;
  border-radius: 6px;
  margin-top: 7px;
  color: $ink;
  background: white;
}
button {
  align-self: end;
  min-height: 44px;
  font: inherit;
  font-size: 13px;
  color: white;
  background: $accent;
  border: 0;
  border-radius: 6px;
  padding: 10px;
  cursor: pointer;
}
button:disabled {
  opacity: 0.5;
}
@media (max-width: $small) {
  form {
    grid-template-columns: 1fr;
  }
}
</style>
