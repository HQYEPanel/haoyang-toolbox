<script setup lang="ts">
import { computed, onBeforeUnmount, ref } from "vue";
import { useI18n } from "vue-i18n";
import { appFetch, isDesktopApp } from "./nativeFetch";
import { analyzeResponseHeaders } from "@haoyang/dev-tools";

const { t } = useI18n();
const desktop = isDesktopApp();

const url = ref("");
const probing = ref(false);
const probeError = ref("");
const probe = ref<{
  status: string;
  encoding: string;
  compressed: boolean | null;
  contentType: string;
  contentLength: string;
  vary: string;
  note: string;
} | null>(null);
let probeSeq = 0;
let activeController: AbortController | null = null;

onBeforeUnmount(() => {
  probeSeq += 1;
  activeController?.abort();
});

const headersInput = ref("");
const headerResult = computed(() => (headersInput.value.trim() ? analyzeResponseHeaders(headersInput.value) : null));

function normalizeUrl(raw: string): string {
  const value = raw.trim();
  const withScheme = /^[a-z][a-z0-9+.-]*:\/\//i.test(value) ? value : `https://${value}`;
  const parsed = new URL(withScheme);
  if (parsed.protocol !== "http:" && parsed.protocol !== "https:") throw new Error("protocol");
  if (!parsed.hostname) throw new Error("invalid");
  return parsed.toString();
}

async function runProbe(): Promise<void> {
  probeError.value = "";
  probe.value = null;
  const raw = url.value.trim();
  if (!raw) {
    probeError.value = t("tools.gzip-check.errEmpty");
    return;
  }
  let target: string;
  try {
    target = normalizeUrl(raw);
  } catch (err) {
    const code = err instanceof Error ? err.message : "";
    probeError.value = t(code === "protocol" ? "tools.gzip-check.errProtocol" : "tools.gzip-check.errInvalid");
    return;
  }
  const mine = ++probeSeq;
  probing.value = true;
  const controller = new AbortController();
  activeController = controller;
  const timer = window.setTimeout(() => controller.abort(), 8000);
  try {
    const res = await appFetch(target, {
      method: "GET",
      mode: "cors",
      cache: "no-store",
      redirect: "follow",
      signal: controller.signal,
    });
    // 只需响应头，主动取消正文流以释放连接；cancel() 返回的 Promise 也要接住。
    res.body?.cancel().catch(() => undefined);
    if (mine !== probeSeq) return;
    const lines: string[] = [`HTTP/1.1 ${res.status} ${res.statusText}`];
    res.headers.forEach((value, key) => lines.push(`${key}: ${value}`));
    const analysis = analyzeResponseHeaders(lines.join("\n"));
    const hasHeader = analysis.contentEncoding.trim() !== "";
    probe.value = {
      status: `${res.status} ${res.statusText}`.trim(),
      encoding: hasHeader ? analysis.contentEncoding : "—",
      compressed: hasHeader ? analysis.compressed : null,
      contentType: analysis.contentType || "—",
      contentLength: analysis.contentLength === null ? "—" : String(analysis.contentLength),
      vary: analysis.vary || "—",
      note: hasHeader ? "" : t("tools.gzip-check.headerHidden"),
    };
  } catch {
    if (mine !== probeSeq) return;
    probeError.value = controller.signal.aborted ? t("tools.gzip-check.errTimeout") : t("tools.gzip-check.errFetch");
  } finally {
    window.clearTimeout(timer);
    if (activeController === controller) activeController = null;
    if (mine === probeSeq) probing.value = false;
  }
}

function fillHeaderSample(): void {
  headersInput.value = [
    "HTTP/1.1 200 OK",
    "Server: nginx/1.24.0",
    "Content-Type: text/html; charset=utf-8",
    "Content-Encoding: gzip",
    "Content-Length: 12345",
    "Vary: Accept-Encoding",
  ].join("\n");
}

function clearHeaders(): void {
  headersInput.value = "";
}
</script>

