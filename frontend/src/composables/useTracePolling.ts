import { onMounted, onUnmounted } from "vue";
import { useTraceStore } from "@/stores/trace";
export function useTracePolling() {
  const store = useTraceStore();
  let interval: ReturnType<typeof setInterval> | undefined;
  onMounted(() => {
    void store.refresh();
    interval = setInterval(() => {
      if (!store.busy) void store.refresh();
    }, 3000);
  });
  onUnmounted(() => clearInterval(interval));
}
