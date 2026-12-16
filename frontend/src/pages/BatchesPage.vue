<script setup lang="ts">
import { storeToRefs } from "pinia";
import { onMounted } from "vue";
import BatchList from "@/components/batches/BatchList.vue";
import CreateBatchForm from "@/components/batches/CreateBatchForm.vue";
import { useBatchesStore } from "@/stores/batches";

const store = useBatchesStore();
const { batches, loading, error } = storeToRefs(store);
onMounted(() => void store.load());
</script>

<template>
  <main>
    <div class="page-intro">
      <p class="eyebrow">УЧЁТ ТОПЛИВА</p>
      <h1>Партии топлива</h1>
      <p class="description">
        Паспорт качества для каждой партии — в одном месте.
      </p>
    </div>

    <p v-if="loading">Загружаем партии…</p>
    <p v-if="error" role="alert">{{ error }}</p>
    <div class="workspace">
      <BatchList :batches="batches" />
      <CreateBatchForm />
    </div>
  </main>
</template>

<style scoped lang="scss">
@use "@/assets/styles/tokens" as *;

.page-intro {
  padding: 45px 0 36px;
  .eyebrow {
    color: #6a8576;
    font-size: 10px;
    font-weight: 650;
    letter-spacing: 1.5px;
  }
  h1 {
    font-size: 42px;
    font-weight: 600;
    line-height: 1.2;
    letter-spacing: -1.6px;
    margin: 10px 0 12px;
  }
  .description {
    color: $muted;
    font-size: 14px;
  }
}
.workspace {
  display: grid;
  grid-template-columns: minmax(0, 1.15fr) minmax(0, 1fr);
  gap: 36px;
  align-items: start;
}

@media (max-width: $mobile) {
  .page-intro {
    padding: 32px 0 28px;
    h1 {
      font-size: 35px;
      letter-spacing: -1.2px;
    }
    .description {
      font-size: 13px;
    }
  }
  .workspace {
    grid-template-columns: 1fr;
    gap: 28px;
  }
}
@media (max-width: $small) {
  .page-intro h1 {
    font-size: 32px;
  }
}
</style>
