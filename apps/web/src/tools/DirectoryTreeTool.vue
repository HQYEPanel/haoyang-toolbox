<script setup lang="ts">
import { computed, ref } from "vue";
import { useI18n } from "vue-i18n";
import { CopyButton } from "@haoyang/ui";
import {
  buildDirectoryTree,
  renderTreeMarkdown,
  renderTreeText,
  type DirectoryTreeResult,
  type TreeStyle,
} from "@haoyang/file-tools";
import { triggerDownload } from "./imageRuntime";

const { t } = useI18n();

const SAMPLE = [
  "# 每行一个路径，支持 / 或 \\ 分隔；行尾加 / 表示空目录",
  "src/index.ts",
  "src/components/Button.vue",
  "src/components/Modal.vue",
  "src/utils/format.ts",
  "docs/",
  "README.md",
  "package.json",
].join("\n");

const input = ref(SAMPLE);
const rootName = ref("project");
const style = ref<TreeStyle>("box");
const format = ref<"tree" | "markdown">("tree");

const result = computed<{ data: DirectoryTreeResult | null; error: string }>(() => {
  if (!input.value.trim()) return { data: null, error: "" };
  try {
    return { data: buildDirectoryTree(input.value), error: "" };
  } catch {
    return { data: null, error: t("tools.directory-tree.tooLarge") };
  }
});

const output = computed(() => {
  const data = result.value.data;
  if (!data) return "";
  const name = rootName.value.trim();
  return format.value === "tree"
    ? renderTreeText(data.root, { rootName: name, style: style.value })
    : renderTreeMarkdown(data.root, { rootName: name });
});

const statsText = computed(() => {
  const data = result.value.data;
  if (!data) return "";
  const base = t("tools.directory-tree.stats", { dirs: data.dirs, files: data.files });
  return data.skipped > 0 ? `${base} · ${t("tools.directory-tree.skipped", { n: data.skipped })}` : base;
});

function loadSample(): void {
  input.value = SAMPLE;
  rootName.value = "project";
  style.value = "box";
  format.value = "tree";
}

function clearInput(): void {
  input.value = "";
}

function download(): void {
  if (!output.value) return;
  const isMd = format.value === "markdown";
  const url = URL.createObjectURL(new Blob([output.value], { type: isMd ? "text/markdown;charset=utf-8" : "text/plain;charset=utf-8" }));
  triggerDownload(url, isMd ? "directory-tree.md" : "directory-tree.txt");
  window.setTimeout(() => URL.revokeObjectURL(url), 2000);
}
</script>

<template>
  <div class="tool-grid">
    <section class="hy-panel">
      <div class="hy-panel__head">
        <h2>{{ t("common.tool.input") }}</h2>
        <div class="hy-panel__actions">
          <button id="dir-sample" type="button" class="hy-btn hy-btn--ghost" @click="loadSample">{{ t("common.tool.actions.sample") }}</button>
          <button type="button" class="hy-btn hy-btn--ghost" @click="clearInput">{{ t("common.tool.actions.clear") }}</button>
        </div>
      </div>
      <p class="hy-note">{{ t("tools.directory-tree.hint") }}</p>
      <div class="hy-field hy-field--plain">
        <label for="dir-input">{{ t("tools.directory-tree.inputLabel") }}</label>
        <textarea
          id="dir-input"
          v-model="input"
          class="hy-textarea hy-result--mono"
          rows="14"
          spellcheck="false"
          :placeholder="t('tools.directory-tree.inputPlaceholder')"
        />
      </div>
      <div class="hy-form-row">
        <div class="hy-field hy-field--plain">
          <label for="dir-root">{{ t("tools.directory-tree.rootLabel") }}</label>
          <input
            id="dir-root"
            v-model="rootName"
            class="hy-input"
            type="text"
            maxlength="60"
            spellcheck="false"
            :placeholder="t('tools.directory-tree.rootPlaceholder')"
          />
        </div>
        <div class="hy-field hy-field--plain">
          <label for="dir-style">{{ t("tools.directory-tree.styleLabel") }}</label>
          <select id="dir-style" v-model="style" class="hy-select">
            <option value="box">{{ t("tools.directory-tree.styleBox") }}</option>
            <option value="ascii">{{ t("tools.directory-tree.styleAscii") }}</option>
          </select>
        </div>
        <div class="hy-field hy-field--plain">
          <label for="dir-format">{{ t("tools.directory-tree.formatLabel") }}</label>
          <select id="dir-format" v-model="format" class="hy-select">
            <option value="tree">{{ t("tools.directory-tree.formatTree") }}</option>
            <option value="markdown">{{ t("tools.directory-tree.formatMarkdown") }}</option>
          </select>
        </div>
      </div>
      <p class="hy-note">{{ t("tools.directory-tree.note") }}</p>
    </section>

    <section class="hy-panel">
      <div class="hy-panel__head">
        <h2>{{ t("common.tool.output") }}</h2>
        <div class="hy-panel__actions">
          <CopyButton
            :text="output"
            :label="t('common.tool.actions.copy')"
            :copied-label="t('common.tool.actions.copied')"
            :failed-label="t('common.tool.actions.copyFailed')"
            :disabled="!output"
          />
          <button id="dir-download" type="button" class="hy-btn hy-btn--ghost" :disabled="!output" @click="download">
            {{ t("tools.directory-tree.download") }}
          </button>
        </div>
      </div>
      <p v-if="result.error" id="dir-error" class="hy-error" role="alert">{{ result.error }}</p>
      <p v-else-if="!output" id="dir-empty" class="hy-note">{{ t("tools.directory-tree.empty") }}</p>
      <template v-else>
        <p id="dir-stats" class="hy-note">{{ statsText }}</p>
        <pre id="dir-output" class="hy-result hy-result--mono dir-pre">{{ output }}</pre>
      </template>
    </section>
  </div>
</template>

<style scoped>
.dir-pre {
  margin: 0;
  white-space: pre;
  overflow: auto;
  max-height: 560px;
  line-height: 1.55;
}
</style>
