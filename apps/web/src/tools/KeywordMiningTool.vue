<script setup lang="ts">
import { computed, onBeforeUnmount, ref, shallowRef } from "vue";
import { useI18n } from "vue-i18n";
import {
  KEYWORD_MINING_DEFAULT_CONCURRENCY,
  KEYWORD_MINING_DEFAULT_DEPTH,
  KEYWORD_MINING_DEFAULT_INTERVAL_MS,
  KEYWORD_MINING_DEFAULT_LIMIT,
  KEYWORD_MINING_DEFAULT_MAX_LENGTH,
  KEYWORD_MINING_DEFAULT_PER_FILE,
  KEYWORD_MINING_MAX_CONCURRENCY,
  KEYWORD_MINING_MAX_DEPTH,
  KEYWORD_MINING_MAX_INTERVAL_MS,
  KEYWORD_MINING_MAX_LENGTH,
  KEYWORD_MINING_MAX_LIMIT,
  KEYWORD_MINING_MAX_PER_FILE,
  KEYWORD_SOURCES,
  KEYWORD_SOURCE_IDS,
  KEYWORD_TEMPLATE_TOKEN,
  buildKeywordExportFiles,
  buildKeywordSourceUrl,
  decodeSuggestBytes,
  expandKeywordsWithTemplates,
  isKeywordSourceAvailable,
  keywordSourceHeaders,
  keywordsToText,
  parseKeywordSuggestions,
  parseKeywordTemplates,
  parseWordList,
  resolveKeywordFilePrefix,
  runKeywordMining,
  splitKeywordSeeds,
  validateKeywordMiningSetup,
  validateLocalExpandSetup,
  type KeywordMiningField,
  type KeywordMiningOptions,
  type KeywordMiningStats,
  type KeywordRowOrigin,
  type KeywordSourceId,
  type LocalExpandField,
  type MiningRow,
} from "@haoyang/seo-tools";
import { decodeTxtBytes, zipStore, type ZipEntry } from "@haoyang/file-tools";
import { appFetch, isDesktopApp } from "./nativeFetch";
import { triggerDownload } from "./imageRuntime";

const { t } = useI18n();
const desktop = isDesktopApp();

const MAX_SHOWN = 300;
const FETCH_TIMEOUT_MS = 8000;
const FLUSH_MS = 140;
const SAMPLE_SEED = "古人";
const SAMPLE_TEMPLATES = [
  "{词}是什么",
  "{词}怎么读",
  "{词}是什么意思",
  "{词}多少钱",
  "{词}图片",
  "{词}大全",
  "{词}有哪些",
  "{词}怎么用",
  "{词}是哪里的",
  "{词}的历史",
  "{词}的拼音",
  "{词}的近义词",
  "{词}英文怎么说",
  "{词}读音",
  "{词}的功效与作用",
  "{词}的做法",
  "{词}价格",
  "{词}在哪里",
  "{词}排行榜",
  "{词}新闻",
  "怎么{词}",
  "什么是{词}",
  "{词}怎么样",
  "{词}好吗",
  "{词}适合什么人",
].join("\n");
const DEPTH_OPTIONS = Array.from({ length: KEYWORD_MINING_MAX_DEPTH }, (_, i) => i + 1);
const CONCURRENCY_OPTIONS = Array.from({ length: KEYWORD_MINING_MAX_CONCURRENCY }, (_, i) => i + 1);

type Mode = "online" | "offline";

const SOURCE_LABEL_KEYS: Record<KeywordRowOrigin, string> = {
  "baidu-pc": "tools.keyword-mining.sourceBaiduPc",
  "baidu-mobile": "tools.keyword-mining.sourceBaiduMobile",
  "sogou-pc": "tools.keyword-mining.sourceSogouPc",
  "so360-pc": "tools.keyword-mining.sourceSo360Pc",
  "so360-mobile": "tools.keyword-mining.sourceSo360Mobile",
  toutiao: "tools.keyword-mining.sourceToutiao",
  bing: "tools.keyword-mining.sourceBing",
  google: "tools.keyword-mining.sourceGoogle",
  seed: "tools.keyword-mining.sourceSeed",
  template: "tools.keyword-mining.sourceTemplate",
};

function blankStats(): KeywordMiningStats {
  return { requests: 0, failed: 0, candidates: 0, accepted: 0, skipped: 0, stopped: false, suspendedSources: [], found: 0 };
}

