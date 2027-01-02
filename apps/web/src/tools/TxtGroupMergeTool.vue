<script setup lang="ts">
import { computed, ref } from "vue";
import { useI18n } from "vue-i18n";
import { formatBytes } from "@haoyang/image-tools";
import {
  isInSkippedMergeDir,
  planTxtMerge,
  renderTxtGroup,
  todayMonthDay,
  TXT_MERGE_DEFAULT_BATCH,
  TXT_MERGE_DEFAULT_SEPARATOR,
  TXT_MERGE_MAX_FILES,
  TXT_MERGE_MAX_FILE_BYTES,
  TXT_MERGE_MAX_TOTAL_BYTES,
  type TxtMergeError,
  type TxtMergePlanGroup,
  type TxtMergeSource,
} from "@haoyang/text-tools";
import { decodeTxtBytes, zipStore, type ZipEntry } from "@haoyang/file-tools";
import { triggerDownload } from "./imageRuntime";

const { t } = useI18n();

const MAX_FILES = TXT_MERGE_MAX_FILES;
const MAX_FILE_BYTES = TXT_MERGE_MAX_FILE_BYTES;
const MAX_TOTAL_BYTES = TXT_MERGE_MAX_TOTAL_BYTES;
/** 列表里每组最多直接显示的标题数，其余折叠为「等 N 篇」 */
const TITLE_PREVIEW = 6;
const PREVIEW_CHARS = 320;
const YIELD_EVERY = 20;
const encoder = new TextEncoder();

interface LoadedTxt extends TxtMergeSource {
  key: string;
  size: number;
}

interface PickedFile {
  file: File;
  /** 相对路径（选择文件夹时为 webkitRelativePath），仅用于取标题、排序与跳过目录判断 */
  path: string;
}

const SAMPLE: Array<{ name: string; content: string }> = [
  { name: "春天的故事.txt", content: "春天来了，风变得很轻。\n院子里的花开了。" },
  { name: "夏天的故事.txt", content: "夏天很热，蝉一直在叫。\n傍晚才有一点凉风。" },
  { name: "秋天的故事.txt", content: "秋天到了，树叶慢慢变黄。\n地上铺了薄薄一层。" },
  { name: "冬天的故事.txt", content: "冬天来了，窗上结了冰花。\n屋里炉火很暖。" },
  { name: "小满.txt", content: "小满未满，麦子刚刚灌浆。" },
];

const fileInput = ref<HTMLInputElement | null>(null);
const folderInput = ref<HTMLInputElement | null>(null);
const sources = ref<LoadedTxt[]>([]);
const batchText = ref(String(TXT_MERGE_DEFAULT_BATCH));
const separator = ref(TXT_MERGE_DEFAULT_SEPARATOR);
const prefix = ref(todayMonthDay());
const reading = ref(false);
const readDone = ref(0);
const readTotal = ref(0);
const zipping = ref(false);
const dragOver = ref(false);
const error = ref("");

const busy = computed(() => reading.value || zipping.value);

/** 只做分组计划（不拼接正文）；修改篇数 / 分隔符 / 前缀时重新计算也很轻 */
const plan = computed(() => {
  if (sources.value.length === 0) return null;
  return planTxtMerge(sources.value, {
    batchSize: Number(String(batchText.value).trim()),
    separator: separator.value,
    prefix: prefix.value,
  });
});

const groups = computed<TxtMergePlanGroup[]>(() => (plan.value?.ok ? plan.value.groups : []));
const totalSize = computed(() => sources.value.reduce((sum, item) => sum + item.size, 0));

const mergeErrorText = computed(() => {
  const code = plan.value?.error as TxtMergeError | undefined;
  if (code === "batch") return t("tools.txt-group-merge.errorBatch");
  if (code === "separator") return t("tools.txt-group-merge.errorSeparator");
  if (code === "empty") return t("tools.txt-group-merge.errorEmpty");
  return "";
});

const pickedText = computed(() => {
  if (reading.value) return t("tools.txt-group-merge.reading", { done: readDone.value, total: readTotal.value });
  return t("tools.txt-group-merge.picked", { count: sources.value.length, size: formatBytes(totalSize.value) });
});

const previewText = computed(() => {
  const current = plan.value;
  if (!current || !current.ok || current.groups.length === 0) return "";
  return renderTxtGroup(current, 1, PREVIEW_CHARS).slice(0, PREVIEW_CHARS);
});

function choose(): void {
  if (busy.value) return;
  fileInput.value?.click();
}

function chooseFolder(): void {
  if (busy.value) return;
  folderInput.value?.click();
}

/** 容量文案去掉多余的 ".0"（如 32.0 MB → 32 MB） */
function formatLimit(bytes: number): string {
  return formatBytes(bytes).replace(/\.0(?= )/, "");
}

