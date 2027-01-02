<script setup lang="ts">
import { computed, ref } from "vue";
import { useI18n } from "vue-i18n";
import { formatBytes } from "@haoyang/image-tools";
import {
  decodeTxtBytes,
  parseArrowRules,
  planBatchReplace,
  zipStore,
  type BatchReplaceFile,
  type BatchReplaceRow,
  type ZipEntry,
} from "@haoyang/file-tools";
import { triggerDownload } from "./imageRuntime";

const { t } = useI18n();

const MAX_FILES = 500;
const MAX_FILE_BYTES = 5 * 1024 * 1024;
const MAX_TOTAL_BYTES = 30 * 1024 * 1024;
const encoder = new TextEncoder();

interface InputItem {
  path: string;
  text: string;
  size: number;
}

const SAMPLE: Array<{ path: string; text: string }> = [
  { path: "示例/旧版-文章一.txt", text: "欢迎来到旧站。\n旧站提供工具与教程，旧站很好。" },
  { path: "示例/旧版-文章二.txt", text: "第二篇：旧站仍然可用。" },
  { path: "示例/说明.html", text: "<p>旧站</p>" },
];

const fileInput = ref<HTMLInputElement | null>(null);
const folderInput = ref<HTMLInputElement | null>(null);
const items = ref<InputItem[]>([]);
const filterExt = ref(".txt");
const rulesText = ref("");
const renameRulesText = ref("");
const newSuffix = ref("");
const busy = ref(false);
const error = ref("");

const contentParsed = computed(() => parseArrowRules(rulesText.value));
const renameParsed = computed(() => parseArrowRules(renameRulesText.value));

const ruleErrorLine = computed<number | null>(() => {
  if (contentParsed.value.errorLine !== null) return contentParsed.value.errorLine;
  if (renameParsed.value.errorLine !== null) return renameParsed.value.errorLine;
  return null;
});

const plan = computed(() => {
  if (items.value.length === 0 || ruleErrorLine.value !== null) return null;
  return planBatchReplace(
    items.value.map<BatchReplaceFile>((item) => ({ path: item.path, text: item.text })),
    {
      filterExt: filterExt.value,
      replaceRules: contentParsed.value.rules,
      renameRules: renameParsed.value.rules,
      newSuffix: newSuffix.value,
    }
  );
});

const changedRows = computed<BatchReplaceRow[]>(() => (plan.value?.ok ? plan.value.rows.filter((row) => row.changed) : []));

const reasonText = computed(() => {
  if (ruleErrorLine.value !== null) return t("tools.batch-file-replace.ruleError", { line: ruleErrorLine.value });
  const code = plan.value?.error;
  if (code === "filter") return t("tools.batch-file-replace.filterError");
  if (code === "suffix") return t("tools.batch-file-replace.suffixError");
  return "";
});

function chooseFiles(): void {
  fileInput.value?.click();
}

function chooseFolder(): void {
  folderInput.value?.click();
}

function relativePath(file: File): string {
  const rel = (file.webkitRelativePath ?? "").replace(/\\/g, "/");
  if (rel !== "" && rel.includes("/")) return rel.split("/").slice(1).join("/");
  return file.name;
}

function decodeFallback(bytes: Uint8Array): string {
  try {
    return decodeTxtBytes(bytes);
  } catch {
    return new TextDecoder("utf-8").decode(bytes);
  }
}

async function readPicked(picked: File[]): Promise<void> {
  error.value = "";
  if (picked.length === 0) return;
  if (picked.length > MAX_FILES) {
    error.value = t("tools.batch-file-replace.errorTooMany", { max: MAX_FILES });
    return;
  }
  if (picked.some((file) => file.size > MAX_FILE_BYTES)) {
    error.value = t("tools.batch-file-replace.errorTooLarge", { size: formatBytes(MAX_FILE_BYTES) });
    return;
  }
  if (picked.reduce((sum, file) => sum + file.size, 0) > MAX_TOTAL_BYTES) {
    error.value = t("tools.batch-file-replace.errorTotal", { size: formatBytes(MAX_TOTAL_BYTES) });
    return;
  }
  busy.value = true;
  try {
    const loaded: InputItem[] = [];
    for (const file of picked) {
      const bytes = new Uint8Array(await file.arrayBuffer());
      loaded.push({ path: relativePath(file), text: decodeFallback(bytes), size: file.size });
    }
    items.value = loaded;
  } catch {
    error.value = t("tools.batch-file-replace.errorRead");
  } finally {
    busy.value = false;
  }
}