function initialSelected(): Record<KeywordSourceId, boolean> {
  const map = {} as Record<KeywordSourceId, boolean>;
  for (const source of KEYWORD_SOURCES) {
    const available = isKeywordSourceAvailable(source.id, desktop);
    map[source.id] = available && (source.jsonp || source.id !== "google");
  }
  return map;
}

const mode = ref<Mode>("online");
const seedsInput = ref("");
const templatesInput = ref(SAMPLE_TEMPLATES);
const blockInput = ref("");
const requireInput = ref("");
const maxLengthText = ref(String(KEYWORD_MINING_DEFAULT_MAX_LENGTH));
const limitText = ref(String(KEYWORD_MINING_DEFAULT_LIMIT));
const perFileText = ref(String(KEYWORD_MINING_DEFAULT_PER_FILE));
const depthText = ref(String(KEYWORD_MINING_DEFAULT_DEPTH));
const concurrencyText = ref(String(KEYWORD_MINING_DEFAULT_CONCURRENCY));
const intervalText = ref(String(KEYWORD_MINING_DEFAULT_INTERVAL_MS));
const prefixInput = ref("");
const selected = ref<Record<KeywordSourceId, boolean>>(initialSelected());

const rows = shallowRef<MiningRow[]>([]);
const stats = ref<KeywordMiningStats>(blankStats());
const suspended = ref<KeywordSourceId[]>([]);
const running = ref(false);
const zipping = ref(false);
const error = ref("");
const info = ref("");
const importNote = ref("");
const runSeeds = ref<string[]>([]);
const runMode = ref<Mode>("online");

const encoder = new TextEncoder();
let abortController: AbortController | null = null;
let liveRows: MiningRow[] = [];
let pendingStats: KeywordMiningStats | null = null;
let flushTimer = 0;
let importTimer = 0;

const sourceList = KEYWORD_SOURCES;
const selectedSources = computed<KeywordSourceId[]>(() => KEYWORD_SOURCE_IDS.filter((id) => isKeywordSourceAvailable(id, desktop) && selected.value[id]));
const shownRows = computed(() => rows.value.slice(0, MAX_SHOWN));
const summaryText = computed(() => t("tools.keyword-mining.summary", { count: rows.value.length }));
const statsText = computed(() =>
  t("tools.keyword-mining.stats", {
    requests: stats.value.requests,
    failed: stats.value.failed,
    candidates: stats.value.candidates,
    skipped: stats.value.skipped,
  })
);
const suspendedText = computed(() =>
  suspended.value.length === 0 ? "" : t("tools.keyword-mining.suspended", { sources: suspended.value.map(originLabel).join(" / ") })
);
const statusText = computed(() => {
  if (running.value) {
    return t("tools.keyword-mining.runningStatus", { found: rows.value.length, requests: stats.value.requests });
  }
  return info.value;
});
const envNote = computed(() => {
  if (mode.value === "offline") return t("tools.keyword-mining.offlineNote", { token: KEYWORD_TEMPLATE_TOKEN });
  return desktop ? t("tools.keyword-mining.desktopNote") : t("tools.keyword-mining.webNote");
});

function originLabel(origin: KeywordRowOrigin): string {
  return t(SOURCE_LABEL_KEYS[origin]);
}

function sourceAvailable(id: KeywordSourceId): boolean {
  return isKeywordSourceAvailable(id, desktop);
}

function toNumber(text: string | number): number {
  return Number(String(text).trim());
}

function fieldMessage(field: KeywordMiningField): string {
  switch (field) {
    case "seeds":
      return t("tools.keyword-mining.errorSeeds");
    case "sources":
      return t("tools.keyword-mining.errorSources");
    case "limit":
      return t("tools.keyword-mining.errorLimit", { max: KEYWORD_MINING_MAX_LIMIT });
    case "maxLength":
      return t("tools.keyword-mining.errorMaxLength", { max: KEYWORD_MINING_MAX_LENGTH });
    case "depth":
      return t("tools.keyword-mining.errorDepth", { max: KEYWORD_MINING_MAX_DEPTH });
    case "concurrency":
      return t("tools.keyword-mining.errorConcurrency", { max: KEYWORD_MINING_MAX_CONCURRENCY });
    case "intervalMs":
      return t("tools.keyword-mining.errorInterval", { max: KEYWORD_MINING_MAX_INTERVAL_MS });
  }
}

