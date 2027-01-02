<script setup lang="ts">
import { computed, ref } from "vue";
import { useI18n } from "vue-i18n";
import { CopyButton } from "@haoyang/ui";
import { highlightJson, type JsonIndent } from "@haoyang/file-tools";

const { t } = useI18n();

const SAMPLE = `{
  "name": "昊炀工具箱",
  "version": 1,
  "tags": ["JSON", "highlight"],
  "meta": { "free": true, "price": null, "ratio": 0.85 }
}`;

const input = ref("");
const indent = ref<JsonIndent>(2);

const result = computed(() => highlightJson(input.value, indent.value));
const isEmpty = computed(() => input.value.trim() === "");
const errorText = computed(() => {
  if (result.value.ok || isEmpty.value) return "";
  if (result.value.error === "too-large") return t("tools.json-color.errors.tooLarge");
  return t("tools.json-color.errors.invalid");
});
const statsText = computed(() => {
  const s = result.value.stats;
  if (!s) return "";
  return t("tools.json-color.stats", {
    lines: s.lines,
    keys: s.keys,
    strings: s.strings,
    numbers: s.numbers,
  });
});
</script>

<template>
  <div class="tool-grid">
    <section class="hy-panel">
      <div class="hy-panel__head">
        <h2>{{ t("common.tool.input") }}</h2>
        <div class="hy-panel__actions">
          <button type="button" class="hy-btn hy-btn--ghost" id="jc-sample" @click="input = SAMPLE">
            {{ t("common.tool.actions.sample") }}
          </button>
          <button
            type="button"
            class="hy-btn hy-btn--ghost"
            id="jc-clear"
            :disabled="input === ''"
            @click="input = ''"
          >
            {{ t("common.tool.actions.clear") }}
          </button>
        </div>
      </div>
      <div class="hy-seg" role="group" :aria-label="t('tools.json-color.indentLabel')">
        <button
          type="button"
          class="hy-btn"
          id="jc-indent-0"
          :class="{ 'hy-btn--active': indent === 0 }"
          :aria-pressed="indent === 0"
          @click="indent = 0"
        >
          {{ t("tools.json-color.indentCompact") }}
        </button>
        <button
          type="button"
          class="hy-btn"
          id="jc-indent-2"
          :class="{ 'hy-btn--active': indent === 2 }"
          :aria-pressed="indent === 2"
          @click="indent = 2"
        >
          {{ t("tools.json-color.indent2") }}
        </button>
        <button
          type="button"
          class="hy-btn"
          id="jc-indent-4"
          :class="{ 'hy-btn--active': indent === 4 }"
          :aria-pressed="indent === 4"
          @click="indent = 4"
        >
          {{ t("tools.json-color.indent4") }}
        </button>
      </div>
      <textarea
        v-model="input"
        id="jc-input"
        class="hy-textarea"
        :placeholder="t('tools.json-color.placeholder')"
        :aria-label="t('common.tool.input')"
        spellcheck="false"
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
        />
      </div>
      <p v-if="isEmpty" class="hy-note" id="jc-empty">{{ t("tools.json-color.empty") }}</p>
      <template v-else-if="errorText">
        <p class="hy-error" role="alert" id="jc-error">{{ errorText }}</p>
        <p v-if="result.message" class="hy-note jc-message" id="jc-message">{{ result.message }}</p>
      </template>
      <template v-else>
        <div class="jc-legend" id="jc-legend">
          <span class="jc-key">{{ t("tools.json-color.legend.key") }}</span>
          <span class="jc-string">{{ t("tools.json-color.legend.string") }}</span>
          <span class="jc-number">{{ t("tools.json-color.legend.number") }}</span>
          <span class="jc-boolean">{{ t("tools.json-color.legend.boolean") }}</span>
          <span class="jc-null">{{ t("tools.json-color.legend.null") }}</span>
        </div>
        <p class="hy-note jc-stats" id="jc-stats">{{ statsText }}</p>
        <div id="jc-output" class="jc-code" role="region" :aria-label="t('common.tool.output')">
          <div v-for="line in result.lines" :key="line.number" class="jc-line">
            <span class="jc-lineno" aria-hidden="true">{{ line.number }}</span>
            <code class="jc-content"><span
              v-for="(token, index) in line.tokens"
              :key="index"
              :class="`jc-${token.kind}`"
            >{{ token.text }}</span></code>
          </div>
        </div>
      </template>
    </section>
  </div>
</template>

<style scoped>
.jc-legend {
  display: flex;
  flex-wrap: wrap;
  gap: 12px;
  margin-bottom: 6px;
  font-family: var(--hy-mono);
  font-size: 0.8rem;
  font-weight: 600;
}
.jc-stats {
  margin-top: 0;
}
.jc-code {
  max-height: 520px;
  overflow: auto;
  padding: 12px 0;
  border: 1px solid var(--hy-border);
  border-radius: 12px;
  background: var(--hy-surface-2);
  font-family: var(--hy-mono);
  font-size: 13px;
  line-height: 1.65;
}
.jc-line {
  display: flex;
  gap: 12px;
  padding: 0 14px;
}
.jc-line:hover {
  background: rgba(127, 127, 127, 0.08);
}
.jc-lineno {
  flex: none;
  width: 2.2em;
  text-align: right;
  color: var(--hy-muted);
  user-select: none;
}
.jc-content {
  white-space: pre;
  font-family: inherit;
  color: var(--hy-text);
}
.jc-key {
  color: #b0235f;
  font-weight: 600;
}
.jc-string {
  color: #1f7a3f;
}
.jc-number {
  color: #1565a8;
}
.jc-boolean {
  color: #c2410c;
  font-weight: 600;
}
.jc-null {
  color: #6d28d9;
  font-weight: 600;
}
.jc-punct {
  color: var(--hy-muted);
}
.jc-plain {
  color: inherit;
}
.jc-message {
  word-break: break-word;
}
</style>
