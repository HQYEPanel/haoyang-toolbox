<script setup lang="ts">
import { computed, onBeforeUnmount, ref } from "vue";
import { useI18n } from "vue-i18n";
import { appFetch, isDesktopApp } from "./nativeFetch";
import { CopyButton } from "@haoyang/ui";
import {
  classifyProbe,
  formatProbeMs,
  normalizeUrlList,
  probeRowsToCsv,
  statusLabelKey,
  summarizeProbes,
  type ProbeRow,
  type StatusClass,
} from "@haoyang/seo-tools";
import { triggerDownload } from "./imageRuntime";

const { t } = useI18n();
const desktop = isDesktopApp();

const SAMPLE = "https://example.com\nhttps://example.com/not-found\nhttps://www.baidu.com";

const input = ref("");
const timeoutText = ref("10");
const rows = ref<ProbeRow[]>([]);
const running = ref(false);
const error = ref("");
const info = ref("");

let runId = 0;
const controllers = new Set<AbortController>();

const isPending = computed(() => rows.value.some((row) => row.kind === "pending"));
const summary = computed(() => summarizeProbes(rows.value));

const summaryText = computed(() => {
  const s = summary.value;
  return t("tools.url-status.summary", {
    total: s.total,
    ok: s.ok,
    redirect: s.redirect,
    client: s.client,
    server: s.server,
    blocked: s.blocked,
    failed: s.failed,
    timeout: s.timeout,
  });
});

function classKey(cls: StatusClass): string {
  return `tools.url-status.${statusLabelKey(cls)}`;
}

function resultText(row: ProbeRow): string {
  const cls = classifyProbe(row);
  if (row.kind === "cors") {
    const head = row.statusText ? `${row.status} ${row.statusText}` : String(row.status);
    return `${head} · ${t(classKey(cls))}`;
  }
  return t(classKey(cls));
}

function noteText(row: ProbeRow): string {
  const parts: string[] = [];
  if (row.finalUrl && row.finalUrl !== row.url) parts.push(row.finalUrl);
  if (row.type) parts.push(row.type);
  return parts.join(" · ");
}

const csvText = computed(() => {
  if (rows.value.length === 0) return "";
  const classes = {} as Record<StatusClass, string>;
  const all: StatusClass[] = ["pending", "ok", "redirect", "client", "server", "blocked", "failed", "timeout", "aborted"];
  for (const cls of all) classes[cls] = t(classKey(cls));
  return probeRowsToCsv(rows.value, {
    header: [
      t("tools.url-status.csvIndex"),
      t("tools.url-status.csvUrl"),
      t("tools.url-status.csvClass"),
      t("tools.url-status.csvStatus"),
      t("tools.url-status.csvMs"),
      t("tools.url-status.csvFinal"),
      t("tools.url-status.csvType"),
      t("tools.url-status.csvNote"),
    ],
    classes,
  });
});

function discardBody(res: Response): void {
  const body = res.body;
  if (!body) return;
  void body.cancel().catch(() => {
    /* 响应体已锁定或不可取消时忽略 */
  });
}

async function probeUrl(url: string, signal: AbortSignal): Promise<ProbeRow> {
  const started = performance.now();
  const elapsed = (): number => Math.max(0, Math.round(performance.now() - started));
  const aborted = (): ProbeRow => {
    const reason = signal.reason === "timeout" ? "timeout" : "aborted";
    return { url, kind: reason, status: 0, statusText: "", finalUrl: "", type: "", ms: elapsed(), error: "" };
  };
  try {
    const res = await appFetch(url, { method: "GET", mode: "cors", redirect: "follow", cache: "no-store", signal });
    discardBody(res);
    const type = (res.headers.get("content-type") ?? "").split(";")[0].trim().toLowerCase();
    return {
      url,
      kind: "cors",
      status: res.status,
      statusText: res.statusText ?? "",
      finalUrl: res.url || url,
      type,
      ms: elapsed(),
      error: "",
    };
  } catch {
    if (signal.aborted) return aborted();
    try {
      const res = await appFetch(url, { method: "GET", mode: "no-cors", redirect: "follow", cache: "no-store", signal });
      discardBody(res);
      return { url, kind: "opaque", status: 0, statusText: "", finalUrl: "", type: "", ms: elapsed(), error: "" };
    } catch {
      if (signal.aborted) return aborted();
      return {
        url,
        kind: "failed",
        status: 0,
        statusText: "",
        finalUrl: "",
        type: "",
        ms: elapsed(),
        error: "",
      };
    }
  }
}

