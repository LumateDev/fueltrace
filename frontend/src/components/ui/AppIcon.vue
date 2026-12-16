<script setup lang="ts">
defineProps<{ name: "fuel" | "document" }>();
</script>

<template>
  <svg
    class="app-icon"
    width="22"
    height="22"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    stroke-width="1.6"
    stroke-linecap="round"
    stroke-linejoin="round"
    aria-hidden="true"
    focusable="false"
  >
    <template v-if="name === 'fuel'">
      <path d="M12 3C10 6 5 10 5 14a7 7 0 0 0 14 0c0-4-5-8-7-11Z" />
      <path d="M9 15a3 3 0 0 0 3 3" />
    </template>
    <path v-else d="M14 3H5v18h14V8Z M14 3v6h5 M8 13h8 M8 17h5" />
  </svg>
</template>

<style scoped lang="scss">
.app-icon {
  flex-shrink: 0;
}
</style>
