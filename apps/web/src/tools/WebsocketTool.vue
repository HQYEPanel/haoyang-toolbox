<script setup lang="ts">
import { computed, onBeforeUnmount, ref } from "vue";
import { useI18n } from "vue-i18n";
import { normalizeWsUrl } from "@haoyang/dev-tools";

const { t } = useI18n();

type Status = "idle" | "connecting" | "open" | "closing" | "closed";
interface LogLine {
  id: number;
  dir: "out" | "in" | "sys";
  text: string;
}

const url = ref("wss://echo.websocket.org");
const status = ref<Status>("idle");
const error = ref("");
const outgoing = ref("");
const logs = ref<LogLine[]>([]);
let socket: WebSocket | null = null;
let logSeq = 0;
let connSeq = 0;

const statusKey = computed(() => `tools.websocket-test.status.${status.value}`);
const canSend = computed(() => status.value === "open" && outgoing.value.length > 0);

function push(dir: LogLine["dir"], text: string): void {
  logSeq += 1;
  logs.value.push({ id: logSeq, dir, text });
  if (logs.value.length > 200) logs.value.splice(0, logs.value.length - 200);
}

function connect(): void {
  if (status.value === "connecting" || status.value === "open") return;
  let target: string;
  try {
    target = normalizeWsUrl(url.value);
  } catch (err) {
    const code = err instanceof Error ? err.message : "";
    error.value =
      code === "empty"
        ? t("tools.websocket-test.errEmpty")
        : code === "protocol"
          ? t("tools.websocket-test.errProtocol")
          : t("tools.websocket-test.errInvalid");
    return;
  }
  error.value = "";
  logs.value = [];
  const mine = ++connSeq;
  status.value = "connecting";
  let ws: WebSocket;
  try {
    ws = new WebSocket(target);
  } catch {
    status.value = "closed";
    error.value = t("tools.websocket-test.errInvalid");
    return;
  }
  socket = ws;
  ws.onopen = () => {
    if (mine !== connSeq) return;
    status.value = "open";
    push("sys", t("tools.websocket-test.opened"));
  };
  ws.onmessage = (event: MessageEvent) => {
    if (mine !== connSeq) return;
    const data = typeof event.data === "string" ? event.data : t("tools.websocket-test.binary");
    push("in", data);
  };
  ws.onerror = () => {
    if (mine !== connSeq) return;
    push("sys", t("tools.websocket-test.socketError"));
  };
  ws.onclose = (event: CloseEvent) => {
    if (mine !== connSeq) return;
    status.value = "closed";
    socket = null;
    push("sys", t("tools.websocket-test.closed", { code: event.code }));
  };
}

function disconnect(): void {
  if (!socket) return;
  status.value = "closing";
  try {
    socket.close();
  } catch {
    status.value = "closed";
    socket = null;
  }
}

function send(): void {
  if (!socket || status.value !== "open") return;
  const text = outgoing.value;
  if (!text) return;
  try {
    socket.send(text);
    push("out", text);
    outgoing.value = "";
  } catch {
    push("sys", t("tools.websocket-test.sendFailed"));
  }
}

function clearLog(): void {
  logs.value = [];
}

onBeforeUnmount(() => {
  connSeq += 1;
  if (socket) {
    try {
      socket.close();
    } catch {
      /* 忽略关闭异常 */
    }
    socket = null;
  }
});
</script>

<template>
  <div class="tool-grid">
    <section class="hy-panel">
      <div class="hy-panel__head">
        <h2>{{ t("tools.websocket-test.connection") }}</h2>
        <span id="ws-status" class="hy-chip" :data-status="status">{{ t(statusKey) }}</span>
      </div>
      <p class="hy-note">{{ t("tools.websocket-test.hint") }}</p>
      <div class="hy-field hy-field--plain">
        <label for="ws-url">{{ t("tools.websocket-test.urlLabel") }}</label>
        <input
          id="ws-url"
          v-model="url"
          class="hy-input hy-result--mono"
          type="text"
          spellcheck="false"
          :placeholder="t('tools.websocket-test.placeholder')"
        />
      </div>
      <div class="ws-actions">
        <button
          id="ws-connect"
          type="button"
          class="hy-btn hy-btn--primary"
          :disabled="status === 'connecting' || status === 'open'"
          @click="connect"
        >
          {{ t("tools.websocket-test.connect") }}
        </button>
        <button
          id="ws-disconnect"
          type="button"
          class="hy-btn hy-btn--ghost"
          :disabled="status !== 'open' && status !== 'connecting'"
          @click="disconnect"
        >
          {{ t("tools.websocket-test.disconnect") }}
        </button>
      </div>
      <p v-if="error" id="ws-error" class="hy-error" role="alert">{{ error }}</p>
      <div class="hy-field hy-field--plain">
        <label for="ws-message">{{ t("tools.websocket-test.messageLabel") }}</label>
        <div class="ws-send-row">
          <input
            id="ws-message"
            v-model="outgoing"
            class="hy-input hy-result--mono"
            type="text"
            spellcheck="false"
            :placeholder="t('tools.websocket-test.messagePlaceholder')"
            @keyup.enter="send"
          />
          <button id="ws-send" type="button" class="hy-btn hy-btn--primary" :disabled="!canSend" @click="send">
            {{ t("tools.websocket-test.send") }}
          </button>
        </div>
      </div>
      <p class="hy-note">{{ t("tools.websocket-test.note") }}</p>
    </section>

    <section class="hy-panel">
      <div class="hy-panel__head">
        <h2>{{ t("tools.websocket-test.log") }}</h2>
        <button type="button" class="hy-btn hy-btn--ghost" :disabled="!logs.length" @click="clearLog">
          {{ t("tools.websocket-test.clear") }}
        </button>
      </div>
      <p v-if="!logs.length" id="ws-log-empty" class="hy-note">{{ t("tools.websocket-test.empty") }}</p>
      <div v-else id="ws-log" class="ws-log" role="log">
        <div v-for="line in logs" :key="line.id" class="ws-line" :class="`ws-line--${line.dir}`" :data-dir="line.dir">
          <span class="ws-dir">{{ t(`tools.websocket-test.dirs.${line.dir}`) }}</span>
          <span class="ws-text">{{ line.text }}</span>
        </div>
      </div>
    </section>
  </div>
</template>

<style scoped>
.ws-actions {
  display: flex;
  gap: 8px;
  margin: 10px 0;
}
.ws-send-row {
  display: flex;
  gap: 8px;
}
.ws-send-row .hy-input {
  flex: 1;
  min-width: 0;
}
.ws-log {
  display: grid;
  gap: 6px;
  max-height: 420px;
  overflow: auto;
  font-family: var(--hy-mono);
  font-size: 13px;
}
.ws-line {
  display: flex;
  gap: 8px;
  padding: 4px 6px;
  border-radius: 6px;
  word-break: break-all;
}
.ws-line--in {
  background: color-mix(in srgb, var(--hy-accent, #2563eb) 10%, transparent);
}
.ws-line--out {
  background: color-mix(in srgb, var(--hy-ok, #15803d) 10%, transparent);
}
.ws-dir {
  flex: 0 0 auto;
  opacity: 0.75;
}
.ws-text {
  white-space: pre-wrap;
}
</style>
