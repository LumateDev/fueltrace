<script setup lang="ts">
import { storeToRefs } from "pinia";
import { useTraceStore } from "@/stores/trace";
import { roleLabels } from "@/modules/trace/formatters";
const store = useTraceStore();
const { snapshot } = storeToRefs(store);
</script>
<template>
  <main class="trace-page">
    <div class="trace-heading">
      <p class="eyebrow">КЛЮЧИ И ПОЛНОМОЧИЯ</p>
      <h1>Участники</h1>
      <p>Отзыв ключа блокирует новые действия от его имени.</p>
    </div>
    <div class="participants">
      <article
        v-for="participant in snapshot?.participants"
        :key="participant.id"
      >
        <div class="participant-heading">
          <p>{{ roleLabels[participant.role] }}</p>
          <span :class="{ inactive: !participant.active }">{{
            participant.active ? "Ключ активен" : "Ключ отозван"
          }}</span>
        </div>
        <h2>{{ participant.name }}</h2>
        <p class="identifier">{{ participant.id }}</p>
        <p v-if="participant.carrierId" class="carrier">
          Перевозчик: {{ participant.carrierId
          }}<span v-if="!participant.carrierActive">
            · доступ перевозчика отозван</span
          >
        </p>
        <details>
          <summary>Адрес ключа</summary>
          <p class="signer">{{ participant.signer }}</p>
        </details>
        <button
          :disabled="
            store.busy ||
            (participant.kind === 'hose' &&
              !participant.active &&
              !participant.carrierActive)
          "
          @click="
            store.perform({
              kind: 'access',
              entity: participant.kind,
              id: participant.id,
              active: !participant.active,
            })
          "
        >
          {{ participant.active ? "Отозвать ключ" : "Восстановить ключ" }}
        </button>
      </article>
    </div>
  </main>
</template>
<style scoped lang="scss">
@use "@/assets/styles/tokens" as *;
.participants {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 18px;
}
article {
  background: white;
  border: 1px solid $border;
  padding: 22px;
  border-radius: 12px;
  min-width: 0;
}
.participant-heading {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 12px;
  font-size: 11px;
  color: $muted;
}
.participant-heading > span {
  color: $accent;
}
.participant-heading > .inactive {
  color: #a13630;
}
h2 {
  font-size: 17px;
  margin: 12px 0 5px;
}
.identifier,
.carrier {
  color: $muted;
  font-size: 12px;
}
details {
  margin-top: 15px;
  font-size: 12px;
}
summary {
  cursor: pointer;
  color: $accent;
}
.signer {
  overflow-wrap: anywhere;
  font-family: ui-monospace, monospace;
  margin-top: 10px;
  font-size: 11px;
}
button {
  font: inherit;
  font-size: 12px;
  padding: 9px 12px;
  border: 1px solid $border;
  background: white;
  color: $accent;
  border-radius: 6px;
  margin-top: 20px;
  cursor: pointer;
}
button:disabled {
  opacity: 0.5;
  cursor: wait;
}
@media (max-width: $mobile) {
  .participants {
    grid-template-columns: 1fr;
  }
}
</style>
