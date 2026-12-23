<script setup lang="ts">
import { ref } from "vue";
import { useI18n } from "vue-i18n";
import { CopyButton } from "@haoyang/ui";
import { csvToJson, jsonToCsv } from "@haoyang/dev-tools";

const { t } = useI18n();

const input = ref("");
const output = ref("");
const error = ref("");
const delimiter = ref(",");

function run(direction: "toJson" | "toCsv"): void {
  try {
    output.value =
      direction === "toJson"
        ? csvToJson(input.value, delimiter.value)
        : jsonToCsv(input.value, delimiter.value);
    error.value = "";
  } catch {
    output.value = "";
    error.value = t("tools.csv-json.invalid");
  }
}

function fillSample(): void {
  input.value = t("tools.csv-json.sample");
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
      <div class="hy-field hy-field--plain">
        <label for="csv-json-delimiter">{{ t("tools.csv-json.delimiter") }}</label>
        <select id="csv-json-delimiter" v-model="delimiter" class="hy-select">
          <option value=",">{{ t("tools.csv-json.comma") }}</option>
          <option value=";">{{ t("tools.csv-json.semicolon") }}</option>
          <option :value="'\t'">{{ t("tools.csv-json.tab") }}</option>
        </select>
      </div>
      <textarea
        v-model="input"
        class="hy-textarea"
        :placeholder="t('tools.csv-json.placeholder')"
        :aria-label="t('common.tool.input')"
        spellcheck="false"
      />
    </section>

    <section class="hy-panel">
      <div class="hy-panel__head">
        <h2>{{ t("common.tool.output") }}</h2>
        <div class="hy-panel__actions">
          <button type="button" class="hy-btn hy-btn--primary" :disabled="input === ''" @click="run('toJson')">
            {{ t("tools.csv-json.toJson") }}
          </button>
          <button type="button" class="hy-btn hy-btn--primary" :disabled="input === ''" @click="run('toCsv')">
            {{ t("tools.csv-json.toCsv") }}
          </button>
          <CopyButton
            :text="output"
            :label="t('common.tool.actions.copy')"
            :copied-label="t('common.tool.actions.copied')"
            :failed-label="t('common.tool.actions.copyFailed')"
            :disabled="output === ''"
          />
        </div>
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
