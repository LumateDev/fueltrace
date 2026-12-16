import { computed, ref, shallowRef } from "vue";
import { defineStore } from "pinia";
import type {
  ActionResult,
  TraceAction,
  TraceSnapshot,
} from "../../../shared/api";
import {
  executeAction,
  readTrace,
  createDelivery as postDelivery,
} from "@/modules/trace/api";
export const useTraceStore = defineStore("trace", () => {
  const snapshot = shallowRef<TraceSnapshot | null>(null);
  const loading = ref(false);
  const busy = ref(false);
  const connectionError = ref("");
  const actionError = ref("");
  const result = shallowRef<ActionResult | null>(null);
  const error = computed(() => actionError.value || connectionError.value);
  let refreshTask: Promise<void> | null = null;
  function refresh(): Promise<void> {
    if (refreshTask) return refreshTask;
    loading.value = !snapshot.value;
    refreshTask = (async () => {
      try {
        snapshot.value = await readTrace();
        connectionError.value = "";
      } catch (error) {
        snapshot.value = null;
        connectionError.value =
          error instanceof Error ? error.message : "Локальная сеть недоступна.";
      } finally {
        loading.value = false;
        refreshTask = null;
      }
    })();
    return refreshTask;
  }
  async function run(action: () => Promise<ActionResult>): Promise<boolean> {
    if (busy.value) return false;
    busy.value = true;
    actionError.value = "";
    result.value = null;
    try {
      result.value = await action();
      if (refreshTask) await refreshTask;
      await refresh();
      return true;
    } catch (error) {
      actionError.value =
        error instanceof Error ? error.message : "Действие не выполнено.";
      await refresh();
      return false;
    } finally {
      busy.value = false;
    }
  }
  const perform = (action: TraceAction) => run(() => executeAction(action));
  const createDelivery = (
    input: import("../../../shared/api").NewDeliveryInput,
  ) => run(() => postDelivery(input));
  return {
    snapshot,
    loading,
    busy,
    result,
    error,
    refresh,
    perform,
    createDelivery,
  };
});
