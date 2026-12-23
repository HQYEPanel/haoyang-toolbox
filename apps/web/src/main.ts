import { createApp } from "vue";
import "@haoyang/ui/styles.css";
import App from "./App.vue";
import { i18n } from "./i18n";
import router from "./router";

createApp(App).use(router).use(i18n).mount("#app");
