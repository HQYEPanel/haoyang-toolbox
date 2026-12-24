<script setup lang="ts">
import { computed, ref } from "vue";
import { useI18n } from "vue-i18n";
import { CopyButton } from "@haoyang/ui";
import { buildHtmlTable, parseDelimited } from "@haoyang/text-tools";
import { triggerDownload } from "./imageRuntime";

const { t } = useI18n();

const SAMPLE = [
  "姓名,城市,备注",
  '张三,北京,"喜欢,旅行"',
  '李四,上海,"会写 ""代码"""',
  "王五,广州,普通用户",
].join("\n");

const input = ref(SAMPLE);
const header = ref(true);
const lineBreaks = ref(true);
const caption = ref("");
const className = ref("");

const rows = computed(() => parseDelimited(input.value));
const columns = computed(() => rows.value.reduce((max, row) => Math.max(max, row.length), 0));
const html = computed(() =>
  buildHtmlTable(rows.value, {
    header: header.value,
    lineBreaks: lineBreaks.value,
    caption: caption.value,
    className: className.value,
  }),
);

function loadSample(): void {
  input.value = SAMPLE;
  header.value = true;
  lineBreaks.value = true;
  caption.value = "";
  className.value = "";
}

function clearAll(): void {
  input.value = "";
  caption.value = "";
  className.value = "";
}

function download(): void {
  if (!html.value) return;
  const url = URL.createObjectURL(new Blob([html.value], { type: "text/html;charset=utf-8" }));
  triggerDownload(url, "table.html");
  window.setTimeout(() => URL.revokeObjectURL(url), 2000);
}
</script>

<template>
  <div class="tool-grid">
    <section class="hy-panel">
      <div class="hy-panel__head">
        <h2>{{ t("common.tool.input") }}</h2>
        <div class="hy-panel__actions">
          <button id="table-sample" type="button" class="hy-btn hy-btn--ghost" @click="loadSample">{{ t("common.tool.actions.sample") }}</button>
          <button type="button" class="hy-btn hy-btn--ghost" @click="clearAll">{{ t("common.tool.actions.clear") }}</button>
        </div>
      </div>
      <p class="hy-note">{{ t("tools.html-table.hint") }}</p>
      <div class="hy-field hy-field--plain">
        <label for="table-input">{{ t("tools.html-table.inputLabel") }}</label>
        <textarea
          id="table-input"
          v-model="input"
          class="hy-textarea hy-result--mono"
          rows="11"
          spellcheck="false"
          :placeholder="t('tools.html-table.inputPlaceholder')"
        />
      </div>
      <label class="hy-check tbl-check" for="table-header">
        <input id="table-header" v-model="header" type="checkbox" />
        <span>{{ t("tools.html-table.headerLabel") }}</span>
      </label>
      <label class="hy-check tbl-check" for="table-lb">
        <input id="table-lb" v-model="lineBreaks" type="checkbox" />
        <span>{{ t("tools.html-table.lineBreaksLabel") }}</span>
      </label>
      <div class="hy-form-row">
        <div class="hy-field hy-field--plain">
          <label for="table-caption">{{ t("tools.html-table.captionLabel") }}</label>
          <input
            id="table-caption"
            v-model="caption"
            class="hy-input"
            type="text"
            maxlength="80"
            :placeholder="t('tools.html-table.captionPlaceholder')"
          />
        </div>
        <div class="hy-field hy-field--plain">
          <label for="table-class">{{ t("tools.html-table.classLabel") }}</label>
          <input
            id="table-class"
            v-model="className"
            class="hy-input hy-result--mono"
            type="text"
            maxlength="60"
            spellcheck="false"
            placeholder="data-table"
          />
        </div>
      </div>
      <p class="hy-note">{{ t("tools.html-table.note") }}</p>
    </section>

    <section class="hy-panel">
      <div class="hy-panel__head">
        <h2>{{ t("tools.html-table.previewTitle") }}</h2>
        <div class="hy-panel__actions">
          <span v-if="rows.length" id="table-count" class="hy-note">
            {{ t("tools.html-table.countLabel", { rows: rows.length, cols: columns }) }}
          </span>
          <CopyButton
            :text="html"
            :label="t('common.tool.actions.copy')"
            :copied-label="t('common.tool.actions.copied')"
            :failed-label="t('common.tool.actions.copyFailed')"
            :disabled="!html"
          />
          <button id="table-download" type="button" class="hy-btn hy-btn--ghost" :disabled="!html" @click="download">
            {{ t("tools.html-table.download") }}
          </button>
        </div>
      </div>
      <p v-if="!html" id="table-empty" class="hy-note">{{ t("tools.html-table.empty") }}</p>
      <template v-else>
        <!-- 内容已全部经过 escapeHtmlText 转义，仅保留生成的表格标签 -->
        <div id="table-preview" class="tbl-preview" v-html="html"></div>
        <div class="hy-field hy-field--plain">
          <label for="table-html">{{ t("tools.html-table.codeTitle") }}</label>
          <textarea
            id="table-html"
            class="hy-textarea hy-result--mono"
            rows="8"
            readonly
            spellcheck="false"
            :value="html"
          />
        </div>
      </template>
    </section>
  </div>
</template>

<style scoped>
.tbl-check {
  margin: 6px 0;
}
.tbl-preview {
  margin: 4px 0 12px;
  padding: 12px;
  border: 1px solid var(--hy-border);
  border-radius: 10px;
  overflow: auto;
  background: var(--hy-surface);
}
.tbl-preview :deep(table) {
  border-collapse: collapse;
  width: 100%;
  font-size: 14px;
}
.tbl-preview :deep(th),
.tbl-preview :deep(td) {
  border: 1px solid var(--hy-border);
  padding: 6px 10px;
  text-align: left;
}
.tbl-preview :deep(th) {
  background: rgba(127, 127, 127, 0.1);
  font-weight: 700;
}
.tbl-preview :deep(caption) {
  caption-side: top;
  padding: 4px 0 8px;
  font-weight: 700;
}
</style>
