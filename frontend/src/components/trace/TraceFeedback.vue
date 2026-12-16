<script setup lang="ts">
import { storeToRefs } from "pinia";
import { useTraceStore } from "@/stores/trace";
const { error, busy, result } = storeToRefs(useTraceStore());
</script>
<template>
  <div
    v-if="error || busy || result"
    class="trace-feedback"
    :class="{ failed: error }"
    :role="error ? 'alert' : 'status'"
  >
    {{
      error ||
      (busy ? "Подтверждаем действие в локальной сети…" : result?.message)
    }}
  </div>
</template>
<style scoped lang="scss">
.trace-feedback {
  padding: 12px 16px;
  border-radius: 8px;
  background: #eaf3ed;
  color: #315d42;
  margin-top: 20px;
  font-size: 13px;
  overflow-wrap: anywhere;
}
.failed {
  background: #fff1ed;
  color: #a13630;
}
</style>
