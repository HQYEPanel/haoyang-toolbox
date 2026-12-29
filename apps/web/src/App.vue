<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted } from "vue";
import { RouterLink, RouterView, useRoute, useRouter } from "vue-router";
import { useI18n } from "vue-i18n";
import { LOCALE_NATIVE_LABELS } from "@haoyang/locales";
import { LocaleSwitcher } from "@haoyang/ui";
import { currentLocale, setLocale, SUPPORTED_LOCALES, type SupportedLocale } from "./i18n";
import { setupDesktopBridge } from "./desktop";
import { focusSearchInput, setClipboardText } from "./portal";
import UpdateChecker from "./components/UpdateChecker.vue";

const { t } = useI18n();
const route = useRoute();
const router = useRouter();

const locale = computed({
  get: () => currentLocale.value,
  set: (value: string) => setLocale(value as SupportedLocale),
});

const localeOptions = SUPPORTED_LOCALES.map((code) => ({
  value: code,
  label: LOCALE_NATIVE_LABELS[code],
}));

async function focusHomeSearch(): Promise<void> {
  if (route.name !== "home") await router.push("/");
  await nextTick();
  focusSearchInput();
}

function onAppKeydown(event: KeyboardEvent): void {
  if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "k") {
    event.preventDefault();
    void focusHomeSearch();
  }
}

onMounted(() => {
  window.addEventListener("keydown", onAppKeydown);
  // 桌面端：托盘/全局快捷键发出的事件（Web 环境为空操作）
  void setupDesktopBridge({
    onFocusSearch: () => {
      void focusHomeSearch();
    },
    onClipboardText: (text) => {
      setClipboardText(text);
      if (route.name !== "home") void router.push("/");
    },
  });
});

onBeforeUnmount(() => {
  window.removeEventListener("keydown", onAppKeydown);
});
</script>

<template>
  <div class="hy-shell">
    <header class="hy-header">
      <div class="hy-container hy-header__inner">
        <RouterLink class="hy-brand" to="/" :aria-label="t('common.app.name')">
          <span class="hy-brand__mark" aria-hidden="true">昊</span>
          <span class="hy-brand__text">
            <span class="hy-brand__name">{{ t("common.app.name") }}</span>
            <span class="hy-brand__en">{{ t("common.app.englishName") }}</span>
          </span>
        </RouterLink>

        <nav class="hy-nav" :aria-label="t('common.app.name')">
          <RouterLink class="hy-nav__link" :class="{ 'is-active': route.name === 'home' }" to="/">
            {{ t("common.nav.home") }}
          </RouterLink>
          <RouterLink
            class="hy-nav__link"
            :class="{ 'is-active': route.name === 'about' }"
            to="/about"
          >
            {{ t("common.nav.about") }}
          </RouterLink>
        </nav>

        <LocaleSwitcher
          v-model="locale"
          :options="localeOptions"
          :label="t('common.locale.label')"
        />
      </div>
    </header>

    <main class="hy-container">
      <RouterView />
    </main>

    <footer class="hy-footer">
      <div class="hy-container hy-footer__inner">
        <div class="hy-footer__row">
          <span>{{ t("common.footer.license") }}</span>
          <span class="hy-footer__actions">
            <UpdateChecker />
            <span>{{ t("common.footer.note") }}</span>
          </span>
        </div>
        <div class="hy-footer__row">
          <span>{{ t("common.footer.rights") }}</span>
          <span>{{ t("common.app.tagline") }}</span>
        </div>
      </div>
    </footer>
  </div>
</template>