function isTxtPath(path: string): boolean {
  return path.toLowerCase().endsWith(".txt");
}

function relativePathOf(file: File): string {
  const relative = (file as File & { webkitRelativePath?: string }).webkitRelativePath;
  return relative && relative.length > 0 ? relative : file.name;
}

/** 优先按 BOM / UTF-8 严格解码，失败回退 GB18030，最后兜底非严格 UTF-8（避免个别坏字节报错） */
function decodeFallback(bytes: Uint8Array): string {
  try {
    return decodeTxtBytes(bytes);
  } catch {
    return new TextDecoder("utf-8").decode(bytes);
  }
}

function nextFrame(): Promise<void> {
  return new Promise((resolve) => window.setTimeout(resolve, 0));
}

async function loadPicked(picked: PickedFile[]): Promise<void> {
  if (reading.value || zipping.value) return;
  error.value = "";
  // 文件夹里常见来自上次运行的「合成」「已处理」目录，自动跳过
  const candidates = picked.filter((item) => isTxtPath(item.path) && !isInSkippedMergeDir(item.path));
  if (candidates.length === 0) {
    error.value = t("tools.txt-group-merge.errorNoTxt");
    return;
  }
  if (candidates.length > MAX_FILES) {
    error.value = t("tools.txt-group-merge.errorTooMany", { max: MAX_FILES });
    return;
  }
  if (candidates.some((item) => item.file.size > MAX_FILE_BYTES)) {
    error.value = t("tools.txt-group-merge.errorTooLarge", { size: formatLimit(MAX_FILE_BYTES) });
    return;
  }
  if (candidates.reduce((sum, item) => sum + item.file.size, 0) > MAX_TOTAL_BYTES) {
    error.value = t("tools.txt-group-merge.errorTotal", { size: formatLimit(MAX_TOTAL_BYTES) });
    return;
  }
  reading.value = true;
  readDone.value = 0;
  readTotal.value = candidates.length;
  try {
    const loaded: LoadedTxt[] = [];
    for (let i = 0; i < candidates.length; i += 1) {
      const { file, path } = candidates[i]!;
      const bytes = new Uint8Array(await file.arrayBuffer());
      loaded.push({ key: `${i}:${path}`, name: path, size: file.size, content: decodeFallback(bytes) });
      readDone.value = i + 1;
      if ((i + 1) % YIELD_EVERY === 0) await nextFrame();
    }
    sources.value = loaded;
  } catch {
    error.value = t("tools.txt-group-merge.errorRead");
  } finally {
    reading.value = false;
    readTotal.value = 0;
  }
}

async function onFiles(event: Event): Promise<void> {
  const input = event.target as HTMLInputElement;
  const files = Array.from(input.files ?? []);
  input.value = "";
  if (files.length === 0) return;
  await loadPicked(files.map((file) => ({ file, path: file.name })));
}

async function onFolder(event: Event): Promise<void> {
  const input = event.target as HTMLInputElement;
  const files = Array.from(input.files ?? []);
  input.value = "";
  if (files.length === 0) return;
  await loadPicked(files.map((file) => ({ file, path: relativePathOf(file) })));
}

async function onDrop(event: DragEvent): Promise<void> {
  dragOver.value = false;
  const files = Array.from(event.dataTransfer?.files ?? []);
  if (files.length === 0) return;
  await loadPicked(files.map((file) => ({ file, path: file.name })));
}

function onDragLeave(event: DragEvent): void {
  const next = event.relatedTarget as Node | null;
  const current = event.currentTarget as HTMLElement | null;
  if (!next || !current || !current.contains(next)) dragOver.value = false;
}

function loadSample(): void {
  if (busy.value) return;
  error.value = "";
  sources.value = SAMPLE.map((item, index) => ({
    key: `${index}:${item.name}`,
    name: item.name,
    content: item.content,
    size: encoder.encode(item.content).length,
  }));
}

function clearAll(): void {
  sources.value = [];
  error.value = "";
  readDone.value = 0;
  readTotal.value = 0;
}

function titleSummary(group: TxtMergePlanGroup): string {
  if (group.titles.length <= TITLE_PREVIEW) return group.titles.join("、");
  return `${group.titles.slice(0, TITLE_PREVIEW).join("、")} ${t("tools.txt-group-merge.moreTitles", { count: group.titles.length - TITLE_PREVIEW })}`;
}

