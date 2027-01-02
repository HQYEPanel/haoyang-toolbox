<script setup lang="ts">
import { computed, ref } from "vue";
import { useI18n } from "vue-i18n";
import { formatBytes } from "@haoyang/image-tools";
import {
  analyzeTxtFiles,
  dedupeRowsToCsv,
  kbToBytes,
  TXT_DEDUPE_MAX_BYTES,
  zipStore,
  type DedupeStrategy,
  type TxtDedupeInput,
  type TxtDedupeResult,
  type TxtFileInfo,
  type ZipEntry,
} from "@haoyang/file-tools";
import { triggerDownload } from "./imageRuntime";

const { t } = useI18n();

const MAX_FILES = 3000;
const MAX_TOTAL_BYTES = 100 * 1024 * 1024;
const encoder = new TextEncoder();

interface DedupeItem {
  path: string;
  bytes: Uint8Array;
  mtime: number;
  size: number;
}

const ARTICLE_A = `春天的故事\n这是正文。\n${"内容".repeat(600)}\n`;
const ARTICLE_B = `春天的故事\n这是另一篇正文。\n${"内容".repeat(600)}\n`;
const SAMPLE_TIME = new Date(2027, 0, 2, 12, 0, 0).getTime();
const SAMPLE_SOURCES: Array<{ path: string; text: string; mtime: number }> = [
  { path: "文章/春天的故事-新版.txt", text: ARTICLE_A, mtime: SAMPLE_TIME + 10_000 },
  { path: "文章/春天的故事-旧版.txt", text: ARTICLE_A, mtime: SAMPLE_TIME },
  { path: "春天的故事-另一篇.txt", text: ARTICLE_B, mtime: SAMPLE_TIME },
  { path: "小文件.txt", text: `小文件\n${"a".repeat(1000)}`, mtime: SAMPLE_TIME },
  { path: "大文件.txt", text: `大文件\n${"b".repeat(15000)}`, mtime: SAMPLE_TIME },
  { path: "空文件.txt", text: "", mtime: SAMPLE_TIME },
];

const fileInput = ref<HTMLInputElement | null>(null);
const folderInput = ref<HTMLInputElement | null>(null);
const items = ref<DedupeItem[]>([]);
const recursive = ref(true);
const minKb = ref("3");
const maxKb = ref("14");
const excludeOutOfRange = ref(true);
const strategy = ref<DedupeStrategy>("newest");
const busy = ref(false);
const error = ref("");

function parseNumber(text: string): number {
  const trimmed = String(text ?? "").trim();
  return trimmed === "" ? Number.NaN : Number(trimmed);
}

const result = computed<TxtDedupeResult | null>(() => {
  if (items.value.length === 0) return null;
  return analyzeTxtFiles(
    items.value.map<TxtDedupeInput>((item) => ({ path: item.path, bytes: item.bytes, mtime: item.mtime, size: item.size })),
    {
      recursive: recursive.value,
      minKb: parseNumber(minKb.value),
      maxKb: parseNumber(maxKb.value),
      excludeOutOfRange: excludeOutOfRange.value,
      strategy: strategy.value,
    }
  );
});

const okResult = computed<TxtDedupeResult | null>(() => (result.value && result.value.ok ? result.value : null));
const rangeError = computed(() => (result.value && !result.value.ok ? t("tools.txt-file-dedupe.errorRange") : ""));

const candidateKeys = computed(() => new Set((okResult.value?.candidates ?? []).map((item) => item.path)));

