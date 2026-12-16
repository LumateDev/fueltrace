<script setup lang="ts">
import { RouterView } from "vue-router";
import AppHeader from "@/components/layout/AppHeader.vue";
import AppFooter from "@/components/layout/AppFooter.vue";
import TraceFeedback from "@/components/trace/TraceFeedback.vue";
import { useTracePolling } from "@/composables/useTracePolling";
useTracePolling();
</script>

<template>
  <div class="app-shell">
    <AppHeader />
    <TraceFeedback />
    <RouterView />
    <AppFooter />
  </div>
</template>

<style scoped lang="scss">
@use "@/assets/styles/tokens" as *;

.app-shell {
  max-width: 1080px;
  margin: 0 auto;
  padding: 0 32px;

  @media (max-width: $mobile) {
    max-width: 570px;
    padding: 0 24px;
  }

  @media (max-width: $small) {
    padding: 0 18px;
  }
}
</style>