function onFiles(event: Event): void {
  const input = event.target as HTMLInputElement;
  const picked = Array.from(input.files ?? []);
  input.value = "";
  void readPicked(picked);
}

function onFolder(event: Event): void {
  const input = event.target as HTMLInputElement;
  const picked = Array.from(input.files ?? []);
  input.value = "";
  void readPicked(picked);
}

function loadSample(): void {
  error.value = "";
  items.value = SAMPLE.map((item) => ({
    path: item.path,
    text: item.text,
    size: encoder.encode(item.text).length,
  }));
}

function clearAll(): void {
  items.value = [];
  error.value = "";
}

function downloadZip(): void {
  if (busy.value || changedRows.value.length === 0) return;
  busy.value = true;
  error.value = "";
  try {
    const entries: ZipEntry[] = changedRows.value.map((row) => ({
      name: row.newPath,
      data: encoder.encode(row.newText),
    }));
    const bytes = zipStore(entries);
    const url = URL.createObjectURL(new Blob([bytes.buffer], { type: "application/zip" }));
    triggerDownload(url, "batch-replace.zip");
    window.setTimeout(() => URL.revokeObjectURL(url), 4000);
  } catch {
    error.value = t("tools.batch-file-replace.errorZip");
  } finally {
    busy.value = false;
  }
}
</script>