function localFieldMessage(field: LocalExpandField): string {
  if (field === "templates") return t("tools.keyword-mining.errorTemplates", { token: KEYWORD_TEMPLATE_TOKEN });
  return fieldMessage(field);
}

function chooseMode(next: Mode): void {
  if (running.value || mode.value === next) return;
  mode.value = next;
  error.value = "";
  info.value = "";
  importNote.value = "";
  rows.value = [];
  stats.value = blankStats();
  suspended.value = [];
}

function fillSample(): void {
  if (running.value) return;
  seedsInput.value = SAMPLE_SEED;
  if (mode.value === "offline") templatesInput.value = SAMPLE_TEMPLATES;
  error.value = "";
  info.value = "";
}

function clearAll(): void {
  if (running.value) abortController?.abort();
  seedsInput.value = "";
  blockInput.value = "";
  requireInput.value = "";
  prefixInput.value = "";
  rows.value = [];
  stats.value = blankStats();
  suspended.value = [];
  error.value = "";
  info.value = "";
  importNote.value = "";
  runSeeds.value = [];
}

function toggleSource(id: KeywordSourceId, event: Event): void {
  selected.value = { ...selected.value, [id]: (event.target as HTMLInputElement).checked };
}

function formatImportNote(count: number): void {
  importNote.value = t("tools.keyword-mining.importDone", { count });
  if (importTimer !== 0) window.clearTimeout(importTimer);
  importTimer = window.setTimeout(() => {
    importTimer = 0;
    importNote.value = "";
  }, 4000);
}

function chooseTemplateFile(): void {
  if (running.value) return;
  document.getElementById("km-template-file")?.click();
}

function decodeTemplateBytes(bytes: Uint8Array): string {
  try {
    return decodeTxtBytes(bytes);
  } catch {
    return new TextDecoder("utf-8").decode(bytes);
  }
}

async function onTemplateFile(event: Event): Promise<void> {
  const input = event.target as HTMLInputElement;
  const file = input.files?.[0];
  input.value = "";
  if (!file) return;
  error.value = "";
  try {
    const text = decodeTemplateBytes(new Uint8Array(await file.arrayBuffer()));
    const lines = parseKeywordTemplates(text);
    if (lines.length === 0) {
      error.value = t("tools.keyword-mining.importEmpty");
      return;
    }
    const existing = templatesInput.value.trim();
    templatesInput.value = existing === "" ? lines.join("\n") : `${existing}\n${lines.join("\n")}`;
    formatImportNote(lines.length);
  } catch {
    error.value = t("tools.keyword-mining.errorRead");
  }
}

// ----- 在线联想请求传输：桌面端原生 HTTP，网页端 <script> 回调 -----

async function fetchNative(source: KeywordSourceId, keyword: string, signal: AbortSignal): Promise<string[]> {
  const controller = new AbortController();
  const onAbort = (): void => controller.abort();
  if (signal.aborted) controller.abort();
  else signal.addEventListener("abort", onAbort, { once: true });
  const timer = window.setTimeout(() => controller.abort(), FETCH_TIMEOUT_MS);
  try {
    const url = buildKeywordSourceUrl(source, keyword, { callback: "haoyang_cb" });
    const res = await appFetch(url, { method: "GET", headers: keywordSourceHeaders(source), signal: controller.signal });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const buffer = await res.arrayBuffer();
    const text = decodeSuggestBytes(new Uint8Array(buffer), res.headers.get("content-type") ?? "");
    return parseKeywordSuggestions(source, text);
  } finally {
    window.clearTimeout(timer);
    signal.removeEventListener("abort", onAbort);
  }
}

type JsonpHandler = (payload: unknown) => void;
let jsonpSeq = 0;
let bridgesInstalled = false;
let baiduSugHandler: JsonpHandler | null = null;
let sogouSugHandler: JsonpHandler | null = null;
const activeScripts = new Set<HTMLScriptElement>();

