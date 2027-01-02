<script setup lang="ts">
import { computed, ref } from "vue";
import { useI18n } from "vue-i18n";
import { CopyButton } from "@haoyang/ui";
import { escapeJsonText, unescapeJsonText } from "@haoyang/file-tools";

const { t } = useI18n();

const ESCAPE_SAMPLE = '{\n  "name": "昊炀工具箱",\n  "ok": true,\n  "tags": ["JSON", "escape"],\n  "note": "第一行\\n第二行"\n}';
const UNESCAPE_SAMPLE = '"{\\"name\\":\\"昊炀工具箱\\",\\"ok\\":true,\\"note\\":\\"第一行\\\\n第二行\\"}';

type Mode = "escape" | "unescape";

const input = ref("");
const mode = ref<Mode>("escape");

const result = computed(() => (mode.value === "escape" ? escapeJsonText(input.value) : unescapeJsonText(input.value)));
const output = computed(() => (result.value.ok ? result.value.text : ""));

const errorText = computed(() => {
  const err = result.value.error;
  if (!err) return "";
  if (err === "empty") return t("tools.json-escape.errors.empty");
  if (err === "too-large") return t("tools.json-escape.errors.tooLarge");
  return mode.value === "escape"
    ? t("tools.json-escape.errors.invalidJson")
    : t("tools.json-escape.errors.invalidEscape");
});

const isValidJson = computed(() => {
  if (mode.value !== "unescape" || !result.value.ok) return false;
  try {
    JSON.parse(result.value.text);
    return true;
  } catch {
    return false;
  }
});

function fillSample(): void {
  input.value = mode.value === "escape" ? ESCAPE_SAMPLE : UNESCAPE_SAMPLE;
}

function swap(): void {
  if (!result.value.ok) return;
  input.value = result.value.text;
  mode.value = mode.value === "escape" ? "unescape" : "escape";
}
</script>

<template>
  <div class="tool-grid">
    <section class="hy-panel">
      <div class="hy-panel__head">
        <h2>{{ t("common.tool.input") }}</h2>
        <div class="hy-panel__actions">
          <button type="button" class="hy-btn hy-btn--ghost" id="jesc-sample" @click="fillSample">
            {{ t("common.tool.actions.sample") }}
          </button>
          <button
            type="button"
            class="hy-btn hy-btn--ghost"
            id="jesc-clear"
            :disabled="input === ''"
            @click="input = ''"
          >
            {{ t("common.tool.actions.clear") }}
          </button>
        </div>
      </div>
      <div class="hy-seg" role="group" :aria-label="t('tools.json-escape.modeLabel')">
        <button
          type="button"
          class="hy-btn"
          id="jesc-mode-escape"
          :class="{ 'hy-btn--active': mode === 'escape' }"
          :aria-pressed="mode === 'escape'"
          @click="mode = 'escape'"
        >
          {{ t("tools.json-escape.modes.escape") }}
        </button>
        <button
          type="button"
          class="hy-btn"
          id="jesc-mode-unescape"
          :class="{ 'hy-btn--active': mode === 'unescape' }"
          :aria-pressed="mode === 'unescape'"
          @click="mode = 'unescape'"
        >
          {{ t("tools.json-escape.modes.unescape") }}
        </button>
      </div>
      <textarea
        v-model="input"
        id="jesc-input"
        class="hy-textarea"
        :placeholder="mode === 'escape' ? t('tools.json-escape.placeholderEscape') : t('tools.json-escape.placeholderUnescape')"
        :aria-label="t('common.tool.input')"
        spellcheck="false"
      />
    </section>

    <section class="hy-panel">
      <div class="hy-panel__head">
        <h2>{{ t("common.tool.output") }}</h2>
        <div class="hy-panel__actions">
          <span v-if="result.ok" class="jesc-len" id="jesc-length">
            {{ t("tools.json-escape.summary", { input: input.length, output: output.length }) }}
          </span>
          <button type="button" class="hy-btn hy-btn--ghost" id="jesc-swap" :disabled="!result.ok" @click="swap">
            {{ t("tools.json-escape.swap") }}
          </button>
          <CopyButton
            :text="output"
            :label="t('common.tool.actions.copy')"
            :copied-label="t('common.tool.actions.copied')"
            :failed-label="t('common.tool.actions.copyFailed')"
          />
        </div>
      </div>
      <p v-if="errorText" class="hy-error" role="alert" id="jesc-error">{{ errorText }}</p>
      <template v-else>
        <textarea
          id="jesc-output"
          class="hy-textarea hy-textarea--short jesc-output"
          readonly
          spellcheck="false"
          :aria-label="t('common.tool.output')"
          :placeholder="t('tools.json-escape.outputPlaceholder')"
          :value="output"
        />
        <p v-if="isValidJson" class="hy-note" id="jesc-json-note">{{ t("tools.json-escape.validJson") }}</p>
      </template>
    </section>
  </div>
</template>

<style scoped>
.jesc-len {
  font-size: 0.82rem;
  color: var(--hy-muted);
  white-space: nowrap;
}
.jesc-output {
  min-height: 240px;
  word-break: break-all;
}
</style>
