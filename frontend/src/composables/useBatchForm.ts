import { reactive, ref, useTemplateRef } from "vue";
import { storeToRefs } from "pinia";
import { useBatchesStore } from "@/stores/batches";
import type { CreateBatchInput } from "@/modules/batches/types";

export function useBatchForm() {
  const store = useBatchesStore();
  const { grades } = storeToRefs(store);
  const values = reactive<CreateBatchInput>({
    number: "",
    grade: "",
    passport: null,
  });
  const formElement = useTemplateRef<HTMLFormElement>("formElement");
  const isSubmitting = ref(false);
  const error = ref("");
  const successMessage = ref("");

  function selectPassport(event: Event) {
    values.passport = (event.target as HTMLInputElement).files?.[0] ?? null;
    error.value = "";
    successMessage.value = "";
  }

  async function submit() {
    if (isSubmitting.value) return;
    error.value = "";
    successMessage.value = "";
    isSubmitting.value = true;

    try {
      const result = await store.createBatch({ ...values });
      if (!result.success) {
        error.value = result.message;
        return;
      }
      values.number = "";
      values.grade = "";
      values.passport = null;
      formElement.value?.reset();
      successMessage.value = `Партия ${result.batch.number} создана.`;
    } finally {
      isSubmitting.value = false;
    }
  }

  return {
    values,
    grades,
    formElement,
    isSubmitting,
    error,
    successMessage,
    selectPassport,
    submit,
  };
}
