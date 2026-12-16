import { computed, onUnmounted, ref } from "vue";
import type { PassportStatus } from "../../../shared/api";
import { getPassportStatus } from "@/modules/trace/passports";
export function usePassportVerification(batchId: string, fallbackUrl?: string) {
  const busy = ref(false);
  const status = ref<PassportStatus | null>(null);
  const verifiedUrl = ref<string | null>(null);
  const openUrl = computed(() =>
    status.value && status.value !== "Verified"
      ? null
      : (verifiedUrl.value ?? fallbackUrl),
  );
  function release() {
    if (verifiedUrl.value) URL.revokeObjectURL(verifiedUrl.value);
    verifiedUrl.value = null;
  }
  async function verify(
    variant: "original" | "altered" | "missing" = "original",
  ) {
    if (busy.value) return;
    busy.value = true;
    status.value = null;
    release();
    try {
      const response = await fetch(
        `/api/passports/${encodeURIComponent(batchId)}/${variant}`,
        { signal: AbortSignal.timeout(10000) },
      );
      if (!response.ok) status.value = getPassportStatus(await response.json());
      else {
        verifiedUrl.value = URL.createObjectURL(await response.blob());
        status.value = "Verified";
      }
    } catch {
      status.value = "ChainUnavailable";
    } finally {
      busy.value = false;
    }
  }
  onUnmounted(release);
  return { busy, status, openUrl, verify };
}