const keeperByExtra = computed(() => {
  const map = new Map<string, string>();
  for (const group of okResult.value?.exactGroups ?? []) {
    for (const extra of group.extras) map.set(extra.path, group.keeper);
  }
  return map;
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

async function readPicked(picked: File[], fromFolder: boolean): Promise<void> {
  error.value = "";
  if (picked.length === 0) return;
  const txtFiles = picked.filter((file) => file.name.toLowerCase().endsWith(".txt"));
  if (txtFiles.length === 0) {
    error.value = t("tools.txt-file-dedupe.errorNoTxt");
    return;
  }
  if (txtFiles.length > MAX_FILES) {
    error.value = t("tools.txt-file-dedupe.errorTooMany", { max: MAX_FILES });
    return;
  }
  if (txtFiles.reduce((sum, file) => sum + file.size, 0) > MAX_TOTAL_BYTES) {
    error.value = t("tools.txt-file-dedupe.errorTotal", { size: formatBytes(MAX_TOTAL_BYTES) });
    return;
  }
  busy.value = true;
  try {
    const loaded: DedupeItem[] = [];
    for (const file of txtFiles) {
      const path = fromFolder ? relativePath(file) : file.name;
      let bytes: Uint8Array;
      if (file.size > TXT_DEDUPE_MAX_BYTES) {
        bytes = new Uint8Array(0);
      } else {
        try {
          bytes = new Uint8Array(await file.arrayBuffer());
        } catch {
          bytes = new Uint8Array(0);
        }
      }
      loaded.push({ path, bytes, mtime: file.lastModified, size: file.size });
    }
    items.value = loaded;
  } finally {
    busy.value = false;
  }
}

function onFiles(event: Event): void {
  const input = event.target as HTMLInputElement;
  const picked = Array.from(input.files ?? []);
  input.value = "";
  void readPicked(picked, false);
}

function onFolder(event: Event): void {
  const input = event.target as HTMLInputElement;
  const picked = Array.from(input.files ?? []);
  input.value = "";
  void readPicked(picked, true);
}

function loadSample(): void {
  error.value = "";
  items.value = SAMPLE_SOURCES.map((item) => {
    const bytes = encoder.encode(item.text);
    return { path: item.path, bytes, mtime: item.mtime, size: bytes.length };
  });
}

function clearAll(): void {
  items.value = [];
  error.value = "";
}

function formatTime(ms: number): string {
  const date = new Date(ms);
  if (Number.isNaN(date.getTime())) return "—";
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())} ${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

function csvText(): string {
  const r = okResult.value;
  if (!r) return "";
  const header = [
    t("tools.txt-file-dedupe.csvKind"),
    t("tools.txt-file-dedupe.csvPath"),
    t("tools.txt-file-dedupe.csvSize"),
    t("tools.txt-file-dedupe.csvNote"),
  ];
  const rows: Array<Array<string | number>> = [header];
  const minBytes = kbToBytes(parseNumber(minKb.value));
  for (const item of r.candidates) {
    const keeper = keeperByExtra.value.get(item.path);
    if (keeper !== undefined) {
      rows.push([
        t("tools.txt-file-dedupe.csvDuplicate"),
        item.path,
        item.size,
        t("tools.txt-file-dedupe.keepNote", { keeper }),
      ]);
    } else {
      const note = item.size < minBytes
        ? t("tools.txt-file-dedupe.belowNote", { min: minKb.value })
        : t("tools.txt-file-dedupe.aboveNote", { max: maxKb.value });
      rows.push([t("tools.txt-file-dedupe.csvSizeOut"), item.path, item.size, note]);
    }
  }
  return dedupeRowsToCsv(rows);
}

function downloadCsv(): void {
  const text = csvText();
  if (text === "") return;
  const blob = new Blob(["\uFEFF", text], { type: "text/csv;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  triggerDownload(url, "txt-dedupe-candidates.csv");
  window.setTimeout(() => URL.revokeObjectURL(url), 4000);
}

function downloadZip(): void {
  if (busy.value || !okResult.value) return;
  busy.value = true;
  error.value = "";
  try {
    const keys = candidateKeys.value;
    const entries: ZipEntry[] = [];
    for (const item of items.value) {
      if (keys.has(item.path)) continue;
      if (item.size > TXT_DEDUPE_MAX_BYTES) continue;
      entries.push({ name: item.path, data: item.bytes });
    }
    const bytes = zipStore(entries);
    const url = URL.createObjectURL(new Blob([bytes.buffer], { type: "application/zip" }));
    triggerDownload(url, "txt-kept.zip");
    window.setTimeout(() => URL.revokeObjectURL(url), 4000);
  } catch {
    error.value = t("tools.txt-file-dedupe.errorZip");
  } finally {
    busy.value = false;
  }
}

function groupLabel(file: TxtFileInfo, keeper: string): string {
  return file.path === keeper ? t("tools.txt-file-dedupe.keep") : t("tools.txt-file-dedupe.remove");
}
</script>

<template>
  <div class="tool-stack">
    <section class="hy-panel">
      <div class="hy-panel__head">
        <h2>{{ t("common.tool.input") }}</h2>
        <div class="hy-panel__actions">
          <button id="td-sample" type="button" class="hy-btn hy-btn--ghost" @click="loadSample">
            {{ t("common.tool.actions.sample") }}
          </button>
          <button id="td-clear" type="button" class="hy-btn hy-btn--ghost" :disabled="items.length === 0" @click="clearAll">
            {{ t("common.tool.actions.clear") }}
          </button>
        </div>
      </div>
      <p class="hy-note">{{ t("tools.txt-file-dedupe.hint") }}</p>
      <div class="hy-file-row">
        <input
          ref="fileInput"
          id="td-files"
          class="td-native"
          type="file"
          multiple
          accept=".txt,text/plain"
          tabindex="-1"
          aria-hidden="true"
          @change="onFiles"
        />
        <input
          ref="folderInput"
          id="td-folder"
          class="td-native"
          type="file"
          webkitdirectory
          multiple
          tabindex="-1"
          aria-hidden="true"
          @change="onFolder"
        />
        <button id="td-choose" type="button" class="hy-btn hy-btn--ghost" :disabled="busy" @click="chooseFiles">
          {{ t("tools.txt-file-dedupe.chooseFiles") }}
        </button>
        <button id="td-choose-folder" type="button" class="hy-btn hy-btn--ghost" :disabled="busy" @click="chooseFolder">
          {{ t("tools.txt-file-dedupe.chooseFolder") }}
        </button>
        <span class="td-picked">{{ t("tools.txt-file-dedupe.picked", { count: items.length }) }}</span>
      </div>

      <div class="td-grid">
        <div class="hy-field hy-field--plain">
          <label for="td-min">{{ t("tools.txt-file-dedupe.minKb") }}</label>
          <input id="td-min" v-model="minKb" class="hy-input" type="text" inputmode="decimal" autocomplete="off" />
        </div>
        <div class="hy-field hy-field--plain">
          <label for="td-max">{{ t("tools.txt-file-dedupe.maxKb") }}</label>
          <input id="td-max" v-model="maxKb" class="hy-input" type="text" inputmode="decimal" autocomplete="off" />
        </div>
        <div class="hy-field hy-field--plain">
          <label for="td-strategy">{{ t("tools.txt-file-dedupe.strategy") }}</label>
          <select id="td-strategy" v-model="strategy" class="hy-select">
            <option value="newest">{{ t("tools.txt-file-dedupe.strategyNewest") }}</option>
            <option value="oldest">{{ t("tools.txt-file-dedupe.strategyOldest") }}</option>
            <option value="shortest">{{ t("tools.txt-file-dedupe.strategyShortest") }}</option>
          </select>
        </div>
      </div>
      <div class="td-checks">
        <label class="hy-check">
          <input id="td-recursive" v-model="recursive" type="checkbox" />
          <span>{{ t("tools.txt-file-dedupe.recursive") }}</span>
        </label>
        <label class="hy-check">
          <input id="td-exclude" v-model="excludeOutOfRange" type="checkbox" />
          <span>{{ t("tools.txt-file-dedupe.excludeOut") }}</span>
        </label>
      </div>
      <p class="hy-note">{{ t("tools.txt-file-dedupe.sizeNote") }}</p>
      <p v-if="error" class="hy-error" role="alert" id="td-error">{{ error }}</p>
      <p v-else-if="rangeError" class="hy-error" role="alert" id="td-error">{{ rangeError }}</p>
    </section>

    <section class="hy-panel">
      <div class="hy-panel__head">
        <h2>{{ t("common.tool.output") }}</h2>
        <div class="hy-panel__actions">
          <button id="td-csv" type="button" class="hy-btn" :disabled="!okResult || okResult.candidates.length === 0" @click="downloadCsv">
            {{ t("tools.txt-file-dedupe.downloadCsv") }}
          </button>
          <button id="td-zip" type="button" class="hy-btn hy-btn--primary" :disabled="busy || !okResult || okResult.files.length === 0" @click="downloadZip">
            {{ t("tools.txt-file-dedupe.downloadZip") }}
          </button>
        </div>
      </div>
      <p v-if="!result" class="hy-note" id="td-empty">{{ t("tools.txt-file-dedupe.empty") }}</p>
      <template v-else-if="okResult">
        <div id="td-summary" class="td-stats">
          <span class="td-stat">{{ t("tools.txt-file-dedupe.statTxt") }} <b id="td-txt-count">{{ okResult.stats.txtCount }}</b></span>
          <span class="td-stat">{{ t("tools.txt-file-dedupe.statNested") }} <b id="td-nested-count">{{ okResult.stats.nestedCount }}</b></span>
          <span class="td-stat">{{ t("tools.txt-file-dedupe.statGroup") }} <b id="td-group-count">{{ okResult.stats.exactGroupCount }}</b></span>
          <span class="td-stat">{{ t("tools.txt-file-dedupe.statDup") }} <b id="td-dup-count">{{ okResult.stats.duplicateCount }}</b></span>
          <span class="td-stat">{{ t("tools.txt-file-dedupe.statSizeOut") }} <b id="td-sizeout-count">{{ okResult.stats.sizeOutCount }}</b></span>
          <span class="td-stat">{{ t("tools.txt-file-dedupe.statTitle") }} <b id="td-title-count">{{ okResult.stats.titleGroupCount }}</b></span>
          <span class="td-stat">{{ t("tools.txt-file-dedupe.statCandidate") }} <b id="td-candidate-count">{{ okResult.stats.candidateCount }}</b></span>
          <span class="td-stat">{{ t("tools.txt-file-dedupe.statKept") }} <b id="td-kept-count">{{ okResult.stats.keptCount }}</b></span>
        </div>

        <div v-if="okResult.sizeOut.length > 0" class="td-section">
          <h3>{{ t("tools.txt-file-dedupe.sizeOutTitle", { min: minKb, max: maxKb, count: okResult.sizeOut.length }) }}</h3>
          <p class="hy-note">{{ excludeOutOfRange ? t("tools.txt-file-dedupe.sizeOutExcluded") : t("tools.txt-file-dedupe.sizeOutKept") }}</p>
          <div id="td-sizeout" class="td-list">
            <div v-for="item in okResult.sizeOut" :key="item.path" class="td-row td-sizeout-row">
              <span class="td-size">{{ formatBytes(item.size) }}</span>
              <span class="hy-code td-path">{{ item.path }}</span>
            </div>
          </div>
        </div>

        <div class="td-section">
          <h3>{{ t("tools.txt-file-dedupe.groupsTitle") }}</h3>
          <p v-if="okResult.exactGroups.length === 0" class="hy-note" id="td-no-groups">{{ t("tools.txt-file-dedupe.noGroups") }}</p>
          <div v-else id="td-groups" class="td-groups">
            <div v-for="group in okResult.exactGroups" :key="group.id" class="td-group" :data-group="group.id">
              <div class="td-group-head">
                <span class="hy-code">{{ t("tools.txt-file-dedupe.groupPrefix", { id: group.id }) }}</span>
                <span class="td-group-title">{{ group.title || t("tools.txt-file-dedupe.noTitle") }}</span>
                <span class="hy-note">{{ t("tools.txt-file-dedupe.groupMeta", { count: group.files.length, chars: group.chars, freed: formatBytes(group.bytesFreed) }) }}</span>
              </div>
              <div
                v-for="file in group.files"
                :key="file.path"
                class="td-row td-group-row"
                :class="{ 'is-keeper': file.path === group.keeper, 'is-extra': file.path !== group.keeper }"
              >
                <span class="td-tag" :class="{ 'td-tag--keep': file.path === group.keeper }">{{ groupLabel(file, group.keeper) }}</span>
                <span class="hy-code td-path">{{ file.path }}</span>
                <span class="td-size">{{ formatBytes(file.size) }}</span>
                <span class="td-time">{{ formatTime(file.mtime) }}</span>
              </div>
            </div>
          </div>
        </div>

        <div v-if="okResult.titleGroups.length > 0" class="td-section">
          <h3>{{ t("tools.txt-file-dedupe.titleGroupsTitle", { count: okResult.titleGroups.length }) }}</h3>
          <div id="td-title-groups" class="td-groups">
            <div v-for="group in okResult.titleGroups" :key="group.title" class="td-title-group">
              <div class="td-group-head">
                <span class="td-group-title">{{ group.title }}</span>
                <span class="hy-note">{{ t("tools.txt-file-dedupe.titleGroupMeta", { count: group.files.length }) }}</span>
              </div>
              <div v-for="file in group.files" :key="file.path" class="td-row">
                <span class="hy-code td-path">{{ file.path }}</span>
                <span class="td-size">{{ t("tools.txt-file-dedupe.chars", { count: file.chars }) }}</span>
              </div>
            </div>
          </div>
        </div>

        <div v-if="okResult.emptyFiles.length || okResult.unreadableFiles.length || okResult.skippedLarge.length" class="td-section" id="td-other">
          <h3>{{ t("tools.txt-file-dedupe.otherTitle") }}</h3>
          <ul class="td-other-list">
            <li v-for="item in okResult.emptyFiles" :key="`e-${item.path}`">{{ t("tools.txt-file-dedupe.otherEmpty") }} <span class="hy-code">{{ item.path }}</span></li>
            <li v-for="item in okResult.unreadableFiles" :key="`u-${item.path}`">{{ t("tools.txt-file-dedupe.otherUnreadable") }} <span class="hy-code">{{ item.path }}</span></li>
            <li v-for="item in okResult.skippedLarge" :key="`l-${item.path}`">{{ t("tools.txt-file-dedupe.otherLarge") }} <span class="hy-code">{{ item.path }}</span></li>
          </ul>
        </div>
        <p class="hy-note" id="td-browser-note">{{ t("tools.txt-file-dedupe.browserNote") }}</p>
      </template>
      <p v-if="error" class="hy-error" role="alert">{{ error }}</p>
    </section>
  </div>
</template>

<style scoped>
.td-native {
  display: none;
}
.td-picked {
  font-size: 13px;
  opacity: 0.75;
}
.td-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(150px, 1fr));
  gap: 12px;
  margin-top: 14px;
}
.td-checks {
  display: flex;
  flex-wrap: wrap;
  gap: 16px;
  margin-top: 14px;
}
.td-stats {
  display: flex;
  flex-wrap: wrap;
  gap: 8px 18px;
  margin-bottom: 14px;
  font-size: 13px;
}
.td-stat b {
  font-weight: 600;
}
.td-section {
  margin-top: 16px;
}
.td-section h3 {
  margin: 0 0 6px;
  font-size: 14px;
  font-weight: 500;
}
.td-list,
.td-groups {
  display: grid;
  gap: 8px;
}
.td-row {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px 12px;
  font-size: 13px;
  padding: 4px 0;
}
.td-path {
  flex: 1 1 240px;
  word-break: break-all;
}
.td-size,
.td-time {
  flex: none;
  opacity: 0.75;
  font-size: 12px;
}
.td-group {
  border: 1px solid var(--hy-border);
  border-radius: 10px;
  padding: 10px 12px;
}
.td-group-head {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px 10px;
  margin-bottom: 4px;
}
.td-group-title {
  font-weight: 500;
  max-width: 360px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.td-tag {
  flex: none;
  font-size: 12px;
  padding: 1px 8px;
  border-radius: 999px;
  border: 1px solid var(--hy-border);
}
.td-tag--keep {
  font-weight: 500;
}
.td-other-list {
  margin: 0;
  padding-left: 18px;
  font-size: 13px;
  display: grid;
  gap: 4px;
}
</style>