async function start(): Promise<void> {
  if (running.value) return;
  error.value = "";
  info.value = "";
  rows.value = [];

  const timeoutSec = Number(String(timeoutText.value ?? "").trim());
  if (!Number.isFinite(timeoutSec) || timeoutSec < 1 || timeoutSec > 60) {
    error.value = t("tools.url-status.invalidTimeout");
    return;
  }
  const parsed = normalizeUrlList(input.value);
  const ignored = parsed.invalid + parsed.duplicate;
  if (parsed.urls.length === 0) {
    error.value = parsed.invalid > 0 ? t("tools.url-status.invalidAll", { count: parsed.invalid }) : t("tools.url-status.empty");
    return;
  }
  if (ignored > 0) info.value = t("tools.url-status.invalidSome", { count: ignored });

  const list: ProbeRow[] = parsed.urls.map((url) => ({
    url,
    kind: "pending",
    status: 0,
    statusText: "",
    finalUrl: "",
    type: "",
    ms: 0,
    error: "",
  }));
  rows.value = list;
  running.value = true;
  const token = runId + 1;
  runId = token;
  const timeoutMs = timeoutSec * 1000;

  let cursor = 0;
  const worker = async (): Promise<void> => {
    while (cursor < list.length) {
      if (runId !== token) return;
      const index = cursor;
      cursor += 1;
      const controller = new AbortController();
      controllers.add(controller);
      const timer = window.setTimeout(() => controller.abort("timeout"), timeoutMs);
      let result: ProbeRow;
      try {
        result = await probeUrl(list[index].url, controller.signal);
      } finally {
        window.clearTimeout(timer);
        controllers.delete(controller);
      }
      if (runId !== token) return;
      rows.value[index] = result;
    }
  };

  const workers = Math.min(4, list.length);
  await Promise.all(Array.from({ length: workers }, () => worker()));
  if (runId === token) running.value = false;
}

function stop(): void {
  if (!running.value) return;
  runId += 1;
  for (const controller of controllers) controller.abort("cancelled");
  controllers.clear();
  running.value = false;
  info.value = t("tools.url-status.stopped", { count: rows.value.filter((row) => row.kind === "pending").length });
}

function clearAll(): void {
  if (running.value) stop();
  input.value = "";
  rows.value = [];
  error.value = "";
  info.value = "";
}

function fillSample(): void {
  input.value = SAMPLE;
}

function downloadCsv(): void {
  if (!csvText.value) return;
  const url = URL.createObjectURL(new Blob([`\ufeff${csvText.value}`], { type: "text/csv;charset=utf-8" }));
  triggerDownload(url, "url-status.csv");
  window.setTimeout(() => URL.revokeObjectURL(url), 4000);
}

onBeforeUnmount(() => {
  runId += 1;
  for (const controller of controllers) controller.abort("cancelled");
  controllers.clear();
});
</script>

