<script setup lang="ts">
import { computed, ref } from "vue";
import { useI18n } from "vue-i18n";
import { CopyButton } from "@haoyang/ui";
import {
  extractTemplateVariables,
  generateBatch,
  parseBatchVariables,
} from "@haoyang/text-tools";
import { triggerDownload } from "./imageRuntime";

const { t } = useI18n();

const SAMPLE_TEMPLATE = "{序号}. {问候}，{姓名}！欢迎来到昊炀工具箱。";
const SAMPLE_VARS = "问候=你好,您好,嗨\n姓名=张三,李四,王五";
const PAD_OPTIONS = [0, 2, 3, 4];

const template = ref(SAMPLE_TEMPLATE);
const varsInput = ref(SAMPLE_VARS);
const start = ref<string | number>(1);
const pad = ref(2);

const parsed = computed(() => parseBatchVariables(varsInput.value));

const generated = computed<{ lines: string[]; error: string }>(() => {
  if (!template.value.trim()) return { lines: [], error: "" };
  const startText = String(start.value ?? "").trim();
  const startValue = startText === "" ? undefined : Number(startText);
  try {
    return {
      lines: generateBatch(template.value, parsed.value.variables, {
        start: startValue,
        pad: Number(pad.value),
      }),
      error: "",
    };
  } catch {
    return { lines: [], error: t("tools.text-batch.tooLarge") };
  }
});

const output = computed(() => (template.value.trim() ? generated.value.lines.join("\n") : ""));

const missing = computed(() => {
  const defined = new Set(parsed.value.variables.map((item) => item.name));
  defined.add("序号");
  return extractTemplateVariables(template.value).filter((name) => !defined.has(name));
});

function loadSample(): void {
  template.value = SAMPLE_TEMPLATE;
  varsInput.value = SAMPLE_VARS;
  start.value = 1;
  pad.value = 2;
}

function clearAll(): void {
  template.value = "";
  varsInput.value = "";
}

function download(): void {
  if (!output.value) return;
  const url = URL.createObjectURL(new Blob([output.value], { type: "text/plain;charset=utf-8" }));
  triggerDownload(url, "text-batch.txt");
  window.setTimeout(() => URL.revokeObjectURL(url), 2000);
}
</script>

<template>
  <div class="tool-grid">
    <section class="hy-panel">
      <div class="hy-panel__head">
        <h2>{{ t("common.tool.input") }}</h2>
        <div class="hy-panel__actions">
          <button id="batch-sample" type="button" class="hy-btn hy-btn--ghost" @click="loadSample">{{ t("common.tool.actions.sample") }}</button>
          <button type="button" class="hy-btn hy-btn--ghost" @click="clearAll">{{ t("common.tool.actions.clear") }}</button>
        </div>
      </div>
      <p class="hy-note">{{ t("tools.text-batch.hint") }}</p>
      <div class="hy-field hy-field--plain">
        <label for="batch-template">{{ t("tools.text-batch.templateLabel") }}</label>
        <textarea
          id="batch-template"
          v-model="template"
          class="hy-textarea hy-result--mono"
          rows="4"
          spellcheck="false"
          :placeholder="t('tools.text-batch.templatePlaceholder')"
        />
      </div>
      <div class="hy-field hy-field--plain">
        <label for="batch-vars">{{ t("tools.text-batch.varsLabel") }}</label>
        <textarea
          id="batch-vars"
          v-model="varsInput"
          class="hy-textarea hy-result--mono"
          rows="6"
          spellcheck="false"
          :placeholder="t('tools.text-batch.varsPlaceholder')"
        />
      </div>
      <p class="hy-note">{{ t("tools.text-batch.varsHint") }}</p>
      <div class="hy-form-row">
        <div class="hy-field hy-field--plain">
          <label for="batch-start">{{ t("tools.text-batch.startLabel") }}</label>
          <input id="batch-start" v-model="start" class="hy-input" type="number" min="0" step="1" inputmode="numeric" />
        </div>
        <div class="hy-field hy-field--plain">
          <label for="batch-pad">{{ t("tools.text-batch.padLabel") }}</label>
          <select id="batch-pad" v-model="pad" class="hy-select">
            <option v-for="n in PAD_OPTIONS" :key="n" :value="n">
              {{ n === 0 ? t("tools.text-batch.padNone") : t("tools.text-batch.padOption", { n }) }}
            </option>
          </select>
        </div>
      </div>
      <p v-if="parsed.errors.length" id="batch-errors" class="hy-note">{{ t("tools.text-batch.parseErrors", { lines: parsed.errors.join(" · ") }) }}</p>
      <p v-if="missing.length" id="batch-missing" class="hy-note">{{ t("tools.text-batch.missing", { names: missing.join(", ") }) }}</p>
    </section>

    <section class="hy-panel">
      <div class="hy-panel__head">
        <h2>{{ t("common.tool.output") }}</h2>
        <div class="hy-panel__actions">
          <span id="batch-count" class="hy-note">{{ t("tools.text-batch.countLabel", { n: generated.lines.length }) }}</span>
          <CopyButton
            :text="output"
            :label="t('common.tool.actions.copy')"
            :copied-label="t('common.tool.actions.copied')"
            :failed-label="t('common.tool.actions.copyFailed')"
            :disabled="!output"
          />
          <button id="batch-download" type="button" class="hy-btn hy-btn--ghost" :disabled="!output" @click="download">
            {{ t("tools.text-batch.download") }}
          </button>
        </div>
      </div>
      <p v-if="generated.error" id="batch-too-large" class="hy-error" role="alert">{{ generated.error }}</p>
      <p v-else-if="!output" id="batch-empty" class="hy-note">{{ t("tools.text-batch.empty") }}</p>
      <textarea
        v-else
        id="batch-output"
        class="hy-textarea hy-result--mono"
        rows="16"
        readonly
        spellcheck="false"
        :value="output"
        :aria-label="t('common.tool.output')"
      />
      <p class="hy-note">{{ t("tools.text-batch.note") }}</p>
    </section>
  </div>
</template>