function downloadText(fileName: string, text: string): void {
  const blob = new Blob([text], { type: "text/plain;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  triggerDownload(url, fileName);
  window.setTimeout(() => URL.revokeObjectURL(url), 4000);
}

function downloadGroup(group: TxtMergePlanGroup): void {
  const current = plan.value;
  if (!current || !current.ok) return;
  downloadText(group.fileName, renderTxtGroup(current, group.index));
}

async function downloadZip(): Promise<void> {
  if (busy.value || groups.value.length === 0) return;
  zipping.value = true;
  error.value = "";
  // 让「正在打包」状态先渲染出来，再进行大文本编码
  await nextFrame();
  try {
    const current = plan.value;
    if (!current || !current.ok) return;
    const entries: ZipEntry[] = current.groups.map((group) => ({
      name: group.fileName,
      data: encoder.encode(renderTxtGroup(current, group.index)),
    }));
    const bytes = zipStore(entries);
    const url = URL.createObjectURL(new Blob([bytes.buffer], { type: "application/zip" }));
    triggerDownload(url, "txt-merged.zip");
    window.setTimeout(() => URL.revokeObjectURL(url), 4000);
  } catch {
    error.value = t("tools.txt-group-merge.errorZip");
  } finally {
    zipping.value = false;
  }
}
</script>

<template>
  <div class="tool-stack">
    <section class="hy-panel">
      <div class="hy-panel__head">
        <h2>{{ t("common.tool.input") }}</h2>
        <div class="hy-panel__actions">
          <button id="tm-sample" type="button" class="hy-btn hy-btn--ghost" :disabled="busy" @click="loadSample">
            {{ t("common.tool.actions.sample") }}
          </button>
          <button id="tm-clear" type="button" class="hy-btn hy-btn--ghost" :disabled="sources.length === 0 || busy" @click="clearAll">
            {{ t("common.tool.actions.clear") }}
          </button>
        </div>
      </div>
      <p class="hy-note">{{ t("tools.txt-group-merge.hint") }}</p>
      <div
        class="hy-file-row tm-drop"
        :class="{ 'is-over': dragOver }"
        @dragenter.prevent="dragOver = true"
        @dragover.prevent="dragOver = true"
        @dragleave.prevent="onDragLeave"
        @drop.prevent="onDrop"
      >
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
        <input
          ref="folderInput"
          id="tm-folder"
          class="tm-native"
          type="file"
          webkitdirectory
          multiple
          accept=".txt,text/plain"
          tabindex="-1"
          aria-hidden="true"
          @change="onFolder"
        />
        <button id="tm-choose" type="button" class="hy-btn hy-btn--ghost" :disabled="busy" @click="choose">
          {{ t("tools.txt-group-merge.choose") }}
        </button>
        <button id="tm-choose-folder" type="button" class="hy-btn hy-btn--ghost" :disabled="busy" @click="chooseFolder">
          {{ t("tools.txt-group-merge.chooseFolder") }}
        </button>
        <span id="tm-picked" class="tm-picked">{{ pickedText }}</span>
      </div>
      <p id="tm-limits" class="hy-note">
        {{ t("tools.txt-group-merge.limits", { files: MAX_FILES, per: formatLimit(MAX_FILE_BYTES), total: formatLimit(MAX_TOTAL_BYTES) }) }}
      </p>
      <p class="hy-note">{{ t("tools.txt-group-merge.dropHint") }}</p>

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
          <li v-for="item in sources.slice(0, 12)" :key="item.key" class="tm-file" :title="item.name">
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
            {{ zipping ? t("tools.txt-group-merge.zipping") : t("tools.txt-group-merge.downloadZip") }}
          </button>
        </div>
      </div>
      <p v-if="!plan" class="hy-note" id="tm-empty">{{ t("tools.txt-group-merge.empty") }}</p>
      <template v-else-if="plan.ok">
        <p id="tm-summary" class="tm-summary">
          {{ t("tools.txt-group-merge.summary", { files: plan.totalFiles, groups: groups.length, chars: plan.totalChars }) }}
        </p>
        <div class="tm-groups">
          <div v-for="group in groups" :key="group.index" class="tm-group" :data-file="group.fileName">
            <div class="tm-group-head">
              <span class="hy-code tm-group-name">{{ group.fileName }}</span>
              <span class="hy-note">{{ t("tools.txt-group-merge.groupMeta", { count: group.count, chars: group.chars }) }}</span>
              <button type="button" class="hy-btn hy-btn--ghost tm-group-btn" :disabled="busy" @click="downloadGroup(group)">
                {{ t("tools.txt-group-merge.downloadOne") }}
              </button>
            </div>
            <div class="tm-titles hy-note">{{ titleSummary(group) }}</div>
          </div>
        </div>
        <div class="tm-preview">
          <p class="hy-note">{{ t("tools.txt-group-merge.preview") }}</p>
          <pre id="tm-preview" class="hy-code tm-preview-box">{{ previewText }}</pre>
        </div>
      </template>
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
.tm-drop {
  border: 1px dashed transparent;
  border-radius: 10px;
  padding: 8px;
  transition: border-color 0.15s, background 0.15s;
}
.tm-drop.is-over {
  border-color: var(--hy-accent);
  background: var(--hy-accent-soft);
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
  max-height: 360px;
  overflow: auto;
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
