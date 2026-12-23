<script setup lang="ts">
import { ref } from "vue";
import { useI18n } from "vue-i18n";
import { CopyButton } from "@haoyang/ui";
import { formatYaml, jsonToYaml, yamlToJson } from "@haoyang/dev-tools";

const { t } = useI18n();

const input = ref("");
const output = ref("");
const error = ref("");

function run(action: "format" | "toJson" | "toYaml"): void {
  try {
    output.value =
      action === "format"
        ? formatYaml(input.value)
        : action === "toJson"
          ? yamlToJson(input.value)
          : jsonToYaml(input.value);
    error.value = "";
  } catch {
    output.value = "";
    error.value = t("tools.yaml-convert.invalid");
  }
}

function fillSample(): void {
  input.value = t("tools.yaml-convert.sample");
  output.value = "";
  error.value = "";
}

function clearAll(): void {
  input.value = "";
  output.value = "";
  error.value = "";
}
</script>

<template>
  <div class="tool-grid">
    <section class="hy-panel">
      <div class="hy-panel__head">
        <h2>{{ t("common.tool.input") }}</h2>
        <div class="hy-panel__actions">
          <button type="button" class="hy-btn hy-btn--ghost" @click="fillSample">
            {{ t("common.tool.actions.sample") }}
          </button>
          <button
            type="button"
            class="hy-btn hy-btn--ghost"
            :disabled="input === '' && output === ''"
            @click="clearAll"
          >
            {{ t("common.tool.actions.clear") }}
          </button>
        </div>
      </div>
      <textarea
        v-model="input"
        class="hy-textarea"
        :placeholder="t('tools.yaml-convert.placeholder')"
        :aria-label="t('common.tool.input')"
        spellcheck="false"
      />
      <div class="hy-seg">
        <button type="button" class="hy-btn hy-btn--primary" :disabled="input === ''" @click="run('format')">
          {{ t("common.tool.actions.format") }}
        </button>
        <button type="button" class="hy-btn hy-btn--primary" :disabled="input === ''" @click="run('toJson')">
          {{ t("tools.yaml-convert.toJson") }}
        </button>
        <button type="button" class="hy-btn hy-btn--primary" :disabled="input === ''" @click="run('toYaml')">
          {{ t("tools.yaml-convert.toYaml") }}
        </button>
      </div>
    </section>

    <section class="hy-panel">
      <div class="hy-panel__head">
        <h2>{{ t("common.tool.output") }}</h2>
        <CopyButton
          :text="output"
          :label="t('common.tool.actions.copy')"
          :copied-label="t('common.tool.actions.copied')"
          :failed-label="t('common.tool.actions.copyFailed')"
          :disabled="output === ''"
        />
      </div>
      <p v-if="error" class="hy-error" role="alert">{{ error }}</p>
      <textarea
        class="hy-textarea"
        :value="output"
        :aria-label="t('common.tool.output')"
        readonly
        spellcheck="false"
      />
    </section>
  </div>
</template>
