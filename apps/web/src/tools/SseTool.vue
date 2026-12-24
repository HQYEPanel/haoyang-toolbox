<script setup lang="ts">
import { computed, onBeforeUnmount, ref } from "vue";
import { useI18n } from "vue-i18n";
import { appFetch } from "./nativeFetch";
import { CopyButton } from "@haoyang/ui";
import { createSseParser, formatSseEvent, parseSseStream, type SseEvent } from "@haoyang/file-tools";

const { t } = useI18n();

const SAMPLE = [
  ": 连接成功",
  "retry: 3000",
  "id: 101",
  "event: notice",
  "data: 欢迎使用 SSE 调试",
  "",
  "id: 102",
  "data: 第一条消息",
  "data: 第二行内容",
  "",
  ": 心跳",
  "",
  "data: 末尾没有空行的事件",
].join("\n");

const mode = ref<"paste" | "connect">("paste");
const pasteInput = ref(SAMPLE);

const parsed = computed(() => (pasteInput.value.trim() ? parseSseStream(pasteInput.value) : null));

const url = ref("");
const phase = ref<"idle" | "connecting" | "streaming">("idle");
const connError = ref("");
const streamEvents = ref<SseEvent[]>([]);
let connSeq = 0;
let activeController: AbortController | null = null;

const activeEvents = computed<SseEvent[]>(() =>
  mode.value === "paste" ? (parsed.value?.events ?? []) : streamEvents.value,
);

const eventsText = computed(() => activeEvents.value.map((ev) => formatSseEvent(ev)).join(""));

function loadSample(): void {
  pasteInput.value = SAMPLE;
}

function clearPaste(): void {
  pasteInput.value = "";
}

function stopStream(): void {
  connSeq += 1;
  if (activeController) {
    activeController.abort();
    activeController = null;
  }
  phase.value = "idle";
}

async function connect(): Promise<void> {
  stopStream();
  const raw = url.value.trim();
  if (!raw) {
    connError.value = t("tools.sse.errEmpty");
    return;
  }
  let target: URL;
  try {
    const withScheme = /^[a-z][a-z0-9+.-]*:\/\//i.test(raw) ? raw : `https://${raw}`;
    target = new URL(withScheme);
    if (target.protocol !== "http:" && target.protocol !== "https:") throw new Error("protocol");
  } catch {
    connError.value = t("tools.sse.errUrl");
    return;
  }
  connError.value = "";
  streamEvents.value = [];
  const mine = ++connSeq;
  const controller = new AbortController();
  activeController = controller;
  phase.value = "connecting";
  try {
    const res = await appFetch(target.toString(), {
      headers: { Accept: "text/event-stream" },
      cache: "no-store",
      signal: controller.signal,
    });
    if (mine !== connSeq) return;
    if (!res.ok || !res.body) {
      phase.value = "idle";
      connError.value = t("tools.sse.errHttp", { status: res.status });
      return;
    }
    phase.value = "streaming";
    const parser = createSseParser();
    const reader = res.body.getReader();
    const decoder = new TextDecoder("utf-8");
    for (;;) {
      const { value, done } = await reader.read();
      if (mine !== connSeq) {
        void reader.cancel().catch(() => undefined);
        return;
      }
      if (done) break;
      const events = parser.push(decoder.decode(value, { stream: true }));
      if (events.length > 0) streamEvents.value = [...streamEvents.value, ...events].slice(-200);
    }
    parser.push(decoder.decode());
    if (mine === connSeq) phase.value = "idle";
  } catch {
    if (mine !== connSeq) return;
    phase.value = "idle";
    connError.value = controller.signal.aborted ? "" : t("tools.sse.errConnect");
  } finally {
    if (activeController === controller) activeController = null;
  }
}

onBeforeUnmount(stopStream);
</script>

