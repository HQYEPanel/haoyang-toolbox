<script setup lang="ts">
import { computed, ref } from "vue";
import { useI18n } from "vue-i18n";
import { parseUserAgent } from "@haoyang/dev-tools";

const { t } = useI18n();

const input = ref(typeof navigator !== "undefined" ? navigator.userAgent : "");

const rows = computed(() => {
  const ua = input.value.trim();
  if (!ua) return [];
  const info = parseUserAgent(ua);
  return [
    { label: t("tools.useragent.browser"), value: info.browser ? `${info.browser} ${info.version}`.trim() : "—" },
    { label: t("tools.useragent.os"), value: info.os || "—" },
    { label: t("tools.useragent.device"), value: info.device || "—" },
  ];
});

function useMine(): void {
  if (typeof navigator !== "undefined") input.value = navigator.userAgent;
}
</script>

<template>
  <div class="tool-grid">
    <section class="hy-panel">
      <div class="hy-panel__head">
        <h2>{{ t("common.tool.input") }}</h2>
        <button type="button" class="hy-btn hy-btn--ghost" @click="useMine">{{ t("tools.useragent.mine") }}</button>
      </div>
      <div class="hy-field hy-field--plain">
        <label for="ua-input">{{ t("tools.useragent.input") }}</label>
        <textarea id="ua-input" v-model="input" class="hy-textarea" rows="6" spellcheck="false" />
      </div>
    </section>

    <section class="hy-panel">
      <div class="hy-panel__head">
        <h2>{{ t("common.tool.output") }}</h2>
      </div>
      <dl v-if="rows.length" class="hy-kv">
        <template v-for="row in rows" :key="row.label">
          <dt>{{ row.label }}</dt>
          <dd class="hy-code">{{ row.value }}</dd>
        </template>
      </dl>
      <p v-else class="hy-note">—</p>
    </section>
  </div>
</template>
