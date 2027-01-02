<script setup lang="ts">
import { computed, onBeforeUnmount, ref } from "vue";
import { useI18n } from "vue-i18n";
import { CopyButton } from "@haoyang/ui";
import {
  buildUrlCollectRows,
  normalizeUrlList,
  parseCollectedPage,
  urlCollectRowsToCsv,
  urlCollectRowsToTxt,
  URL_COLLECT_DEFAULT_LIMIT,
  URL_COLLECT_MAX_LIMIT,
  type UrlCollectOptions,
  type UrlCollectPage,
  type UrlCollectRow,
} from "@haoyang/seo-tools";
import { appFetch, isDesktopApp } from "./nativeFetch";
import { triggerDownload } from "./imageRuntime";

const { t } = useI18n();
const desktop = isDesktopApp();

const URL_SAMPLE = "https://example.com\nhttps://example.com/about";
const HTML_SAMPLE = `<!doctype html>
<html>
<head><title>示例页面 &amp; 链接列表</title></head>
<body>
  <a href="/a.html">文章 A</a>
  <a href="b/index.html">文章 B</a>
  <a href="https://other.example.com/out">外站</a>
  <a href="/img/pic.JPG">图片</a>
  <a href="mailto:hi@example.com">邮件</a>
  <a href="/a.html#top">重复</a>
</body>
</html>`;
const HTML_SAMPLE_BASE = "https://example.com/list/index.html";

const mode = ref<"fetch" | "html">("fetch");
const excludeStatic = ref(true);
const stripQuery = ref(false);
const sameHostOnly = ref(false);
const limitText = ref(String(URL_COLLECT_DEFAULT_LIMIT));

const limitValue = computed<number | null>(() => {
  const n = Number(String(limitText.value).trim());
  return Number.isInteger(n) && n >= 1 && n <= URL_COLLECT_MAX_LIMIT ? n : null;
});
const options = computed<UrlCollectOptions>(() => ({
  excludeStatic: excludeStatic.value,
  stripQuery: stripQuery.value,
  sameHostOnly: sameHostOnly.value,
  limitPerPage: limitValue.value ?? URL_COLLECT_DEFAULT_LIMIT,
}));

// ----- 在线抓取 -----
const urlInput = ref("");
const includeLinks = ref(true);
const rows = ref<UrlCollectRow[]>([]);
const pages = ref<UrlCollectPage[]>([]);
const failed = ref<Array<{ url: string; message: string }>>([]);
const running = ref(false);
const error = ref("");
const info = ref("");
const skippedSeeds = ref({ invalid: 0, duplicate: 0 });
let aborted = false;
let currentController: AbortController | null = null;

// ----- 粘贴 HTML -----
const htmlInput = ref("");
const htmlBase = ref(HTML_SAMPLE_BASE);
const htmlRows = computed<UrlCollectRow[]>(() => {
  if (htmlInput.value.trim() === "") return [];
  const base = htmlBase.value.trim() || "about:blank";
  const parsed = parseCollectedPage(htmlInput.value, base, options.value);
  return buildUrlCollectRows([{ url: base, title: parsed.title, links: parsed.links }], { includeLinks: true });
});

const displayRows = computed<UrlCollectRow[]>(() => (mode.value === "fetch" ? rows.value : htmlRows.value));
const displayCount = computed(() => displayRows.value.length);
const pageCount = computed(() => {
  if (mode.value === "fetch") return pages.value.length;
  return htmlRows.value.length > 0 ? 1 : 0;
});
const shownRows = computed(() => displayRows.value.slice(0, 300));
const summaryText = computed(() => t("tools.url-collect.summary", { pages: pageCount.value, rows: displayCount.value }));
const csvText = computed(() => {
  if (displayRows.value.length === 0) return "";
  return urlCollectRowsToCsv(displayRows.value, [
    t("tools.url-collect.colIndex"),
    t("tools.url-collect.colKind"),
    t("tools.url-collect.colUrl"),
    t("tools.url-collect.colTitle"),
    t("tools.url-collect.colSource"),
  ]);
});
const txtText = computed(() => urlCollectRowsToTxt(displayRows.value));

function chooseMode(next: "fetch" | "html"): void {
  if (next === "html") stop();
  mode.value = next;
  error.value = "";
}

function fillUrlSample(): void {
  urlInput.value = URL_SAMPLE;
  error.value = "";
}