function installJsonpBridges(): void {
  if (bridgesInstalled) return;
  bridgesInstalled = true;
  const host = window as unknown as { baidu?: { sug?: JsonpHandler }; sogou?: { sug?: JsonpHandler } };
  if (!host.baidu || typeof host.baidu !== "object") host.baidu = {};
  host.baidu.sug = (payload) => {
    baiduSugHandler?.(payload);
  };
  if (!host.sogou || typeof host.sogou !== "object") host.sogou = {};
  host.sogou.sug = (payload) => {
    sogouSugHandler?.(payload);
  };
}

function fetchJsonp(source: KeywordSourceId, keyword: string, signal: AbortSignal): Promise<string[]> {
  if (!isKeywordSourceAvailable(source, false)) return Promise.reject(new Error("jsonp-unavailable"));
  if (signal.aborted) return Promise.reject(new DOMException("aborted", "AbortError"));
  installJsonpBridges();
  return new Promise<string[]>((resolve, reject) => {
    const script = document.createElement("script");
    script.async = true;
    script.referrerPolicy = "no-referrer";
    let settled = false;
    let timer = 0;
    let callbackName = "";
    let handler: JsonpHandler | null = null;

    const cleanup = (): void => {
      window.clearTimeout(timer);
      signal.removeEventListener("abort", onAbort);
      script.onload = null;
      script.onerror = null;
      if (script.parentNode) script.parentNode.removeChild(script);
      activeScripts.delete(script);
      if (baiduSugHandler === handler) baiduSugHandler = null;
      if (sogouSugHandler === handler) sogouSugHandler = null;
      // 迟到的脚本仍可能调用回调，替换为空函数避免报未定义
      if (callbackName !== "") (window as unknown as Record<string, unknown>)[callbackName] = () => {};
    };
    const finish = (payload: unknown): void => {
      if (settled) return;
      settled = true;
      cleanup();
      let text = "";
      try {
        text = JSON.stringify(payload ?? null);
      } catch {
        text = "";
      }
      resolve(parseKeywordSuggestions(source, text));
    };
    const fail = (reason: unknown): void => {
      if (settled) return;
      settled = true;
      cleanup();
      reject(reason instanceof Error ? reason : new Error(String(reason)));
    };
    const onAbort = (): void => fail(new DOMException("aborted", "AbortError"));
    timer = window.setTimeout(() => fail(new Error("timeout")), FETCH_TIMEOUT_MS);
    signal.addEventListener("abort", onAbort, { once: true });
    script.onerror = () => fail(new Error("script-error"));
    // 脚本加载完但回调没有执行（空结果或接口变化）时按空结果处理
    script.onload = () => {
      window.setTimeout(() => {
        if (!settled) finish(null);
      }, 0);
    };

    let url: string;
    if (source === "baidu-pc" || source === "so360-pc") {
      jsonpSeq += 1;
      callbackName = `__haoyangKmCb${jsonpSeq}`;
      (window as unknown as Record<string, unknown>)[callbackName] = (payload: unknown) => finish(payload);
      url = buildKeywordSourceUrl(source, keyword, { callback: callbackName });
    } else if (source === "baidu-mobile") {
      handler = (payload) => finish(payload);
      baiduSugHandler = handler;
      url = buildKeywordSourceUrl(source, keyword);
    } else {
      handler = (payload) => finish(payload);
      sogouSugHandler = handler;
      url = buildKeywordSourceUrl(source, keyword);
    }
    activeScripts.add(script);
    script.src = url;
    document.head.appendChild(script);
  });
}

function fetchSuggestions(source: KeywordSourceId, keyword: string, signal: AbortSignal): Promise<string[]> {
  return desktop ? fetchNative(source, keyword, signal) : fetchJsonp(source, keyword, signal);
}

// ----- 运行与进度刷新 -----

function cancelFlush(): void {
  if (flushTimer !== 0) {
    window.clearTimeout(flushTimer);
    flushTimer = 0;
  }
}

function flushLive(): void {
  flushTimer = 0;
  if (pendingStats) {
    stats.value = pendingStats;
    suspended.value = [...pendingStats.suspendedSources];
    pendingStats = null;
  }
  rows.value = liveRows.slice();
}

function scheduleFlush(): void {
  if (flushTimer !== 0) return;
  flushTimer = window.setTimeout(flushLive, FLUSH_MS);
}

