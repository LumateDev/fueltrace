import { computed, ref } from "vue";
import { defineStore } from "pinia";
import { getAvailableGrades } from "@/modules/batches/data";
import { listBatches, registerBatch } from "@/modules/batches/api";
import { isPdfFile } from "@/modules/batches/passport";
import { validateBatchDetails } from "@/modules/batches/validation";
import type {
  Batch,
  CreateBatchInput,
  CreateBatchResult,
} from "@/modules/batches/types";
import { useTraceStore } from "./trace";

export const useBatchesStore = defineStore("batches", () => {
  const batches = ref<Batch[]>([]);
  const grades = computed(getAvailableGrades);
  const loading = ref(false);
  const error = ref("");
  async function load() {
    loading.value = true;
    error.value = "";
    try {
      batches.value = await listBatches();
    } catch (reason) {
      error.value =
        reason instanceof Error
          ? reason.message
          : "Не удалось загрузить партии.";
    } finally {
      loading.value = false;
    }
  }
  async function createBatch(
    input: CreateBatchInput,
  ): Promise<CreateBatchResult> {
    const number = input.number.trim();
    const validation = validateBatchDetails(
      number,
      input.grade,
      batches.value,
      grades.value,
    );
    if (validation) return { success: false, message: validation };
    if (!input.passport)
      return { success: false, message: "Выберите паспорт в формате PDF." };
    try {
      if (!(await isPdfFile(input.passport)))
        return { success: false, message: "Выберите паспорт в формате PDF." };
      const batch = await registerBatch(number, input.grade, input.passport);
      batches.value.push(batch);
      await useTraceStore().refresh();
      return { success: true, batch };
    } catch (error) {
      return {
        success: false,
        message:
          error instanceof Error
            ? error.message
            : "Не удалось зарегистрировать партию.",
      };
    }
  }
  return { batches, grades, loading, error, load, createBatch };
});