<template>
  <div class="tool-stack">
    <section class="hy-panel">
      <div class="hy-panel__head">
        <h2>{{ t("common.tool.input") }}</h2>
        <div class="hy-chips">
          <button
            id="sse-mode-paste"
            type="button"
            class="hy-chip hy-chip--btn"
            :class="{ 'hy-chip--active': mode === 'paste' }"
            @click="mode = 'paste'"
          >
            {{ t("tools.sse.pasteMode") }}
          </button>
          <button
            id="sse-mode-connect"
            type="button"
            class="hy-chip hy-chip--btn"
            :class="{ 'hy-chip--active': mode === 'connect' }"
            @click="mode = 'connect'"
          >
            {{ t("tools.sse.connectMode") }}
          </button>
        </div>
      </div>

      <p class="hy-note">{{ t("tools.sse.hint") }}</p>

      <template v-if="mode === 'paste'">
        <p class="hy-note">{{ t("tools.sse.pasteHint") }}</p>
        <textarea
          id="sse-paste-input"
          v-model="pasteInput"
          class="hy-textarea hy-result--mono"
          rows="12"
          spellcheck="false"
          :placeholder="t('tools.sse.pastePlaceholder')"
        />
        <div class="sse-actions">
          <button id="sse-sample" type="button" class="hy-btn hy-btn--ghost" @click="loadSample">{{ t("common.tool.actions.sample") }}</button>
          <button type="button" class="hy-btn hy-btn--ghost" @click="clearPaste">{{ t("common.tool.actions.clear") }}</button>
        </div>
        <p class="hy-note">{{ t("tools.sse.note") }}</p>
      </template>

      <template v-else>
        <p class="hy-note">{{ t("tools.sse.connectHint") }}</p>
        <div class="hy-field hy-field--plain">
          <label for="sse-url">{{ t("tools.sse.urlLabel") }}</label>
          <input
            id="sse-url"
            v-model="url"
            class="hy-input hy-result--mono"
            type="text"
            spellcheck="false"
            :placeholder="t('tools.sse.urlPlaceholder')"
            @keyup.enter="phase === 'idle' && connect()"
          />
        </div>
        <div class="sse-actions">
          <button id="sse-connect" type="button" class="hy-btn hy-btn--primary" :disabled="phase !== 'idle'" @click="connect">
            {{ t("tools.sse.connect") }}
          </button>
          <button id="sse-disconnect" type="button" class="hy-btn hy-btn--ghost" :disabled="phase === 'idle'" @click="stopStream">
            {{ t("tools.sse.disconnect") }}
          </button>
          <span id="sse-phase" class="hy-note hy-code">{{ t(`tools.sse.phase.${phase}`) }}</span>
        </div>
        <p v-if="connError" id="sse-error" class="hy-error" role="alert">{{ connError }}</p>
        <p class="hy-note">{{ t("tools.sse.connectNote") }}</p>
      </template>
    </section>

    <section class="hy-panel">
      <div class="hy-panel__head">
        <h2>{{ t("tools.sse.eventsTitle") }}</h2>
        <div class="hy-panel__actions">
          <span v-if="activeEvents.length" id="sse-count" class="hy-note">{{ t("tools.sse.eventsCount", { n: activeEvents.length }) }}</span>
          <CopyButton
            :text="eventsText"
            :label="t('common.tool.actions.copy')"
            :copied-label="t('common.tool.actions.copied')"
            :failed-label="t('common.tool.actions.copyFailed')"
            :disabled="activeEvents.length === 0"
          />
        </div>
      </div>

      <template v-if="mode === 'paste'">
        <p v-if="!parsed || parsed.events.length === 0" id="sse-empty" class="hy-note">
          {{ parsed?.incomplete ? t("tools.sse.incompleteOnly") : t("tools.sse.pasteEmpty") }}
        </p>
        <p v-else-if="parsed.incomplete" id="sse-incomplete" class="hy-note">
          {{ t("tools.sse.incompleteNote") }}
        </p>
        <ol v-if="parsed && parsed.events.length" id="sse-events" class="sse-list">
          <li v-for="(ev, index) in parsed.events" :key="index" class="sse-ev">
            <div class="sse-ev__head">
              <span class="hy-code sse-index">#{{ index + 1 }}</span>
              <span class="hy-chip">{{ ev.event }}</span>
              <span v-if="ev.id" class="hy-code">id: {{ ev.id }}</span>
              <span v-if="ev.retry !== null" class="hy-code">retry: {{ ev.retry }}</span>
            </div>
            <pre class="hy-code sse-data">{{ ev.data }}</pre>
            <p v-if="ev.comments.length" class="hy-note sse-comment">: {{ ev.comments.join(" · ") }}</p>
          </li>
        </ol>
        <div v-if="parsed?.comments.length" id="sse-comments" class="hy-note">
          {{ t("tools.sse.commentsLabel") }}: {{ parsed.comments.join(" · ") }}
        </div>
        <div v-if="parsed?.pending?.partialLine" class="hy-note hy-code sse-pending">{{ parsed.pending.partialLine }}</div>
      </template>

      <template v-else>
        <p v-if="streamEvents.length === 0" id="sse-stream-empty" class="hy-note">{{ t("tools.sse.streamEmpty") }}</p>
        <ol v-else id="sse-stream-events" class="sse-list">
          <li v-for="(ev, index) in streamEvents" :key="index" class="sse-ev">
            <div class="sse-ev__head">
              <span class="hy-code sse-index">#{{ index + 1 }}</span>
              <span class="hy-chip">{{ ev.event }}</span>
              <span v-if="ev.id" class="hy-code">id: {{ ev.id }}</span>
              <span v-if="ev.retry !== null" class="hy-code">retry: {{ ev.retry }}</span>
            </div>
            <pre class="hy-code sse-data">{{ ev.data }}</pre>
          </li>
        </ol>
      </template>
    </section>
  </div>
</template>

<style scoped>
.sse-actions {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 10px;
  margin: 10px 0 6px;
}
.sse-list {
  list-style: none;
  margin: 8px 0 0;
  padding: 0;
  display: flex;
  flex-direction: column;
  gap: 10px;
  max-height: 560px;
  overflow: auto;
}
.sse-ev {
  padding: 10px 12px;
  border: 1px solid var(--hy-border);
  border-radius: 10px;
  background: var(--hy-surface);
}
.sse-ev__head {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 8px;
  font-size: 12px;
}
.sse-index {
  font-weight: 700;
}
.sse-data {
  margin: 6px 0 0;
  padding: 8px 10px;
  border-radius: 8px;
  background: rgba(127, 127, 127, 0.1);
  white-space: pre-wrap;
  word-break: break-word;
  font-size: 13px;
}
.sse-comment {
  margin: 6px 0 0;
  font-size: 12px;
}
.sse-pending {
  margin-top: 8px;
  word-break: break-all;
}
</style>