async function startOnline(): Promise<void> {
  const seeds = splitKeywordSeeds(seedsInput.value);
  const sources = selectedSources.value;
  const limit = toNumber(limitText.value);
  const maxLength = toNumber(maxLengthText.value);
  const depth = toNumber(depthText.value);
  const concurrency = toNumber(concurrencyText.value);
  const intervalMs = toNumber(intervalText.value);
  const invalid = validateKeywordMiningSetup({ seeds, sources, limit, maxLength, depth, concurrency, intervalMs });
  if (invalid) {
    error.value = fieldMessage(invalid);
    return;
  }
  const options: KeywordMiningOptions = {
    seeds,
    sources,
    limit,
    depth,
    concurrency,
    intervalMs,
    filter: { blockWords: parseWordList(blockInput.value), requireWords: parseWordList(requireInput.value), maxLength },
  };
  runMode.value = "online";
  runSeeds.value = seeds;
  running.value = true;
  error.value = "";
  info.value = "";
  liveRows = [];
  pendingStats = null;
  rows.value = [];
  stats.value = blankStats();
  suspended.value = [];
  const controller = new AbortController();
  abortController = controller;
  try {
    const result = await runKeywordMining(options, fetchSuggestions, {
      signal: controller.signal,
      onRow: (row) => {
        liveRows.push(row);
        scheduleFlush();
      },
      onProgress: (snapshot) => {
        pendingStats = snapshot;
        scheduleFlush();
      },
    });
    cancelFlush();
    rows.value = result.rows;
    stats.value = result.stats;
    suspended.value = [...result.stats.suspendedSources];
    if (result.stats.stopped) info.value = t("tools.keyword-mining.stopped", { found: result.rows.length });
    else info.value = t("tools.keyword-mining.done", { found: result.rows.length });
    if (!result.stats.stopped && suspended.value.length >= sources.length) {
      info.value = `${info.value} ${t("tools.keyword-mining.allSourcesFailed")}`;
    }
  } catch {
    cancelFlush();
    rows.value = liveRows.slice();
    error.value = t("tools.keyword-mining.errorRun");
  } finally {
    running.value = false;
    abortController = null;
  }
}

function startOffline(): void {
  const seeds = splitKeywordSeeds(seedsInput.value);
  const templates = parseKeywordTemplates(templatesInput.value);
  const limit = toNumber(limitText.value);
  const maxLength = toNumber(maxLengthText.value);
  const invalid = validateLocalExpandSetup({ seeds, templates, limit, maxLength });
  if (invalid) {
    error.value = localFieldMessage(invalid);
    return;
  }
  error.value = "";
  const result = expandKeywordsWithTemplates(seeds, templates, {
    blockWords: parseWordList(blockInput.value),
    requireWords: parseWordList(requireInput.value),
    maxLength,
    limit,
  });
  runMode.value = "offline";
  runSeeds.value = seeds;
  rows.value = result.rows;
  stats.value = { ...blankStats(), accepted: result.rows.length, found: result.rows.length };
  suspended.value = [];
  const done = t("tools.keyword-mining.localDone", { found: result.rows.length });
  info.value = result.truncated ? `${done} ${t("tools.keyword-mining.localTruncated")}` : done;
}

function start(): void {
  if (running.value) return;
  info.value = "";
  if (mode.value === "online") void startOnline();
  else startOffline();
}

function stopRun(): void {
  abortController?.abort();
}

// ----- 导出 -----

function keywordList(): string[] {
  return rows.value.map((row) => row.keyword);
}

function currentPerFile(): number | null {
  const value = toNumber(perFileText.value);
  return Number.isInteger(value) && value >= 1 && value <= KEYWORD_MINING_MAX_PER_FILE ? value : null;
}

function currentPrefix(): string {
  return resolveKeywordFilePrefix(prefixInput.value, runSeeds.value);
}

