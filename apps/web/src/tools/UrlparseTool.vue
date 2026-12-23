<script setup lang="ts">
import { computed, ref } from "vue";
import { useI18n } from "vue-i18n";
import { parseUrlParts, type UrlParts } from "@haoyang/file-tools";

const { t } = useI18n();

const input = ref("https://example.com/zh-CN/tools/json?q=hello#top");

const parsed = computed<{ result: UrlParts | null; error: string }>(() => {
  try {
    return { result: parseUrlParts(input.value), error: "" };
  } catch {
    return { result: null, error: t("tools.urlparse.invalid") };
  }
});

const baseRows = computed(() => {
  const p = parsed.value.result;
  if (!p) return [];
  return [
    { label: "href", value: p.href },
    { label: "protocol", value: p.protocol },
    { label: "host", value: p.host },
    { label: "hostname", value: p.hostname },
    { label: "port", value: p.port },
    { label: "pathname", value: p.pathname },
    { label: "search", value: p.search },
    { label: "hash", value: p.hash },
    { label: "origin", value: p.origin },
  ];
});
</script>

<template>
  <div class="tool-grid">
    <section class="hy-panel">
      <div class="hy-panel__head">
        <h2>{{ t("common.tool.input") }}</h2>
      </div>
      <div class="hy-field hy-field--plain">
        <label for="urlparse-input">{{ t("tools.urlparse.input") }}</label>
        <input id="urlparse-input" v-model="input" class="hy-input hy-result--mono" type="text" spellcheck="false" />
      </div>
    </section>

    <section class="hy-panel">
      <div class="hy-panel__head">
        <h2>{{ t("common.tool.output") }}</h2>
      </div>
      <p v-if="parsed.error" class="hy-error" role="alert">{{ parsed.error }}</p>
      <template v-else-if="parsed.result">
        <dl class="hy-kv">
          <template v-for="row in baseRows" :key="row.label">
            <dt>{{ row.label }}</dt>
            <dd class="hy-code">{{ row.value }}</dd>
          </template>
        </dl>
        <div v-if="parsed.result.query.length" class="hy-note">
          <div style="margin-bottom: 6px; font-weight: 600">{{ t("tools.urlparse.query") }}</div>
          <ul style="margin: 0; padding-left: 18px; list-style: disc">
            <li v-for="(q, i) in parsed.result.query" :key="i">{{ q.key }} = {{ q.value }}</li>
          </ul>
        </div>
      </template>
      <p v-else class="hy-note">—</p>
    </section>
  </div>
</template>
