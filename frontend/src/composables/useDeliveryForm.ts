import { onMounted, reactive, ref } from "vue";
import type { NewDeliveryInput, WorkflowOptions } from "../../../shared/api";
import { readWorkflow } from "@/modules/trace/api";
import { useTraceStore } from "@/stores/trace";
export function useDeliveryForm() {
  const store = useTraceStore();
  const options = ref<WorkflowOptions | null>(null);
  const error = ref("");
  const values = reactive<NewDeliveryInput>({
    deliveryId: "",
    batchId: "",
    compartmentId: "",
    hoseId: "",
    stationId: "",
  });
  onMounted(async () => {
    try {
      options.value = await readWorkflow();
    } catch (reason) {
      error.value =
        reason instanceof Error
          ? reason.message
          : "Не удалось загрузить список оборудования.";
    }
  });
  async function submit() {
    if (await store.createDelivery({ ...values })) {
      values.deliveryId = "";
      values.batchId = "";
      values.compartmentId = "";
      values.hoseId = "";
      values.stationId = "";
    }
  }
  return { store, options, error, values, submit };
}
