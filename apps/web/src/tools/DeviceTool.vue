<script setup lang="ts">
import { computed, onMounted, ref } from "vue";
import { useI18n } from "vue-i18n";
import { parseUserAgent } from "@haoyang/dev-tools";

const { t } = useI18n();

interface DeviceSnapshot {
  browser: string;
  os: string;
  language: string;
  timezone: string;
  screen: string;
  viewport: string;
  dpr: string;
  cores: string;
  memory: string;
  touch: string;
  cookies: boolean;
  online: boolean;
}

const snap = ref<DeviceSnapshot | null>(null);

onMounted(() => {
  const ua = parseUserAgent(navigator.userAgent);
  const nav = navigator as Navigator & { deviceMemory?: number };
  snap.value = {
    browser: `${ua.browser} ${ua.version}`.trim(),
    os: ua.os,
    language: navigator.language,
    timezone: Intl.DateTimeFormat().resolvedOptions().timeZone,
    screen: `${screen.width} × ${screen.height}`,
    viewport: `${window.innerWidth} × ${window.innerHeight}`,
    dpr: String(window.devicePixelRatio),
    cores: String(navigator.hardwareConcurrency || "—"),
    memory: nav.deviceMemory ? `${nav.deviceMemory} GB` : "—",
    touch: String(navigator.maxTouchPoints),
    cookies: navigator.cookieEnabled,
    online: navigator.onLine,
  };
});

const rows = computed(() => {
  const s = snap.value;
  if (!s) return [];
  const yesNo = (flag: boolean) => (flag ? t("tools.keycode.yes") : t("tools.keycode.no"));
  return [
    { label: t("tools.device.browser"), value: s.browser },
    { label: t("tools.device.os"), value: s.os },
    { label: t("tools.device.language"), value: s.language },
    { label: t("tools.device.timezone"), value: s.timezone },
    { label: t("tools.device.screen"), value: s.screen },
    { label: t("tools.device.viewport"), value: s.viewport },
    { label: t("tools.device.dpr"), value: s.dpr },
    { label: t("tools.device.cores"), value: s.cores },
    { label: t("tools.device.memory"), value: s.memory },
    { label: t("tools.device.touch"), value: s.touch },
    { label: t("tools.device.cookies"), value: yesNo(s.cookies) },
    { label: t("tools.device.online"), value: yesNo(s.online) },
  ];
});
</script>

<template>
  <div class="tool-stack">
    <section class="hy-panel">
      <div class="hy-panel__head">
        <h2>{{ t("common.tool.output") }}</h2>
      </div>
      <p class="hy-note">{{ t("tools.device.hint") }}</p>
      <dl v-if="rows.length" class="hy-kv">
        <template v-for="row in rows" :key="row.label">
          <dt>{{ row.label }}</dt>
          <dd class="hy-code">{{ row.value }}</dd>
        </template>
      </dl>
      <p v-else class="hy-note">{{ t("tools.device.reading") }}</p>
    </section>
  </div>
</template>
