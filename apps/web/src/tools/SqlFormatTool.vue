<script setup lang="ts">
import { ref } from "vue";
import { useI18n } from "vue-i18n";
import { CopyButton } from "@haoyang/ui";
import { SQL_DIALECTS, formatSql, type SqlDialect } from "@haoyang/dev-tools";

const { t } = useI18n();

const input = ref("");
const output = ref("");
const error = ref("");
const dialect = ref<SqlDialect>("sql");

function run(): void {
  try {
    output.value = formatSql(input.value, dialect.value);
    error.value = "";
  } catch {
    output.value = "";
    error.value = t("tools.sql-format.invalid");
  }
}

function fillSample(): void {
  input.value = t("tools.sql-format.sample");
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
        <label for="sql-dialect">{{ t("tools.sql-format.dialect") }}</label>
        <select id="sql-dialect" v-model="dialect" class="hy-select">
          <option v-for="item in SQL_DIALECTS" :key="item" :value="item">
            {{ t(`tools.sql-format.${item}`) }}
          </option>
        </select>
      </div>
      <textarea
        v-model="input"
        class="hy-textarea"
        :placeholder="t('tools.sql-format.placeholder')"
        :aria-label="t('common.tool.input')"
        spellcheck="false"
      />
    </section>

    <section class="hy-panel">
      <div class="hy-panel__head">
        <h2>{{ t("common.tool.output") }}</h2>
        <div class="hy-panel__actions">
          <button type="button" class="hy-btn hy-btn--primary" :disabled="input === ''" @click="run">
            {{ t("common.tool.actions.format") }}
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
