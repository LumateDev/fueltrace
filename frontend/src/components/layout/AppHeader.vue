<script setup lang="ts">
import { RouterLink } from "vue-router";
</script>

<template>
  <header class="page-header">
    <div class="brand">
      <span class="brand-mark" aria-hidden="true">F</span>FuelTrace
    </div>
    <span class="demo-badge"
      ><span aria-hidden="true"></span>Учебный проект</span
    >
  </header>
  <nav class="main-nav" aria-label="Разделы">
    <RouterLink to="/">Партии</RouterLink
    ><RouterLink to="/stations">АЗС</RouterLink
    ><RouterLink to="/deliveries">Поставки</RouterLink
    ><RouterLink to="/participants">Участники</RouterLink
    ><RouterLink to="/demo">Демонстрация</RouterLink>
  </nav>
</template>

<style scoped lang="scss">
@use "@/assets/styles/tokens" as *;

.page-header {
  height: 96px;
  display: flex;
  align-items: center;
  justify-content: space-between;
  border-bottom: 1px solid $divider;
}
.brand {
  display: flex;
  align-items: center;
  gap: 10px;
  font-size: 19px;
  font-weight: 650;
  letter-spacing: -0.7px;
}
.brand-mark {
  width: 31px;
  height: 34px;
  display: grid;
  place-items: center;
  background: $accent;
  color: white;
  border-radius: 9px;
  font-size: 21px;
  font-weight: 500;
}
.demo-badge {
  display: flex;
  align-items: center;
  gap: 7px;
  font-size: 12px;
  color: #74857c;
  > span {
    width: 6px;
    height: 6px;
    border-radius: 50%;
    background: #7a9a88;
  }
}
@media (max-width: $mobile) {
  .page-header {
    height: 76px;
  }
}
@media (max-width: $small) {
  .brand {
    font-size: 18px;
  }
  .demo-badge {
    font-size: 10px;
  }
}
.main-nav {
  display: flex;
  gap: 22px;
  border-bottom: 1px solid $divider;
  overflow-x: auto;
  a {
    padding: 15px 0 13px;
    white-space: nowrap;
    text-decoration: none;
    color: #7a8781;
    font-size: 13px;
    border-bottom: 2px solid transparent;
  }
  .router-link-exact-active {
    color: $accent;
    border-bottom-color: $accent;
  }
}
@media (max-width: $small) {
  .main-nav {
    gap: 16px;
    a {
      font-size: 12px;
    }
  }
}
</style>