function downloadTxt(): void {
  if (rows.value.length === 0) return;
  if (currentPerFile() === null) {
    error.value = t("tools.keyword-mining.errorPerFile", { max: KEYWORD_MINING_MAX_PER_FILE });
    return;
  }
  error.value = "";
  const blob = new Blob([keywordsToText(keywordList())], { type: "text/plain;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  triggerDownload(url, `${currentPrefix()}.txt`);
  window.setTimeout(() => URL.revokeObjectURL(url), 4000);
}

async function downloadZip(): Promise<void> {
  if (zipping.value || rows.value.length === 0) return;
  const perFile = currentPerFile();
  if (perFile === null) {
    error.value = t("tools.keyword-mining.errorPerFile", { max: KEYWORD_MINING_MAX_PER_FILE });
    return;
  }
  error.value = "";
  zipping.value = true;
  await new Promise<void>((resolve) => window.setTimeout(resolve, 20));
  try {
    const prefix = currentPrefix();
    const files = buildKeywordExportFiles(keywordList(), perFile, prefix);
    if (files.length > 0xffff) throw new Error("too-many-files");
    const entries: ZipEntry[] = files.map((file) => ({ name: file.name, data: encoder.encode(file.content) }));
    const bytes = zipStore(entries);
    const url = URL.createObjectURL(new Blob([bytes.buffer], { type: "application/zip" }));
    triggerDownload(url, `${prefix}.zip`);
    window.setTimeout(() => URL.revokeObjectURL(url), 4000);
  } catch {
    error.value = t("tools.keyword-mining.errorZip");
  } finally {
    zipping.value = false;
  }
}

onBeforeUnmount(() => {
  abortController?.abort();
  if (flushTimer !== 0) {
    window.clearTimeout(flushTimer);
    flushTimer = 0;
  }
  if (importTimer !== 0) {
    window.clearTimeout(importTimer);
    importTimer = 0;
  }
  for (const script of [...activeScripts]) {
    if (script.parentNode) script.parentNode.removeChild(script);
  }
  activeScripts.clear();
});
</script>

<template>
  <div class="tool-stack">
    <section class="hy-panel">
      <div class="hy-panel__head">
        <h2>{{ t("common.tool.input") }}</h2>
        <div class="hy-panel__actions">
          <button
            id="km-mode-online"
            type="button"
            class="hy-btn"
            :class="{ 'hy-btn--active': mode === 'online' }"
            :aria-pressed="mode === 'online'"
            :disabled="running"
            @click="chooseMode('online')"
          >
            {{ t("tools.keyword-mining.modeOnline") }}
          </button>
          <button
            id="km-mode-offline"
            type="button"
            class="hy-btn"
            :class="{ 'hy-btn--active': mode === 'offline' }"
            :aria-pressed="mode === 'offline'"
            :disabled="running"
            @click="chooseMode('offline')"
          >
            {{ t("tools.keyword-mining.modeOffline") }}
          </button>
        </div>
      </div>
      <p class="hy-note">{{ t("tools.keyword-mining.hint") }}</p>
      <p id="km-env-note" class="hy-note">{{ envNote }}</p>

      <div class="hy-field hy-field--plain km-field">
        <label for="km-seeds">{{ t("tools.keyword-mining.seedsLabel") }}</label>
        <textarea
          id="km-seeds"
          v-model="seedsInput"
          class="hy-textarea hy-textarea--short hy-code"
          :placeholder="t('tools.keyword-mining.seedsPlaceholder')"
          spellcheck="false"
        />
      </div>

      <template v-if="mode === 'online'">
        <div class="km-block" id="km-online-opts">
          <div class="km-label">{{ t("tools.keyword-mining.sourcesLabel") }}</div>
          <div id="km-sources" class="km-sources">
            <label
              v-for="source in sourceList"
              :key="source.id"
              class="hy-check km-source"
              :class="{ 'is-disabled': !sourceAvailable(source.id) }"
            >
              <input
                :id="`km-source-${source.id}`"
                type="checkbox"
                :checked="selected[source.id]"
                :disabled="running || !sourceAvailable(source.id)"
                @change="toggleSource(source.id, $event)"
              />
              <span>{{ t(SOURCE_LABEL_KEYS[source.id]) }}</span>
              <span v-if="!sourceAvailable(source.id)" class="km-tag">{{ t("tools.keyword-mining.desktopOnly") }}</span>
            </label>
          </div>
          <div class="km-grid">
            <div class="hy-field hy-field--plain">
              <label for="km-depth">{{ t("tools.keyword-mining.depthLabel") }}</label>
              <select id="km-depth" v-model="depthText" class="hy-select">
                <option v-for="n in DEPTH_OPTIONS" :key="n" :value="String(n)">{{ n }}</option>
              </select>
            </div>
            <div class="hy-field hy-field--plain">
              <label for="km-concurrency">{{ t("tools.keyword-mining.concurrencyLabel") }}</label>
              <select id="km-concurrency" v-model="concurrencyText" class="hy-select">
                <option v-for="n in CONCURRENCY_OPTIONS" :key="n" :value="String(n)">{{ n }}</option>
              </select>
            </div>
            <div class="hy-field hy-field--plain">
              <label for="km-interval">{{ t("tools.keyword-mining.intervalLabel") }}</label>
              <input id="km-interval" v-model="intervalText" class="hy-input" type="number" inputmode="numeric" min="0" :max="KEYWORD_MINING_MAX_INTERVAL_MS" step="50" />
            </div>
          </div>
        </div>
      </template>

      <template v-else>
        <div class="km-block" id="km-offline-opts">
          <div class="km-templates-head">
            <label for="km-templates">{{ t("tools.keyword-mining.templatesLabel", { token: KEYWORD_TEMPLATE_TOKEN }) }}</label>
            <button id="km-import" type="button" class="hy-btn hy-btn--ghost" :disabled="running" @click="chooseTemplateFile">
              {{ t("tools.keyword-mining.importTemplates") }}
            </button>
            <input
              id="km-template-file"
              class="hy-hidden-input"
              type="file"
              accept=".txt,text/plain"
              tabindex="-1"
              aria-hidden="true"
              @change="onTemplateFile"
            />
          </div>
          <textarea
            id="km-templates"
            v-model="templatesInput"
            class="hy-textarea hy-textarea--short hy-code"
            :placeholder="t('tools.keyword-mining.templatesPlaceholder', { token: KEYWORD_TEMPLATE_TOKEN })"
            spellcheck="false"
          />
          <p class="hy-note">{{ t("tools.keyword-mining.templatesNote", { token: KEYWORD_TEMPLATE_TOKEN }) }}</p>
          <p v-if="importNote" id="km-import-note" class="hy-note">{{ importNote }}</p>
        </div>
      </template>

      <div class="km-grid km-grid--filters">
        <div class="hy-field hy-field--plain">
          <label for="km-block">{{ t("tools.keyword-mining.blockLabel") }}</label>
          <input id="km-block" v-model="blockInput" class="hy-input" type="text" autocomplete="off" :placeholder="t('tools.keyword-mining.blockPlaceholder')" />
        </div>
        <div class="hy-field hy-field--plain">
          <label for="km-require">{{ t("tools.keyword-mining.requireLabel") }}</label>
          <input id="km-require" v-model="requireInput" class="hy-input" type="text" autocomplete="off" :placeholder="t('tools.keyword-mining.requirePlaceholder')" />
        </div>
        <div class="hy-field hy-field--plain">
          <label for="km-maxlen">{{ t("tools.keyword-mining.maxLengthLabel") }}</label>
          <input id="km-maxlen" v-model="maxLengthText" class="hy-input" type="number" inputmode="numeric" min="1" :max="KEYWORD_MINING_MAX_LENGTH" step="1" />
        </div>
        <div class="hy-field hy-field--plain">
          <label for="km-limit">{{ t("tools.keyword-mining.limitLabel") }}</label>
          <input id="km-limit" v-model="limitText" class="hy-input" type="number" inputmode="numeric" min="1" :max="KEYWORD_MINING_MAX_LIMIT" step="100" />
        </div>
        <div class="hy-field hy-field--plain">
          <label for="km-perfile">{{ t("tools.keyword-mining.perFileLabel") }}</label>
          <input id="km-perfile" v-model="perFileText" class="hy-input" type="number" inputmode="numeric" min="1" :max="KEYWORD_MINING_MAX_PER_FILE" step="100" />
        </div>
        <div class="hy-field hy-field--plain">
          <label for="km-prefix">{{ t("tools.keyword-mining.prefixLabel") }}</label>
          <input id="km-prefix" v-model="prefixInput" class="hy-input hy-code" type="text" autocomplete="off" :placeholder="t('tools.keyword-mining.prefixPlaceholder')" />
        </div>
      </div>

      <div class="km-actions">
        <button id="km-start" type="button" class="hy-btn hy-btn--primary" :disabled="running" @click="start">
          {{ running ? t("tools.keyword-mining.running") : t("tools.keyword-mining.start") }}
        </button>
        <button id="km-stop" type="button" class="hy-btn" :disabled="!running" @click="stopRun">
          {{ t("tools.keyword-mining.stop") }}
        </button>
        <button id="km-sample" type="button" class="hy-btn hy-btn--ghost" :disabled="running" @click="fillSample">
          {{ t("common.tool.actions.sample") }}
        </button>
        <button id="km-clear" type="button" class="hy-btn hy-btn--ghost" :disabled="running" @click="clearAll">
          {{ t("common.tool.actions.clear") }}
        </button>
      </div>
      <p v-if="error" id="km-error" class="hy-error" role="alert">{{ error }}</p>
      <p v-if="statusText" id="km-status" class="hy-note">{{ statusText }}</p>
    </section>

    <section class="hy-panel">
      <div class="hy-panel__head">
        <h2>{{ t("common.tool.output") }}</h2>
        <div class="hy-panel__actions">
          <button id="km-download-txt" type="button" class="hy-btn hy-btn--ghost" :disabled="rows.length === 0 || zipping" @click="downloadTxt">
            {{ t("tools.keyword-mining.downloadTxt") }}
          </button>
          <button id="km-download-zip" type="button" class="hy-btn hy-btn--primary" :disabled="rows.length === 0 || zipping" @click="downloadZip">
            {{ zipping ? t("tools.keyword-mining.zipping") : t("tools.keyword-mining.downloadZip") }}
          </button>
        </div>
      </div>
      <p v-if="rows.length === 0 && !running" id="km-empty" class="hy-note">{{ t("tools.keyword-mining.empty") }}</p>
      <template v-else-if="rows.length > 0">
        <p id="km-summary" class="km-summary">{{ summaryText }}</p>
        <p v-if="runMode === 'online'" id="km-stats" class="hy-note">{{ statsText }}</p>
        <p v-if="suspendedText" id="km-suspended" class="hy-note">{{ suspendedText }}</p>
        <div class="km-table-wrap">
          <table class="hy-table km-table">
            <thead>
              <tr>
                <th>{{ t("tools.keyword-mining.tableIndex") }}</th>
                <th>{{ t("tools.keyword-mining.tableKeyword") }}</th>
                <th>{{ t("tools.keyword-mining.tableSource") }}</th>
                <th>{{ t("tools.keyword-mining.tableDepth") }}</th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="(row, index) in shownRows" :key="`${index}:${row.keyword}`" class="km-row" :data-origin="row.origin" :data-depth="row.depth">
                <td>{{ index + 1 }}</td>
                <td class="km-keyword">{{ row.keyword }}</td>
                <td>{{ originLabel(row.origin) }}</td>
                <td>{{ row.depth }}</td>
              </tr>
            </tbody>
          </table>
        </div>
        <p v-if="rows.length > MAX_SHOWN" id="km-shown-note" class="hy-note">
          {{ t("tools.keyword-mining.shownNote", { shown: MAX_SHOWN, total: rows.length }) }}
        </p>
        <p id="km-export-note" class="hy-note">{{ t("tools.keyword-mining.exportNote") }}</p>
      </template>
    </section>
  </div>
</template>

<style scoped>
.km-field {
  margin-top: 10px;
}
.km-block {
  margin-top: 14px;
  display: grid;
  gap: 10px;
}
.km-label {
  color: var(--hy-muted);
  font-size: 12.5px;
}
.km-sources {
  display: flex;
  flex-wrap: wrap;
  gap: 10px 16px;
}
.km-source.is-disabled {
  opacity: 0.55;
  cursor: default;
}
.km-tag {
  border: 1px solid var(--hy-border);
  border-radius: 999px;
  color: var(--hy-muted);
  padding: 1px 7px;
  font-size: 11px;
  line-height: 1.5;
}
.km-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(150px, 1fr));
  gap: 12px;
  margin-top: 4px;
}
.km-grid--filters {
  margin-top: 14px;
}
.km-templates-head {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}
.km-templates-head label {
  color: var(--hy-muted);
  font-size: 12.5px;
}
.km-actions {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  margin-top: 14px;
}
.km-summary {
  margin: 0;
  font-size: 14px;
  font-weight: 500;
}
.km-table-wrap {
  max-height: 420px;
  overflow: auto;
  border: 1px solid var(--hy-border);
  border-radius: 10px;
}
.km-table {
  margin: 0;
}
.km-table th {
  position: sticky;
  top: 0;
  background: var(--hy-surface);
  z-index: 1;
}
.km-keyword {
  word-break: break-all;
}
</style>