function fillHtmlSample(): void {
  htmlInput.value = HTML_SAMPLE;
  htmlBase.value = HTML_SAMPLE_BASE;
  error.value = "";
}

function clearFetch(): void {
  if (running.value) stop();
  urlInput.value = "";
  rows.value = [];
  pages.value = [];
  failed.value = [];
  info.value = "";
  error.value = "";
}

function clearHtml(): void {
  htmlInput.value = "";
  error.value = "";
}

function stop(): void {
  if (!running.value) return;
  aborted = true;
  currentController?.abort();
}

function parseFetchError(err: unknown): string {
  if (err instanceof Error) return err.message || err.name;
  return String(err);
}

async function fetchHtml(url: string): Promise<{ finalUrl: string; html: string }> {
  const controller = new AbortController();
  currentController = controller;
  const timer = window.setTimeout(() => controller.abort(), 15000);
  try {
    const res = await appFetch(url, {
      method: "GET",
      redirect: "follow",
      headers: { Accept: "text/html,application/xhtml+xml;q=0.9,*/*;q=0.8" },
      signal: controller.signal,
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const contentType = res.headers.get("content-type") ?? "";
    const buffer = await res.arrayBuffer();
    const charset = /charset\s*=\s*["']?([^;"'\s]+)/i.exec(contentType)?.[1]?.toLowerCase() ?? "";
    const encoding = charset === "gb2312" || charset === "gbk" ? "gb18030" : charset === "" ? "utf-8" : charset;
    let html: string;
    try {
      html = new TextDecoder(encoding).decode(buffer);
    } catch {
      html = new TextDecoder("utf-8").decode(buffer);
    }
    return { finalUrl: res.url || url, html };
  } finally {
    window.clearTimeout(timer);
    if (currentController === controller) currentController = null;
  }
}

async function start(): Promise<void> {
  if (running.value) return;
  error.value = "";
  info.value = "";
  rows.value = [];
  pages.value = [];
  failed.value = [];
  skippedSeeds.value = { invalid: 0, duplicate: 0 };
  if (limitValue.value === null) {
    error.value = t("tools.url-collect.invalidLimit", { max: URL_COLLECT_MAX_LIMIT });
    return;
  }
  const parsed = normalizeUrlList(urlInput.value);
  skippedSeeds.value = { invalid: parsed.invalid, duplicate: parsed.duplicate };
  if (parsed.urls.length === 0) {
    error.value = t("tools.url-collect.noUrls");
    return;
  }
  running.value = true;
  aborted = false;
  const opts = options.value;
  try {
    for (const url of parsed.urls) {
      if (aborted) break;
      try {
        const fetched = await fetchHtml(url);
        if (aborted) break;
        const page = parseCollectedPage(fetched.html, fetched.finalUrl, opts);
        pages.value = [...pages.value, { url: fetched.finalUrl, title: page.title, links: page.links }];
        rows.value = buildUrlCollectRows(pages.value, { includeLinks: includeLinks.value });
      } catch (err) {
        if (aborted) break;
        failed.value = [...failed.value, { url, message: parseFetchError(err) }];
      }
    }
  } finally {
    running.value = false;
    currentController = null;
    if (aborted) {
      info.value = t("tools.url-collect.stopped");
    } else {
      info.value = t("tools.url-collect.fetchDone", {
        ok: pages.value.length,
        failed: failed.value.length,
        rows: rows.value.length,
        skipped: skippedSeeds.value.invalid + skippedSeeds.value.duplicate,
      });
    }
  }
}

function downloadCsv(): void {
  if (csvText.value === "") return;
  const blob = new Blob(["\uFEFF", csvText.value], { type: "text/csv;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  triggerDownload(url, "url-collect.csv");
  window.setTimeout(() => URL.revokeObjectURL(url), 4000);
}

function downloadTxt(): void {
  if (txtText.value === "") return;
  const blob = new Blob([txtText.value], { type: "text/plain;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  triggerDownload(url, "urls.txt");
  window.setTimeout(() => URL.revokeObjectURL(url), 4000);
}

onBeforeUnmount(() => {
  aborted = true;
  currentController?.abort();
});
</script>

<template>
  <div class="tool-stack">
    <section class="hy-panel">
      <div class="hy-panel__head">
        <h2>{{ t("common.tool.input") }}</h2>
        <div class="hy-panel__actions">
          <button
            id="uc-mode-fetch"
            type="button"
            class="hy-btn"
            :class="{ 'hy-btn--active': mode === 'fetch' }"
            :aria-pressed="mode === 'fetch'"
            @click="chooseMode('fetch')"
          >
            {{ t("tools.url-collect.modeFetch") }}
          </button>
          <button
            id="uc-mode-html"
            type="button"
            class="hy-btn"
            :class="{ 'hy-btn--active': mode === 'html' }"
            :aria-pressed="mode === 'html'"
            @click="chooseMode('html')"
          >
            {{ t("tools.url-collect.modeHtml") }}
          </button>
        </div>
      </div>
      <p class="hy-note">{{ t("tools.url-collect.hint") }}</p>

      <template v-if="mode === 'fetch'">
        <p class="hy-note" id="uc-cors-note">{{ desktop ? t("tools.url-collect.desktopNote") : t("tools.url-collect.webNote") }}</p>
        <div class="hy-field hy-field--plain">
          <label for="uc-urls">{{ t("tools.url-collect.urlsLabel") }}</label>
          <textarea
            id="uc-urls"
            v-model="urlInput"
            class="hy-textarea hy-textarea--short hy-code"
            :placeholder="t('tools.url-collect.urlsPlaceholder')"
            spellcheck="false"
          />
        </div>
        <div class="uc-row-actions">
          <button id="uc-sample" type="button" class="hy-btn hy-btn--ghost" :disabled="running" @click="fillUrlSample">
            {{ t("common.tool.actions.sample") }}
          </button>
          <button id="uc-clear" type="button" class="hy-btn hy-btn--ghost" :disabled="running" @click="clearFetch">
            {{ t("common.tool.actions.clear") }}
          </button>
          <button id="uc-start" type="button" class="hy-btn hy-btn--primary" :disabled="running" @click="start">
            {{ running ? t("tools.url-collect.running") : t("tools.url-collect.start") }}
          </button>
          <button id="uc-stop" type="button" class="hy-btn" :disabled="!running" @click="stop">
            {{ t("tools.url-collect.stop") }}
          </button>
          <span class="uc-picked">{{ t("tools.url-collect.limitLabel") }}</span>
          <input
            id="uc-limit"
            v-model="limitText"
            class="hy-input uc-limit"
            type="number"
            inputmode="numeric"
            :min="1"
            :max="URL_COLLECT_MAX_LIMIT"
            step="1"
          />
        </div>
      </template>

      <template v-else>
        <p class="hy-note" id="uc-html-note">{{ t("tools.url-collect.htmlNote") }}</p>
        <div class="uc-grid">
          <div class="hy-field hy-field--plain">
            <label for="uc-base">{{ t("tools.url-collect.baseLabel") }}</label>
            <input
              id="uc-base"
              v-model="htmlBase"
              class="hy-input hy-code"
              type="text"
              autocomplete="off"
              spellcheck="false"
              :placeholder="t('tools.url-collect.basePlaceholder')"
            />
          </div>
        </div>
        <div class="hy-field hy-field--plain">
          <label for="uc-html">{{ t("tools.url-collect.htmlLabel") }}</label>
          <textarea
            id="uc-html"
            v-model="htmlInput"
            class="hy-textarea hy-textarea--short hy-code"
            :placeholder="t('tools.url-collect.htmlPlaceholder')"
            spellcheck="false"
          />
        </div>
        <div class="uc-row-actions">
          <button id="uc-html-sample" type="button" class="hy-btn hy-btn--ghost" @click="fillHtmlSample">
            {{ t("common.tool.actions.sample") }}
          </button>
          <button id="uc-html-clear" type="button" class="hy-btn hy-btn--ghost" :disabled="htmlInput === ''" @click="clearHtml">
            {{ t("common.tool.actions.clear") }}
          </button>
        </div>
      </template>

      <div class="uc-checks">
        <label class="hy-check">
          <input id="uc-exclude-static" v-model="excludeStatic" type="checkbox" />
          <span>{{ t("tools.url-collect.excludeStatic") }}</span>
        </label>
        <label class="hy-check">
          <input id="uc-strip-query" v-model="stripQuery" type="checkbox" />
          <span>{{ t("tools.url-collect.stripQuery") }}</span>
        </label>
        <label class="hy-check">
          <input id="uc-same-host" v-model="sameHostOnly" type="checkbox" />
          <span>{{ t("tools.url-collect.sameHost") }}</span>
        </label>
        <label v-if="mode === 'fetch'" class="hy-check">
          <input id="uc-include-links" v-model="includeLinks" type="checkbox" />
          <span>{{ t("tools.url-collect.includeLinks") }}</span>
        </label>
      </div>
      <p v-if="mode === 'fetch' && limitValue === null" class="hy-error" role="alert">
        {{ t("tools.url-collect.invalidLimit", { max: URL_COLLECT_MAX_LIMIT }) }}
      </p>
      <p v-if="error" class="hy-error" role="alert" id="uc-error">{{ error }}</p>
    </section>

    <section class="hy-panel">
      <div class="hy-panel__head">
        <h2>{{ t("common.tool.output") }}</h2>
        <div class="hy-panel__actions">
          <CopyButton
            :text="txtText"
            :label="t('common.tool.actions.copy')"
            :copied-label="t('common.tool.actions.copied')"
            :failed-label="t('common.tool.actions.copyFailed')"
            :disabled="displayCount === 0"
          />
          <button id="uc-csv" type="button" class="hy-btn" :disabled="displayCount === 0" @click="downloadCsv">
            {{ t("tools.url-collect.downloadCsv") }}
          </button>
          <button id="uc-txt" type="button" class="hy-btn" :disabled="displayCount === 0" @click="downloadTxt">
            {{ t("tools.url-collect.downloadTxt") }}
          </button>
        </div>
      </div>
      <p v-if="mode === 'fetch' && info" id="uc-info" class="hy-note">{{ info }}</p>
      <p v-if="displayCount === 0" class="hy-note" id="uc-empty">
        {{ mode === "fetch" ? t("tools.url-collect.emptyFetch") : t("tools.url-collect.emptyHtml") }}
      </p>
      <template v-else>
        <p id="uc-summary" class="uc-summary">{{ summaryText }}</p>
        <div class="uc-table-wrap">
          <table class="hy-table uc-table">
            <thead>
              <tr>
                <th>{{ t("tools.url-collect.colIndex") }}</th>
                <th>{{ t("tools.url-collect.colKind") }}</th>
                <th>{{ t("tools.url-collect.colUrl") }}</th>
                <th>{{ t("tools.url-collect.colTitle") }}</th>
                <th>{{ t("tools.url-collect.colSource") }}</th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="row in shownRows" :key="row.index" class="uc-row" :data-kind="row.kind">
                <td>{{ row.index }}</td>
                <td>{{ row.kind === "page" ? t("tools.url-collect.kindPage") : t("tools.url-collect.kindLink") }}</td>
                <td class="hy-code uc-url">{{ row.url }}</td>
                <td>{{ row.title || "—" }}</td>
                <td class="hy-code uc-source">{{ row.source || "—" }}</td>
              </tr>
            </tbody>
          </table>
        </div>
        <p v-if="displayCount > shownRows.length" class="hy-note">
          {{ t("tools.url-collect.moreRows", { shown: shownRows.length, total: displayCount }) }}
        </p>
      </template>
      <div v-if="mode === 'fetch' && failed.length > 0" class="uc-failed-wrap">
        <p class="hy-note">{{ t("tools.url-collect.failedTitle", { count: failed.length }) }}</p>
        <ul id="uc-failed" class="uc-failed">
          <li v-for="item in failed" :key="item.url" class="hy-code">{{ item.url }} — {{ item.message }}</li>
        </ul>
      </div>
    </section>
  </div>
</template>

<style scoped>
.uc-row-actions {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
  margin-top: 10px;
}
.uc-picked {
  margin-left: 8px;
  font-size: 13px;
  opacity: 0.75;
}
.uc-limit {
  width: 110px;
}
.uc-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(220px, 1fr));
  gap: 12px;
}
.uc-checks {
  display: flex;
  flex-wrap: wrap;
  gap: 16px;
  margin-top: 14px;
}
.uc-summary {
  margin: 0 0 10px;
  font-size: 14px;
}
.uc-table-wrap {
  overflow-x: auto;
}
.uc-table {
  width: 100%;
  border-collapse: collapse;
  font-size: 13px;
}
.uc-url,
.uc-source {
  max-width: 360px;
  overflow-wrap: anywhere;
}
.uc-failed {
  margin: 6px 0 0;
  padding-left: 18px;
  font-size: 12px;
  color: var(--hy-muted);
  word-break: break-all;
}
</style>
