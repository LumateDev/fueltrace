import { createRouter, createWebHistory } from "vue-router";
export const router = createRouter({
  history: createWebHistory(import.meta.env.BASE_URL),
  routes: [
    {
      path: "/",
      name: "batches",
      component: () => import("@/pages/BatchesPage.vue"),
    },
    {
      path: "/stations",
      name: "stations",
      component: () => import("@/pages/StationsPage.vue"),
    },
    {
      path: "/deliveries",
      name: "deliveries",
      component: () => import("@/pages/DeliveriesPage.vue"),
    },
    {
      path: "/participants",
      name: "participants",
      component: () => import("@/pages/ParticipantsPage.vue"),
    },
    {
      path: "/demo",
      name: "demo",
      component: () => import("@/pages/DemoPage.vue"),
    },
  ],
});