<template>
  <div class="tool-stack">
    <section class="hy-panel">
      <div class="hy-panel__head">
        <h2>{{ t("common.tool.input") }}</h2>
        <div class="hy-panel__actions">
          <button id="br-sample" type="button" class="hy-btn hy-btn--ghost" @click="loadSample">
            {{ t("common.tool.actions.sample") }}
          </button>
          <button id="br-clear" type="button" class="hy-btn hy-btn--ghost" :disabled="items.length === 0" @click="clearAll">
            {{ t("common.tool.actions.clear") }}
          </button>
        </div>
      </div>
      <p class="hy-note">{{ t("tools.batch-file-replace.hint") }}</p>
      <div class="hy-file-row">
        <input
          ref="fileInput"
          id="br-files"
          class="br-native"
          type="file"
          multiple
          tabindex="-1"
          aria-hidden="true"
          @change="onFiles"
        />
        <input
          ref="folderInput"
          id="br-folder"
          class="br-native"
          type="file"
          webkitdirectory
          multiple
          tabindex="-1"
          aria-hidden="true"
          @change="onFolder"
        />
        <button id="br-choose" type="button" class="hy-btn hy-btn--ghost" :disabled="busy" @click="chooseFiles">
          {{ t("tools.batch-file-replace.chooseFiles") }}
        </button>
        <button id="br-choose-folder" type="button" class="hy-btn hy-btn--ghost" :disabled="busy" @click="chooseFolder">
          {{ t("tools.batch-file-replace.chooseFolder") }}
        </button>
        <span class="br-picked">{{ t("tools.batch-file-replace.picked", { count: items.length }) }}</span>
      </div>

      <div class="br-grid">
        <div class="hy-field hy-field--plain">
          <label for="br-filter">{{ t("tools.batch-file-replace.filterExt") }}</label>
          <input
            id="br-filter"
            v-model="filterExt"
            class="hy-input hy-code"
            type="text"
            autocomplete="off"
            spellcheck="false"
            :placeholder="t('tools.batch-file-replace.filterPlaceholder')"
          />
        </div>
        <div class="hy-field hy-field--plain">
          <label for="br-suffix">{{ t("tools.batch-file-replace.newSuffix") }}</label>
          <input
            id="br-suffix"
            v-model="newSuffix"
            class="hy-input hy-code"
            type="text"
            autocomplete="off"
            spellcheck="false"
            :placeholder="t('tools.batch-file-replace.suffixPlaceholder')"
          />
        </div>
      </div>

      <div class="br-rules">
        <div class="hy-field hy-field--plain">
          <label for="br-rules">{{ t("tools.batch-file-replace.contentRules") }}</label>
          <textarea
            id="br-rules"
            v-model="rulesText"
            class="hy-textarea hy-textarea--short hy-code"
            :placeholder="t('tools.batch-file-replace.contentPlaceholder')"
            spellcheck="false"
          />
        </div>
        <div class="hy-field hy-field--plain">
          <label for="br-rename-rules">{{ t("tools.batch-file-replace.renameRules") }}</label>
          <textarea
            id="br-rename-rules"
            v-model="renameRulesText"
            class="hy-textarea hy-textarea--short hy-code"
            :placeholder="t('tools.batch-file-replace.renamePlaceholder')"
            spellcheck="false"
          />
        </div>
      </div>
      <p class="hy-note">{{ t("tools.batch-file-replace.ruleNote") }}</p>
      <p v-if="error" class="hy-error" role="alert" id="br-error">{{ error }}</p>
      <p v-else-if="reasonText" class="hy-error" role="alert" id="br-error">{{ reasonText }}</p>
    </section>

    <section class="hy-panel">
      <div class="hy-panel__head">
        <h2>{{ t("common.tool.output") }}</h2>
        <div class="hy-panel__actions">
          <button
            id="br-download"
            type="button"
            class="hy-btn hy-btn--primary"
            :disabled="busy || changedRows.length === 0"
            @click="downloadZip"
          >
            {{ t("tools.batch-file-replace.downloadZip") }}
          </button>
        </div>
      </div>
      <p v-if="!plan" class="hy-note" id="br-empty">{{ t("tools.batch-file-replace.empty") }}</p>
      <template v-else-if="plan.ok">
        <p id="br-summary" class="br-summary">
          {{
            t("tools.batch-file-replace.summary", {
              matched: plan.rows.length,
              changed: plan.changedCount,
              replacements: plan.totalReplacements,
              skipped: plan.filteredOut,
            })
          }}
        </p>
        <p v-if="changedRows.length === 0" class="hy-note" id="br-none">{{ t("tools.batch-file-replace.noChanged") }}</p>
        <div v-if="plan.rows.length > 0" class="br-table-wrap">
          <table class="hy-table br-table">
            <thead>
              <tr>
                <th>{{ t("tools.batch-file-replace.colOriginal") }}</th>
                <th>{{ t("tools.batch-file-replace.colNext") }}</th>
                <th>{{ t("tools.batch-file-replace.colCount") }}</th>
                <th>{{ t("tools.batch-file-replace.colState") }}</th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="row in plan.rows" :key="row.index" class="br-row" :class="{ 'is-changed': row.changed }">
                <td class="hy-code">{{ row.path }}</td>
                <td class="hy-code">{{ row.newPath }}</td>
                <td>{{ row.replacements }}</td>
                <td>{{ row.changed ? t("tools.batch-file-replace.stateChanged") : t("tools.batch-file-replace.stateSame") }}</td>
              </tr>
            </tbody>
          </table>
        </div>
        <p class="hy-note">{{ t("tools.batch-file-replace.zipNote") }}</p>
      </template>
    </section>
  </div>
</template>

<style scoped>
.br-native {
  display: none;
}
.br-picked {
  font-size: 13px;
  opacity: 0.75;
}
.br-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(170px, 1fr));
  gap: 12px;
  margin-top: 14px;
}
.br-rules {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(240px, 1fr));
  gap: 12px;
  margin-top: 12px;
}
.br-summary {
  margin: 0 0 10px;
  font-size: 14px;
}
.br-table-wrap {
  overflow-x: auto;
}
.br-table {
  width: 100%;
  border-collapse: collapse;
  font-size: 13px;
}
.br-row.is-changed td:last-child {
  font-weight: 500;
}
</style>
