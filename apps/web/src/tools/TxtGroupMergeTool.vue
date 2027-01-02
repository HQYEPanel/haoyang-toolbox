<script setup lang="ts">
import { computed, ref } from "vue";
import { useI18n } from "vue-i18n";
import { formatBytes } from "@haoyang/image-tools";
import {
  mergeTxtArticles,
  todayMonthDay,
  TXT_MERGE_DEFAULT_BATCH,
  TXT_MERGE_DEFAULT_SEPARATOR,
  type TxtMergeError,
  type TxtMergeGroup,
  type TxtMergeSource,
} from "@haoyang/text-tools";
import { zipStore, type ZipEntry } from "@haoyang/file-tools";
import { triggerDownload } from "./imageRuntime";

const { t } = useI18n();

const MAX_FILES = 2000;
const MAX_FILE_BYTES = 16 * 1024 * 1024;
const MAX_TOTAL_BYTES = 64 * 1024 * 1024;
const encoder = new TextEncoder();

interface LoadedTxt {
  name: string;
  size: number;
  content: string;
}

const SAMPLE: Array<{ name: string; content: string }> = [
  { name: "春天的故事.txt", content: "春天来了，风变得很轻。\n院子里的花开了。" },
  { name: "夏天的故事.txt", content: "夏天很热，蝉一直在叫。\n傍晚才有一点凉风。" },
  { name: "秋天的故事.txt", content: "秋天到了，树叶慢慢变黄。\n地上铺了薄薄一层。" },
  { name: "冬天的故事.txt", content: "冬天来了，窗上结了冰花。\n屋里炉火很暖。" },
  { name: "小满.txt", content: "小满未满，麦子刚刚灌浆。" },
];

const fileInput = ref<HTMLInputElement | null>(null);
const sources = ref<LoadedTxt[]>([]);
const batchText = ref(String(TXT_MERGE_DEFAULT_BATCH));
const separator = ref(TXT_MERGE_DEFAULT_SEPARATOR);
const prefix = ref(todayMonthDay());
const busy = ref(false);
const error = ref("");

const mergeErrorText = computed(() => {
  const code = result.value?.error as TxtMergeError | undefined;
  if (code === "batch") return t("tools.txt-group-merge.errorBatch");
  if (code === "separator") return t("tools.txt-group-merge.errorSeparator");
  if (code === "empty") return t("tools.txt-group-merge.errorEmpty");
  return "";
});

const result = computed(() => {
  if (sources.value.length === 0) return null;
  return mergeTxtArticles(
    sources.value.map<TxtMergeSource>((item) => ({ name: item.name, content: item.content })),
    { batchSize: Number(String(batchText.value).trim()), separator: separator.value, prefix: prefix.value }
  );
});

const groups = computed<TxtMergeGroup[]>(() => (result.value?.ok ? result.value.groups : []));
const totalSize = computed(() => sources.value.reduce((sum, item) => sum + item.size, 0));
const previewText = computed(() => (groups.value[0] ? groups.value[0].text.slice(0, 320) : ""));

function choose(): void {
  fileInput.value?.click();
}

async function loadEntries(entries: Array<{ name: string; size: number; content: string }>): Promise<void> {
  sources.value = entries;
  error.value = "";
}

async function onFiles(event: Event): Promise<void> {
  const input = event.target as HTMLInputElement;
  const picked = Array.from(input.files ?? []);
  input.value = "";
  error.value = "";
  if (picked.length === 0) return;
  const txtFiles = picked.filter((file) => file.name.toLowerCase().endsWith(".txt"));
  if (txtFiles.length === 0) {
    error.value = t("tools.txt-group-merge.errorNoTxt");
    return;
  }
  if (txtFiles.length > MAX_FILES) {
    error.value = t("tools.txt-group-merge.errorTooMany", { max: MAX_FILES });
    return;
  }
  if (txtFiles.some((file) => file.size > MAX_FILE_BYTES)) {
    error.value = t("tools.txt-group-merge.errorTooLarge", { size: formatBytes(MAX_FILE_BYTES) });
    return;
  }
  if (txtFiles.reduce((sum, file) => sum + file.size, 0) > MAX_TOTAL_BYTES) {
    error.value = t("tools.txt-group-merge.errorTotal", { size: formatBytes(MAX_TOTAL_BYTES) });
    return;
  }
  busy.value = true;
  try {
    const loaded: LoadedTxt[] = [];
    for (const file of txtFiles) {
      const content = await file.text();
      loaded.push({ name: file.name, content, size: file.size });
    }
    await loadEntries(loaded);
  } catch {
    error.value = t("tools.txt-group-merge.errorRead");
  } finally {
    busy.value = false;
  }
}

