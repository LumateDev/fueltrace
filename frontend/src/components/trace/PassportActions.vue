<script setup lang="ts">
import { usePassportVerification } from "@/composables/usePassportVerification";
import { passportLabels } from "@/modules/trace/passports";
const props = defineProps<{
  batchId: string;
  fallbackUrl?: string;
  scenarios?: boolean;
}>();
const { busy, status, openUrl, verify } = usePassportVerification(
  props.batchId,
  props.fallbackUrl,
);
</script>
<template>
  <div class="passport-actions">
    <div class="actions">
      <a
        v-if="openUrl"
        :href="openUrl"
        target="_blank"
        rel="noopener"
        class="open-link"
        >Открыть паспорт качества <span aria-hidden="true">↗</span></a
      >
      <button type="button" :disabled="busy" @click="verify('original')">
        {{ busy ? "Проверяем…" : "Сверить паспорт с реестром" }}
      </button>
      <template v-if="scenarios">
        <button type="button" :disabled="busy" @click="verify('altered')">
          Изменённый PDF
        </button>
        <button type="button" :disabled="busy" @click="verify('missing')">
          Отсутствующий PDF
        </button>
      </template>
    </div>
    <p
      v-if="status"
      class="feedback"
      :class="{ failed: status !== 'Verified' }"
      role="status"
    >
      {{ passportLabels[status] }}
    </p>
  </div>
</template>
<style scoped lang="scss">
@use "@/assets/styles/tokens" as *;
.passport-actions {
  margin-top: 18px;
}
.actions {
  display: flex;
  gap: 8px;
  flex-wrap: wrap;
  align-items: center;
}
button,
.open-link {
  font: inherit;
  font-size: 12px;
  color: $accent;
  background: #f5f8f5;
  border: 1px solid $border;
  padding: 8px 10px;
  border-radius: 6px;
  cursor: pointer;
  text-decoration: none;
}
.open-link {
  background: white;
}
button:disabled {
  opacity: 0.5;
  cursor: wait;
}
.feedback {
  font-size: 12px;
  color: $accent;
  margin-top: 10px;
}
.failed {
  color: #a13630;
}
</style>
