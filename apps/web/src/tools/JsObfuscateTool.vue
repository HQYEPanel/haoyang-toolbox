<script setup lang="ts">
import { computed, ref } from "vue";
import { useI18n } from "vue-i18n";
import { CopyButton } from "@haoyang/ui";
import {
  JSFUCK_MAX_INPUT,
  JS_OBFUSCATE_MAX_INPUT,
  obfuscateJs,
  type JsObfuscateMode,
} from "@haoyang/dev-tools";

const { t } = useI18n();

const SAMPLE =
  'function fib(n){if(n<2)return n;return fib(n-1)+fib(n-2)}\nconsole.log("fib(10) =", fib(10));';

const input = ref("");
const mode = ref<JsObfuscateMode>("jsfuck");
const wrapWithEval = ref(true);
const runInParentScope = ref(false);

const result = computed(() =>
  obfuscateJs(input.value, {
    mode: mode.value,
    wrapWithEval: wrapWithEval.value,
    runInParentScope: runInParentScope.value,
  })
);
const output = computed(() => (result.value.ok ? result.value.text : ""));
const limit = computed(() => (mode.value === "jsfuck" ? JSFUCK_MAX_INPUT : JS_OBFUSCATE_MAX_INPUT));

const errorText = computed(() => {
  const err = result.value.error;
  if (!err) return "";
  if (err === "empty") return t("tools.js-obfuscate.errors.empty");
  if (err === "too-large") return t("tools.js-obfuscate.errors.tooLarge", { limit: limit.value });
  if (err === "failed") return t("tools.js-obfuscate.errors.failed");
  return "";
});

function closeWrapNote(): boolean {
  return mode.value !== "jsfuck" || wrapWithEval.value;
}
</script>

<template>
  <div class="tool-grid">
    <section class="hy-panel">
      <div class="hy-panel__head">
        <h2>{{ t("common.tool.input") }}</h2>
        <div class="hy-panel__actions">
          <button type="button" class="hy-btn hy-btn--ghost" id="jo-sample" @click="input = SAMPLE">
            {{ t("common.tool.actions.sample") }}
          </button>
          <button
            type="button"
            class="hy-btn hy-btn--ghost"
            id="jo-clear"
            :disabled="input === ''"
            @click="input = ''"
          >
            {{ t("common.tool.actions.clear") }}
          </button>
        </div>
      </div>
      <textarea
        v-model="input"
        id="jo-input"
        class="hy-textarea"
        :placeholder="t('tools.js-obfuscate.placeholder')"
        :aria-label="t('common.tool.input')"
        spellcheck="false"
      />
      <div class="hy-seg" role="group" :aria-label="t('tools.js-obfuscate.modeLabel')">
        <button
          type="button"
          class="hy-btn"
          id="jo-mode-jsfuck"
          :class="{ 'hy-btn--active': mode === 'jsfuck' }"
          :aria-pressed="mode === 'jsfuck'"
          @click="mode = 'jsfuck'"
        >
          {{ t("tools.js-obfuscate.modes.jsfuck") }}
        </button>
        <button
          type="button"
          class="hy-btn"
          id="jo-mode-base64"
          :class="{ 'hy-btn--active': mode === 'base64' }"
          :aria-pressed="mode === 'base64'"
          @click="mode = 'base64'"
        >
          {{ t("tools.js-obfuscate.modes.base64") }}
        </button>
        <button
          type="button"
          class="hy-btn"
          id="jo-mode-hex"
          :class="{ 'hy-btn--active': mode === 'hex' }"
          :aria-pressed="mode === 'hex'"
          @click="mode = 'hex'"
        >
          {{ t("tools.js-obfuscate.modes.hex") }}
        </button>
        <button
          type="button"
          class="hy-btn"
          id="jo-mode-aaencode"
          :class="{ 'hy-btn--active': mode === 'aaencode' }"
          :aria-pressed="mode === 'aaencode'"
          @click="mode = 'aaencode'"
        >
          {{ t("tools.js-obfuscate.modes.aaencode") }}
        </button>
        <button
          type="button"
          class="hy-btn"
          id="jo-mode-jjencode"
          :class="{ 'hy-btn--active': mode === 'jjencode' }"
          :aria-pressed="mode === 'jjencode'"
          @click="mode = 'jjencode'"
        >
          {{ t("tools.js-obfuscate.modes.jjencode") }}
        </button>
      </div>
      <div v-if="mode === 'jsfuck'" class="jo-options">
        <label class="jo-check" for="jo-wrap">
          <input id="jo-wrap" v-model="wrapWithEval" type="checkbox" />
          <span>{{ t("tools.js-obfuscate.wrapEval") }}</span>
        </label>
        <label class="jo-check" :class="{ 'is-disabled': !wrapWithEval }" for="jo-parent">
          <input id="jo-parent" v-model="runInParentScope" type="checkbox" :disabled="!wrapWithEval" />
          <span>{{ t("tools.js-obfuscate.parentScope") }}</span>
        </label>
      </div>
      <p v-if="!closeWrapNote()" class="hy-note" id="jo-wrap-note">
        {{ t("tools.js-obfuscate.wrapNote") }}
      </p>
    </section>

    <section class="hy-panel">
      <div class="hy-panel__head">
        <h2>{{ t("common.tool.output") }}</h2>
        <div class="hy-panel__actions">
          <span v-if="result.ok" class="jo-len" id="jo-length">
            {{ t("tools.js-obfuscate.summary", { input: input.length, output: result.length ?? output.length }) }}
          </span>
          <CopyButton
            :text="output"
            :label="t('common.tool.actions.copy')"
            :copied-label="t('common.tool.actions.copied')"
            :failed-label="t('common.tool.actions.copyFailed')"
          />
        </div>
      </div>
      <p v-if="errorText" class="hy-error" role="alert" id="jo-error">{{ errorText }}</p>
      <textarea
        v-else
        id="jo-output"
        class="hy-textarea hy-textarea--short jo-output"
        readonly
        spellcheck="false"
        :aria-label="t('common.tool.output')"
        :placeholder="t('tools.js-obfuscate.outputPlaceholder')"
        :value="output"
      />
      <p v-if="result.ok && mode === 'jsfuck'" class="hy-note">{{ t("tools.js-obfuscate.note") }}</p>
    </section>
  </div>
</template>

<style scoped>
.hy-seg {
  flex-wrap: wrap;
}
.jo-options {
  display: flex;
  flex-wrap: wrap;
  gap: 14px 22px;
  margin-top: 12px;
}
.jo-check {
  display: inline-flex;
  align-items: center;
  gap: 7px;
  font-size: 0.9rem;
  color: var(--hy-muted);
  cursor: pointer;
}
.jo-check.is-disabled {
  opacity: 0.5;
  cursor: not-allowed;
}
.jo-check input {
  width: 16px;
  height: 16px;
  accent-color: var(--hy-accent);
}
.jo-len {
  font-size: 0.82rem;
  color: var(--hy-muted);
  white-space: nowrap;
}
.jo-output {
  min-height: 260px;
  word-break: break-all;
}
</style>