function loadSample(): void {
  error.value = "";
  sources.value = SAMPLE.map((item) => ({
    name: item.name,
    content: item.content,
    size: encoder.encode(item.content).length,
  }));
}

function clearAll(): void {
  sources.value = [];
  error.value = "";
}

function downloadText(fileName: string, text: string): void {
  const blob = new Blob([text], { type: "text/plain;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  triggerDownload(url, fileName);
  window.setTimeout(() => URL.revokeObjectURL(url), 4000);
}

function downloadGroup(group: TxtMergeGroup): void {
  downloadText(group.fileName, group.text);
}

function downloadZip(): void {
  if (busy.value || groups.value.length === 0) return;
  busy.value = true;
  error.value = "";
  try {
    const entries: ZipEntry[] = groups.value.map((group) => ({
      name: group.fileName,
      data: encoder.encode(group.text),
    }));
    const bytes = zipStore(entries);
    const url = URL.createObjectURL(new Blob([bytes.buffer], { type: "application/zip" }));
    triggerDownload(url, "txt-merged.zip");
    window.setTimeout(() => URL.revokeObjectURL(url), 4000);
  } catch {
    error.value = t("tools.txt-group-merge.errorZip");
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
          <button id="tm-sample" type="button" class="hy-btn hy-btn--ghost" @click="loadSample">
            {{ t("common.tool.actions.sample") }}
          </button>
          <button id="tm-clear" type="button" class="hy-btn hy-btn--ghost" :disabled="sources.length === 0" @click="clearAll">
            {{ t("common.tool.actions.clear") }}
          </button>
        </div>
      </div>
      <p class="hy-note">{{ t("tools.txt-group-merge.hint") }}</p>
      <div class="hy-file-row">
        <input
          ref="fileInput"
          id="tm-files"
          class="tm-native"
          type="file"
          multiple
          accept=".txt,text/plain"
          tabindex="-1"
          aria-hidden="true"
          @change="onFiles"
        />
        <button id="tm-choose" type="button" class="hy-btn hy-btn--ghost" :disabled="busy" @click="choose">
          {{ t("tools.txt-group-merge.choose") }}
        </button>
        <span class="tm-picked">{{ t("tools.txt-group-merge.picked", { count: sources.length, size: formatBytes(totalSize) }) }}</span>
      </div>

      <div class="tm-grid">
        <div class="hy-field hy-field--plain">
          <label for="tm-batch">{{ t("tools.txt-group-merge.batchSize") }}</label>
          <input id="tm-batch" v-model="batchText" class="hy-input" type="number" inputmode="numeric" min="1" max="5000" step="1" />
        </div>
        <div class="hy-field hy-field--plain">
          <label for="tm-sep">{{ t("tools.txt-group-merge.separator") }}</label>
          <input id="tm-sep" v-model="separator" class="hy-input hy-code" type="text" autocomplete="off" spellcheck="false" />
        </div>
        <div class="hy-field hy-field--plain">
          <label for="tm-prefix">{{ t("tools.txt-group-merge.prefix") }}</label>
          <input id="tm-prefix" v-model="prefix" class="hy-input hy-code" type="text" autocomplete="off" spellcheck="false" />
        </div>
      </div>
      <p class="hy-note">{{ t("tools.txt-group-merge.filenameNote") }}</p>
      <p v-if="error" class="hy-error" role="alert" id="tm-error">{{ error }}</p>
      <p v-else-if="mergeErrorText" class="hy-error" role="alert" id="tm-error">{{ mergeErrorText }}</p>

      <template v-if="sources.length > 0">
        <div class="tm-list-head">
          <span>{{ t("tools.txt-group-merge.fileList", { count: sources.length }) }}</span>
        </div>
        <ul class="tm-list">
          <li v-for="item in sources.slice(0, 12)" :key="item.name" class="tm-file">
            <span class="hy-code tm-name">{{ item.name }}</span>
            <span class="tm-size">{{ formatBytes(item.size) }}</span>
          </li>
          <li v-if="sources.length > 12" class="hy-note">{{ t("tools.txt-group-merge.moreFiles", { count: sources.length - 12 }) }}</li>
        </ul>
      </template>
    </section>

    <section class="hy-panel">
      <div class="hy-panel__head">
        <h2>{{ t("common.tool.output") }}</h2>
        <div class="hy-panel__actions">
          <button
            id="tm-download"
            type="button"
            class="hy-btn hy-btn--primary"
            :disabled="busy || groups.length === 0"
            @click="downloadZip"
          >
            {{ t("tools.txt-group-merge.downloadZip") }}
          </button>
        </div>
      </div>
      <p v-if="!result" class="hy-note" id="tm-empty">{{ t("tools.txt-group-merge.empty") }}</p>
      <template v-else-if="result.ok">
        <p id="tm-summary" class="tm-summary">
          {{ t("tools.txt-group-merge.summary", { files: result.totalFiles, groups: groups.length, chars: result.totalChars }) }}
        </p>
        <div class="tm-groups">
          <div v-for="group in groups" :key="group.index" class="tm-group" :data-file="group.fileName">
            <div class="tm-group-head">
              <span class="hy-code tm-group-name">{{ group.fileName }}</span>
              <span class="hy-note">{{ t("tools.txt-group-merge.groupMeta", { count: group.count, chars: group.chars }) }}</span>
              <button type="button" class="hy-btn hy-btn--ghost tm-group-btn" @click="downloadGroup(group)">
                {{ t("tools.txt-group-merge.downloadOne") }}
              </button>
            </div>
            <div class="tm-titles hy-note">{{ group.titles.join("、") }}</div>
          </div>
        </div>
        <div class="tm-preview">
          <p class="hy-note">{{ t("tools.txt-group-merge.preview") }}</p>
          <pre id="tm-preview" class="hy-code tm-preview-box">{{ previewText }}</pre>
        </div>
      </template>
      <p v-if="error && sources.length > 0" class="hy-error" role="alert">{{ error }}</p>
    </section>
  </div>
</template>

<style scoped>
.tm-native {
  display: none;
}
.tm-picked {
  font-size: 13px;
  opacity: 0.75;
}
.tm-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(150px, 1fr));
  gap: 12px;
  margin-top: 14px;
}
.tm-list-head {
  margin-top: 14px;
  font-size: 13px;
  font-weight: 500;
}
.tm-list {
  list-style: none;
  margin: 8px 0 0;
  padding: 0;
  display: grid;
  gap: 6px;
}
.tm-file {
  display: flex;
  justify-content: space-between;
  gap: 12px;
  font-size: 13px;
}
.tm-name {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.tm-size {
  flex: none;
  opacity: 0.7;
}
.tm-summary {
  margin: 0 0 10px;
  font-size: 14px;
}
.tm-groups {
  display: grid;
  gap: 8px;
}
.tm-group {
  border: 1px solid var(--hy-border);
  border-radius: 10px;
  padding: 10px 12px;
}
.tm-group-head {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 10px;
}
.tm-group-name {
  font-weight: 500;
}
.tm-group-btn {
  margin-left: auto;
}
.tm-titles {
  margin-top: 6px;
  word-break: break-all;
}
.tm-preview {
  margin-top: 14px;
}
.tm-preview-box {
  margin: 6px 0 0;
  padding: 12px 14px;
  white-space: pre-wrap;
  word-break: break-all;
  font-size: 13px;
  max-height: 180px;
  overflow: auto;
}
</style>