<template>
  <div class="tool-grid">
    <section class="hy-panel">
      <div class="hy-panel__head">
        <h2>{{ t("tools.gzip-check.probeTitle") }}</h2>
      </div>
      <p v-if="desktop" id="gzip-desktop" class="hy-note">{{ t("common.desktop.netNote") }}</p>
      <p v-if="!desktop" class="hy-note">{{ t("tools.gzip-check.hint") }}</p>
      <div class="hy-field hy-field--plain">
        <label for="gzip-url">{{ t("tools.gzip-check.urlLabel") }}</label>
        <input
          id="gzip-url"
          v-model="url"
          class="hy-input hy-result--mono"
          type="text"
          spellcheck="false"
          :placeholder="t('tools.gzip-check.urlPlaceholder')"
        />
      </div>
      <div class="gz-actions">
        <button id="gzip-probe" type="button" class="hy-btn hy-btn--primary" :disabled="probing" @click="runProbe">
          {{ probing ? t("tools.gzip-check.probing") : t("tools.gzip-check.probe") }}
        </button>
      </div>
      <p v-if="probeError" id="gzip-error" class="hy-error" role="alert">{{ probeError }}</p>
      <dl v-if="probe" id="gzip-probe-result" class="hy-kv">
        <dt>{{ t("tools.gzip-check.statusLabel") }}</dt>
        <dd class="hy-code">{{ probe.status }}</dd>
        <dt>{{ t("tools.gzip-check.compressedLabel") }}</dt>
        <dd id="gzip-probe-compressed">
          {{ probe.compressed === null ? t("tools.gzip-check.unknown") : probe.compressed ? t("tools.gzip-check.yes") : t("tools.gzip-check.no") }}
        </dd>
        <dt>{{ t("tools.gzip-check.encodingLabel") }}</dt>
        <dd class="hy-code">{{ probe.encoding }}</dd>
        <dt>Content-Type</dt>
        <dd class="hy-code">{{ probe.contentType }}</dd>
        <dt>Content-Length</dt>
        <dd class="hy-code">{{ probe.contentLength }}</dd>
        <dt>Vary</dt>
        <dd class="hy-code">{{ probe.vary }}</dd>
      </dl>
      <p v-if="probe?.note" id="gzip-probe-note" class="hy-note">{{ probe.note }}</p>
    </section>

    <section class="hy-panel">
      <div class="hy-panel__head">
        <h2>{{ t("tools.gzip-check.headersTitle") }}</h2>
        <div class="hy-panel__actions">
          <button type="button" class="hy-btn hy-btn--ghost" @click="fillHeaderSample">{{ t("common.tool.actions.sample") }}</button>
          <button type="button" class="hy-btn hy-btn--ghost" @click="clearHeaders">{{ t("common.tool.actions.clear") }}</button>
        </div>
      </div>
      <p class="hy-note">{{ t("tools.gzip-check.headersHint") }}</p>
      <textarea
        id="gzip-headers"
        v-model="headersInput"
        class="hy-textarea hy-result--mono"
        rows="8"
        spellcheck="false"
        :placeholder="t('tools.gzip-check.headersPlaceholder')"
      />
      <p v-if="!headerResult" id="gzip-headers-empty" class="hy-note">{{ t("tools.gzip-check.headersEmpty") }}</p>
      <dl v-else id="gzip-headers-result" class="hy-kv">
        <dt>{{ t("tools.gzip-check.compressedLabel") }}</dt>
        <dd id="gzip-headers-compressed">{{ headerResult.compressed ? t("tools.gzip-check.yes") : t("tools.gzip-check.no") }}</dd>
        <dt>{{ t("tools.gzip-check.encodingLabel") }}</dt>
        <dd id="gzip-headers-encoding" class="hy-code">{{ headerResult.encodings.join(", ") || "—" }}</dd>
        <dt>{{ t("tools.gzip-check.contentTypeLabel") }}</dt>
        <dd class="hy-code">{{ headerResult.contentType || "—" }}</dd>
        <dt>{{ t("tools.gzip-check.contentLengthLabel") }}</dt>
        <dd id="gzip-headers-length" class="hy-code">{{ headerResult.contentLength === null ? "—" : `${headerResult.contentLength} B` }}</dd>
        <dt>{{ t("tools.gzip-check.transferLabel") }}</dt>
        <dd class="hy-code">{{ headerResult.transferEncoding || "—" }}</dd>
        <dt>Vary</dt>
        <dd class="hy-code">{{ headerResult.vary || "—" }}</dd>
        <dt>{{ t("tools.gzip-check.varyLabel") }}</dt>
        <dd>{{ headerResult.varyAcceptEncoding ? t("tools.gzip-check.yes") : t("tools.gzip-check.no") }}</dd>
        <dt>{{ t("tools.gzip-check.statusLabel") }}</dt>
        <dd class="hy-code">{{ headerResult.status || "—" }}</dd>
      </dl>
      <p class="hy-note">{{ t("tools.gzip-check.note") }}</p>
    </section>
  </div>
</template>

<style scoped>
.gz-actions {
  margin-top: 8px;
}
</style>
