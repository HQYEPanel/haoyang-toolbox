<script setup lang="ts">
import { computed, ref } from "vue";
import { useI18n } from "vue-i18n";
import { CopyButton } from "@haoyang/ui";
import { JS_ESCAPE_MAX_INPUT, jsEscape, jsUnescape } from "@haoyang/text-tools";

const { t } = useI18n();

const ESCAPE_SAMPLE = "昊炀工具箱 v1.0\nA B? = 100% 你好 😀";
const UNESCAPE_SAMPLE = jsEscape(ESCAPE_SAMPLE);

type Mode = "escape" | "unescape";

const input = ref("");
const mode = ref<Mode>("escape");

const result = computed<{ ok: boolean; text: string }>(() => {
  if (input.value.length === 0) return { ok: false, text: "" };
  if (input.value.length > JS_ESCAPE_MAX_INPUT) return { ok: false, text: "" };
  return { ok: true, text: mode.value === "escape" ? jsEscape(input.value) : jsUnescape(input.value) };
});

const errorText = computed(() => {
  if (result.value.ok) return "";
  if (input.value.length > JS_ESCAPE_MAX_INPUT) return t("tools.escape-encode.errors.tooLarge");
  return t("tools.escape-encode.errors.empty");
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
          <button type="button" class="hy-btn hy-btn--ghost" id="esc-sample" @click="fillSample">
            {{ t("common.tool.actions.sample") }}
          </button>
          <button
            type="button"
            class="hy-btn hy-btn--ghost"
            id="esc-clear"
            :disabled="input === ''"
            @click="input = ''"
          >
            {{ t("common.tool.actions.clear") }}
          </button>
        </div>
      </div>
      <div class="hy-seg" role="group" :aria-label="t('tools.escape-encode.modeLabel')">
        <button
          type="button"
          class="hy-btn"
          id="esc-mode-escape"
          :class="{ 'hy-btn--active': mode === 'escape' }"
          :aria-pressed="mode === 'escape'"
          @click="mode = 'escape'"
        >
          {{ t("tools.escape-encode.modes.escape") }}
        </button>
        <button
          type="button"
          class="hy-btn"
          id="esc-mode-unescape"
          :class="{ 'hy-btn--active': mode === 'unescape' }"
          :aria-pressed="mode === 'unescape'"
          @click="mode = 'unescape'"
        >
          {{ t("tools.escape-encode.modes.unescape") }}
        </button>
      </div>
      <textarea
        v-model="input"
        id="esc-input"
        class="hy-textarea"
        :placeholder="mode === 'escape' ? t('tools.escape-encode.placeholderEscape') : t('tools.escape-encode.placeholderUnescape')"
        :aria-label="t('common.tool.input')"
        spellcheck="false"
      />
    </section>

    <section class="hy-panel">
      <div class="hy-panel__head">
        <h2>{{ t("common.tool.output") }}</h2>
        <div class="hy-panel__actions">
          <span v-if="result.ok" class="esc-len" id="esc-length">
            {{ t("tools.escape-encode.summary", { input: input.length, output: result.text.length }) }}
          </span>
          <button type="button" class="hy-btn hy-btn--ghost" id="esc-swap" :disabled="!result.ok" @click="swap">
            {{ t("tools.escape-encode.swap") }}
          </button>
          <CopyButton
            :text="result.ok ? result.text : ''"
            :label="t('common.tool.actions.copy')"
            :copied-label="t('common.tool.actions.copied')"
            :failed-label="t('common.tool.actions.copyFailed')"
          />
        </div>
      </div>
      <p v-if="errorText" class="hy-error" role="alert" id="esc-error">{{ errorText }}</p>
      <textarea
        v-else
        id="esc-output"
        class="hy-textarea hy-textarea--short esc-output"
        readonly
        spellcheck="false"
        :aria-label="t('common.tool.output')"
        :placeholder="t('tools.escape-encode.outputPlaceholder')"
        :value="result.text"
      />
    </section>
  </div>
</template>

<style scoped>
.esc-len {
  font-size: 0.82rem;
  color: var(--hy-muted);
  white-space: nowrap;
}
.esc-output {
  min-height: 240px;
  word-break: break-all;
}
</style>
