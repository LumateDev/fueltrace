<script setup lang="ts">
import type { ActionResult } from "../../../../shared/api";
defineProps<{ result: ActionResult }>();
</script>
<template>
  <section class="result-panel">
    <h2>Результат проверки</h2>
    <div
      v-for="check in result.checks"
      :key="check.label + check.detail"
      class="check"
    >
      <strong>{{ check.label }}</strong>
      <p>{{ check.detail }}</p>
    </div>
    <details
      v-for="transaction in result.transactions"
      :key="transaction.txHash"
    >
      <summary>
        {{ transaction.label }} ·
        {{ transaction.status === 1 ? "Подтверждено" : "Отклонено" }}
      </summary>
      <dl>
        <dt>Квитанция</dt>
        <dd>
          status={{ transaction.status }}, events={{ transaction.events }}
        </dd>
        <dt>Подписант</dt>
        <dd>{{ transaction.signer }}</dd>
        <dt>Транзакция</dt>
        <dd>{{ transaction.txHash }}</dd>
      </dl>
    </details>
  </section>
</template>
<style scoped lang="scss">
@use "@/assets/styles/tokens" as *;
.result-panel {
  padding: 24px;
  border: 1px solid $border;
  border-radius: 12px;
  background: white;
  margin-top: 28px;
}
h2 {
  font-size: 19px;
  margin-bottom: 18px;
}
.check {
  margin-top: 12px;
  color: $accent;
  font-size: 13px;
  p {
    margin-top: 4px;
    color: $muted;
    font-size: 12px;
  }
}
details {
  border-top: 1px solid $border;
  padding-top: 12px;
  margin-top: 14px;
  font-size: 12px;
}
summary {
  cursor: pointer;
}
dl {
  margin-bottom: 0;
}
dt {
  color: $muted;
}
dd {
  margin: 0 0 8px;
  font-family: ui-monospace, monospace;
  overflow-wrap: anywhere;
}
</style>
