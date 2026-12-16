import { computed, onScopeDispose, ref } from "vue";
import { defineStore } from "pinia";
import { getAvailableGrades, getInitialBatches } from "@/modules/batches/data";
import { isPdfFile } from "@/modules/batches/passport";
import { validateBatchDetails } from "@/modules/batches/validation";
import type {
  Batch,
  CreateBatchInput,
  CreateBatchResult,
} from "@/modules/batches/types";

export const useBatchesStore = defineStore("batches", () => {
  const batches = ref<Batch[]>(getInitialBatches());
  const grades = computed(getAvailableGrades);
  const localPassportUrls = new Set<string>();

  async function createBatch(
    input: CreateBatchInput,
  ): Promise<CreateBatchResult> {
    const number = input.number.trim();
    const grade = input.grade;
    const file = input.passport;
    const validationError = validateBatchDetails(
      number,
      grade,
      batches.value,
      grades.value,
    );
    if (validationError) return { success: false, message: validationError };
    if (!file)
      return { success: false, message: "Выберите паспорт в формате PDF." };

    try {
      if (!(await isPdfFile(file))) {
        return { success: false, message: "Выберите паспорт в формате PDF." };
      }
      // A file read is asynchronous; recheck uniqueness before committing the record.
      const currentError = validateBatchDetails(
        number,
        grade,
        batches.value,
        grades.value,
      );
      if (currentError) return { success: false, message: currentError };

      const passportUrl = URL.createObjectURL(file);
      const batch: Batch = { number, grade, passportUrl };
      localPassportUrls.add(passportUrl);
      batches.value.push(batch);
      return { success: true, batch };
    } catch {
      return {
        success: false,
        message: "Не удалось прочитать файл. Выберите PDF ещё раз.",
      };
    }
  }

  onScopeDispose(() => {
    localPassportUrls.forEach((url) => URL.revokeObjectURL(url));
    localPassportUrls.clear();
  });

  return { batches, grades, createBatch };
});