<template>
  <div class="tool-stack">
    <section class="hy-panel">
      <div class="hy-panel__head">
        <h2>{{ t("common.tool.input") }}</h2>
        <div class="hy-panel__actions">
          <button id="urlstatus-sample" type="button" class="hy-btn hy-btn--ghost" :disabled="running" @click="fillSample">
            {{ t("tools.url-status.sample") }}
          </button>
          <button id="urlstatus-clear" type="button" class="hy-btn hy-btn--ghost" :disabled="running || (!input && rows.length === 0)" @click="clearAll">
            {{ t("tools.url-status.clear") }}
          </button>
        </div>
      </div>
      <div class="hy-field hy-field--plain">
        <label for="urlstatus-input">{{ t("tools.url-status.listLabel") }}</label>
        <textarea
          id="urlstatus-input"
          v-model="input"
          class="hy-textarea"
          rows="7"
          spellcheck="false"
          :placeholder="t('tools.url-status.placeholder')"
        ></textarea>
      </div>
      <p v-if="desktop" id="urlstatus-desktop" class="hy-note">{{ t("common.desktop.netNote") }}</p>
      <form class="urlstatus-form" @submit.prevent="start">
        <div class="hy-field hy-field--plain urlstatus-timeout">
          <label for="urlstatus-timeout">{{ t("tools.url-status.timeout") }}</label>
          <input id="urlstatus-timeout" v-model="timeoutText" class="hy-input" type="text" inputmode="numeric" autocomplete="off" />
        </div>
        <div class="urlstatus-actions">
          <button id="urlstatus-start" type="submit" class="hy-btn hy-btn--primary" :disabled="running">
            {{ running ? t("tools.url-status.checking") : t("tools.url-status.start") }}
          </button>
          <button v-if="running" id="urlstatus-stop" type="button" class="hy-btn hy-btn--ghost" @click="stop">
            {{ t("tools.url-status.stop") }}
          </button>
        </div>
      </form>
      <p v-if="running" id="urlstatus-progress" class="hy-note">
        {{ t("tools.url-status.progress", { done: summary.total - summary.pending, total: summary.total }) }}
      </p>
      <p v-if="error" class="hy-error" role="alert">{{ error }}</p>
      <p v-else-if="info" id="urlstatus-info" class="hy-note">{{ info }}</p>
      <p v-if="!desktop" class="hy-note">{{ t("tools.url-status.note") }}</p>
    </section>

    <section v-if="rows.length > 0" class="hy-panel">
      <div class="hy-panel__head">
        <h2>{{ t("common.tool.output") }}</h2>
        <div class="hy-panel__actions">
          <CopyButton
            :text="csvText"
            :label="t('tools.url-status.copyCsv')"
            :copied-label="t('common.tool.actions.copied')"
            :failed-label="t('common.tool.actions.copyFailed')"
            :disabled="running || isPending"
          />
          <button id="urlstatus-csv" type="button" class="hy-btn hy-btn--ghost" :disabled="running || isPending" @click="downloadCsv">
            {{ t("tools.url-status.downloadCsv") }}
          </button>
        </div>
      </div>
      <p id="urlstatus-summary" class="urlstatus-summary">{{ summaryText }}</p>
      <div class="urlstatus-table-wrap">
        <table class="hy-table urlstatus-table">
          <thead>
            <tr>
              <th>{{ t("tools.url-status.colUrl") }}</th>
              <th>{{ t("tools.url-status.colResult") }}</th>
              <th>{{ t("tools.url-status.colMs") }}</th>
              <th>{{ t("tools.url-status.colNote") }}</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="row in rows" :key="row.url" :class="`is-${classifyProbe(row)}`">
              <td>
                <a class="urlstatus-link" :href="row.url" target="_blank" rel="noopener noreferrer">{{ row.url }}</a>
              </td>
              <td class="urlstatus-result">
                <span class="urlstatus-dot"></span>{{ resultText(row) }}
              </td>
              <td class="urlstatus-ms">{{ row.kind === "pending" ? "—" : formatProbeMs(row.ms) }}</td>
              <td class="urlstatus-note">{{ noteText(row) }}</td>
            </tr>
          </tbody>
        </table>
      </div>
    </section>
  </div>
</template>

<style scoped>
.urlstatus-form {
  display: flex;
  flex-wrap: wrap;
  align-items: flex-end;
  gap: 12px;
  margin-top: 12px;
}
.urlstatus-timeout {
  width: 150px;
}
.urlstatus-actions {
  display: flex;
  gap: 8px;
  padding-bottom: 2px;
}
.urlstatus-summary {
  margin: 0 0 10px;
  font-size: 14px;
}
.urlstatus-table-wrap {
  overflow-x: auto;
}
.urlstatus-table {
  width: 100%;
  border-collapse: collapse;
  font-size: 14px;
}
.urlstatus-table th,
.urlstatus-table td {
  padding: 8px 10px;
  text-align: left;
  vertical-align: top;
  border-bottom: 1px solid var(--hy-border, #e5e7eb);
}
.urlstatus-link {
  word-break: break-all;
}
.urlstatus-result {
  white-space: nowrap;
  font-weight: 600;
}
.urlstatus-dot {
  display: inline-block;
  width: 8px;
  height: 8px;
  margin-right: 6px;
  border-radius: 50%;
  background: #9ca3af;
}
.is-ok .urlstatus-dot {
  background: #16a34a;
}
.is-redirect .urlstatus-dot,
.is-blocked .urlstatus-dot {
  background: #d97706;
}
.is-client .urlstatus-dot,
.is-failed .urlstatus-dot,
.is-timeout .urlstatus-dot {
  background: #dc2626;
}
.is-server .urlstatus-dot {
  background: #b91c1c;
}
.is-aborted .urlstatus-dot,
.is-pending .urlstatus-dot {
  background: #9ca3af;
}
.urlstatus-ms {
  white-space: nowrap;
  font-variant-numeric: tabular-nums;
}
.urlstatus-note {
  word-break: break-all;
  opacity: 0.75;
}
</style>
