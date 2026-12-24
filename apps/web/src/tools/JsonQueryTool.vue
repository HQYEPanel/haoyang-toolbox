<script setup lang="ts">
import { computed, ref } from "vue";
import { useI18n } from "vue-i18n";
import { CopyButton } from "@haoyang/ui";
import { jsonToQuery, queryToJson } from "@haoyang/file-tools";

const { t } = useI18n();

type Mode = "to-query" | "to-json";
const MODES: { value: Mode; labelKey: string }[] = [
  { value: "to-query", labelKey: "tools.json-query.modeToQuery" },
  { value: "to-json", labelKey: "tools.json-query.modeToJson" },
];

const SAMPLE_JSON = [
  "{",
  '  "name": "HAOYANG",',
  '  "tags": ["a", "b"],',
  '  "filter": { "page": 1, "size": 20 }',
  "}",
].join("\n");
const SAMPLE_QUERY = "name=HAOYANG&tags[0]=a&tags[1]=b&filter[page]=1&filter[size]=20";

const mode = ref<Mode>("to-query");
const input = ref("");

const result = computed<{ text: string; error: string }>(() => {
  if (!input.value.trim()) return { text: "", error: "" };
  try {
    return {
      text: mode.value === "to-query" ? jsonToQuery(input.value) : queryToJson(input.value),
      error: "",
    };
  } catch (err) {
    const code = err instanceof Error ? err.message : "";
    return { text: "", error: code === "root" ? t("tools.json-query.errRoot") : t("tools.json-query.errInvalid") };
  }
});

function onMode(event: Event): void {
  mode.value = (event.target as HTMLSelectElement).value as Mode;
  input.value = "";
}

function fillSample(): void {
  input.value = mode.value === "to-query" ? SAMPLE_JSON : SAMPLE_QUERY;
}

function clearAll(): void {
  input.value = "";
}
</script>

<template>
  <div class="tool-grid">
    <section class="hy-panel">
      <div class="hy-panel__head">
        <h2>{{ t("common.tool.input") }}</h2>
        <div class="hy-panel__actions">
          <button type="button" class="hy-btn hy-btn--ghost" @click="fillSample">{{ t("common.tool.actions.sample") }}</button>
          <button type="button" class="hy-btn hy-btn--ghost" @click="clearAll">{{ t("common.tool.actions.clear") }}</button>
        </div>
      </div>
      <p class="hy-note">{{ t("tools.json-query.hint") }}</p>
      <div class="hy-field hy-field--plain">
        <label for="json-query-mode">{{ t("tools.json-query.mode") }}</label>
        <select id="json-query-mode" class="hy-select" :value="mode" @change="onMode">
          <option v-for="item in MODES" :key="item.value" :value="item.value">{{ t(item.labelKey) }}</option>
        </select>
      </div>
      <textarea
        id="json-query-input"
        v-model="input"
        class="hy-textarea hy-result--mono"
        rows="11"
        spellcheck="false"
        :placeholder="t('tools.json-query.placeholder')"
      />
    </section>

    <section class="hy-panel">
      <div class="hy-panel__head">
        <h2>{{ t("common.tool.output") }}</h2>
        <CopyButton
          :text="result.text"
          :label="t('common.tool.actions.copy')"
          :copied-label="t('common.tool.actions.copied')"
          :failed-label="t('common.tool.actions.copyFailed')"
          :disabled="!result.text"
        />
      </div>
      <p v-if="result.error" id="json-query-error" class="hy-error" role="alert">{{ result.error }}</p>
      <textarea
        v-else
        id="json-query-output"
        class="hy-textarea hy-result--mono"
        readonly
        rows="11"
        spellcheck="false"
        :value="result.text"
        :aria-label="t('common.tool.output')"
      />
    </section>
  </div>
</template>
