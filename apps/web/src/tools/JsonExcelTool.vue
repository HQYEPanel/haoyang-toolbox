<script setup lang="ts">
import { computed, ref } from "vue";
import { useI18n } from "vue-i18n";
import { jsonToExcel, type JsonExcelCell } from "@haoyang/file-tools";
import { triggerDownload } from "./imageRuntime";

const { t } = useI18n();

const SAMPLE = JSON.stringify(
  [
    {
      id: 1,
      name: "昊炀工具箱",
      category: "开发",
      score: 4.8,
      free: true,
      tags: ["json", "excel"],
      meta: { author: "HY", stars: 128 },
    },
    {
      id: 2,
      name: "JSON 树形视图",
      category: "开发",
      score: 4.9,
      free: true,
      tags: ["json"],
      meta: { author: "HY", stars: 96 },
    },
    {
      id: 3,
      name: "文本去重",
      category: "文本",
      score: 4.5,
      free: true,
      tags: [],
      meta: { author: "HY", stars: 54 },
    },
  ],
  null,
  2
);

const PREVIEW_ROWS = 50;

const input = ref("");
const sheetName = ref("Sheet1");
const expandNested = ref(false);

const hasInput = computed(() => input.value.trim() !== "");
const result = computed(() =>
  jsonToExcel(input.value, { sheetName: sheetName.value, expandNested: expandNested.value })
);
const errorText = computed(() => {
  const current = result.value;
  if (current.ok || !hasInput.value || current.error === "empty") return "";
  return t(`tools.json-excel.errors.${current.error}`);
});
const summary = computed(() =>
  result.value.ok
    ? t("tools.json-excel.summary", {
        rows: result.value.table.rows.length,
        cols: result.value.table.columns.length,
      })
    : ""
);
const previewColumns = computed(() => (result.value.ok ? result.value.table.columns : []));
const previewRows = computed(() =>
  result.value.ok ? result.value.table.rows.slice(0, PREVIEW_ROWS) : []
);

function fillSample(): void {
  input.value = SAMPLE;
}

function clearAll(): void {
  input.value = "";
}

function displayCell(value: JsonExcelCell): string {
  if (value === null) return "";
  const text = typeof value === "string" ? value : String(value);
  return text.length > 120 ? `${text.slice(0, 119)}…` : text;
}

function download(): void {
  const current = result.value;
  if (!current.ok) return;
  const base = current.table.sheetName.replace(/[\\/:*?"<>|]/g, "_").slice(0, 60) || "Sheet1";
  const blob = new Blob([current.bytes], {
    type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  });
  const url = URL.createObjectURL(blob);
  triggerDownload(url, `${base}.xlsx`);
  window.setTimeout(() => URL.revokeObjectURL(url), 4000);
}
</script>

<template>
  <div class="tool-stack">
    <section class="hy-panel">
      <div class="hy-panel__head">
        <h2>{{ t("common.tool.input") }}</h2>
        <div class="hy-panel__actions">
          <button id="je-sample" type="button" class="hy-btn hy-btn--ghost" @click="fillSample">
            {{ t("common.tool.actions.sample") }}
          </button>
          <button
            id="je-clear"
            type="button"
            class="hy-btn hy-btn--ghost"
            :disabled="input === ''"
            @click="clearAll"
          >
            {{ t("common.tool.actions.clear") }}
          </button>
        </div>
      </div>
      <textarea
        id="je-input"
        v-model="input"
        class="hy-textarea"
        :placeholder="t('tools.json-excel.placeholder')"
        :aria-label="t('common.tool.input')"
        spellcheck="false"
      />
      <div class="hy-form-row">
        <div class="hy-field hy-field--plain">
          <label for="je-sheet">{{ t("tools.json-excel.sheetName") }}</label>
          <input
            id="je-sheet"
            v-model="sheetName"
            class="hy-input"
            type="text"
            maxlength="31"
            spellcheck="false"
          />
        </div>
        <label class="hy-check" for="je-expand">
          <input id="je-expand" v-model="expandNested" type="checkbox" />
          {{ t("tools.json-excel.expandNested") }}
        </label>
      </div>
      <p class="je-hint">{{ t("tools.json-excel.hint") }}</p>
    </section>

    <section class="hy-panel">
      <div class="hy-panel__head">
        <h2>{{ t("tools.json-excel.preview") }}</h2>
        <div class="hy-panel__actions">
          <span v-if="summary" id="je-summary" class="je-summary">{{ summary }}</span>
          <button
            id="je-download"
            type="button"
            class="hy-btn hy-btn--primary"
            :disabled="!result.ok"
            @click="download"
          >
            {{ t("tools.json-excel.download") }}
          </button>
        </div>
      </div>
      <p v-if="errorText" id="je-error" class="hy-error" role="alert">{{ errorText }}</p>
      <p v-else-if="!hasInput" class="je-hint">{{ t("tools.json-excel.empty") }}</p>
      <template v-else-if="result.ok">
        <div class="je-preview-wrap">
          <table class="hy-table je-table">
            <thead>
              <tr>
                <th v-for="(column, i) in previewColumns" :key="i">{{ column || "—" }}</th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="(row, r) in previewRows" :key="r">
                <td v-for="(cell, c) in row" :key="c">{{ displayCell(cell) }}</td>
              </tr>
            </tbody>
          </table>
        </div>
        <p class="je-hint">{{ t("tools.json-excel.previewNote") }}</p>
      </template>
    </section>
  </div>
</template>

<style scoped>
.je-hint {
  margin: 0;
  font-size: 12.5px;
  line-height: 1.6;
  color: var(--hy-muted);
}

.je-summary {
  align-self: center;
  font-size: 12.5px;
  color: var(--hy-muted);
}

.je-preview-wrap {
  overflow: auto;
  max-height: 440px;
  border: 1px solid var(--hy-border);
  border-radius: var(--hy-radius-sm);
  background: var(--hy-surface);
}

.je-table {
  min-width: 100%;
}

.je-table th {
  position: sticky;
  top: 0;
  z-index: 1;
  background: var(--hy-surface-2);
  white-space: nowrap;
}

.je-table td {
  max-width: 280px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
</style>
