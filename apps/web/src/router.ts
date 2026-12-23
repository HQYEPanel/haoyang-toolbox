import { createRouter, createWebHashHistory } from "vue-router";
import HomeView from "./views/HomeView.vue";

const router = createRouter({
  // hash 路由：静态托管（GitHub Pages / 对象存储）与 Tauri 桌面端都无需服务端重写规则
  history: createWebHashHistory(),
  routes: [
    { path: "/", name: "home", component: HomeView },
    { path: "/tools/:id", name: "tool", component: () => import("./views/ToolView.vue") },
    { path: "/about", name: "about", component: () => import("./views/AboutView.vue") },
    { path: "/:pathMatch(.*)*", redirect: "/" },
  ],
  scrollBehavior: () => ({ top: 0 }),
});

export default router;
