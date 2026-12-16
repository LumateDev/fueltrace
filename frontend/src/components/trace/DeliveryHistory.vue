<script setup lang="ts">
import type { HistoryEvent } from "../../../../shared/api";
import { eventLabels, formatTimestamp } from "@/modules/trace/formatters";
defineProps<{ events: readonly HistoryEvent[] }>();
</script>
<template>
  <details class="history">
    <summary>История подтверждений · {{ events.length }}</summary>
    <ol>
      <li v-for="event in events" :key="event.txHash + event.type">
        <strong>{{
          event.type === "SaleUpdated" && !event.forSale
            ? "Снятие с продажи"
            : eventLabels[event.type]
        }}</strong>
        <time :datetime="new Date(event.timestamp * 1000).toISOString()">{{
          formatTimestamp(event.timestamp)
        }}</time>
        <dl>
          <dt>Подписант</dt>
          <dd>{{ event.signer }}</dd>
          <dt>Транзакция</dt>
          <dd>{{ event.txHash }}</dd>
          <template v-if="event.occurredAt"
            ><dt>Время устройства</dt>
            <dd>{{ formatTimestamp(event.occurredAt) }}</dd></template
          >
        </dl>
      </li>
    </ol>
  </details>
</template>
<style scoped lang="scss">
@use "@/assets/styles/tokens" as *;
.history {
  margin-top: 18px;
  border-top: 1px solid $border;
  padding-top: 14px;
  font-size: 12px;
}
summary {
  cursor: pointer;
  color: $accent;
}
ol {
  list-style: none;
  margin: 18px 0 0;
  padding: 0 0 0 14px;
  border-left: 2px solid #d5e5d9;
}
li {
  margin-bottom: 20px;
}
time {
  display: block;
  color: $muted;
  margin: 4px 0;
}
dl {
  margin: 8px 0 0;
}
dt {
  color: $muted;
}
dd {
  margin: 0 0 5px;
  font-family: ui-monospace, monospace;
  overflow-wrap: anywhere;
  font-size: 11px;
}
</style>
