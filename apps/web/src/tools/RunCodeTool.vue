<script setup lang="ts">
import { nextTick, onBeforeUnmount, onMounted, ref } from "vue";
import { useI18n } from "vue-i18n";

const { t } = useI18n();

interface LogLine {
  id: number;
  level: "log" | "info" | "warn" | "error";
  text: string;
}

const SAMPLE_HTML = '<h1>Hello, HAOYANG</h1>\n<button id="btn">点我</button>\n<p id="out">等待点击</p>';
const SAMPLE_CSS =
  "body { font-family: system-ui, sans-serif; padding: 12px; color: #123; }\nbutton { padding: 6px 12px; cursor: pointer; }\n#out { font-weight: 600; }";
const SAMPLE_JS = [
  'console.log("Hello, HAOYANG!");',
  'const btn = document.getElementById("btn");',
  "if (btn) {",
  '  btn.addEventListener("click", () => {',
  '    console.log("clicked", 1 + 1);',
  '    document.getElementById("out").textContent = "已点击";',
  "  });",
  "}",
].join("\n");

const HOOK = [
  "(function () {",
  "  var send = function (level, args) {",
  "    var parts = [];",
  "    for (var i = 0; i < args.length; i += 1) {",
  "      var a = args[i];",
  "      if (typeof a === 'string') parts.push(a);",
  "      else { try { parts.push(JSON.stringify(a)); } catch (e) { parts.push(String(a)); } }",
  "    }",
  "    try { parent.postMessage({ source: 'hy-run-code', level: level, text: parts.join(' ') }, '*'); } catch (e) {}",
  "  };",
  "  ['log', 'info', 'warn', 'error'].forEach(function (method) {",
  "    var orig = console[method];",
  "    console[method] = function () { send(method, arguments); if (orig) { try { orig.apply(console, arguments); } catch (e) {} } };",
  "  });",
  "  window.addEventListener('error', function (e) { send('error', [e.message + ' (line ' + e.lineno + ')']); });",
  "  window.addEventListener('unhandledrejection', function (e) { send('error', ['Unhandled: ' + String((e.reason && e.reason.message) || e.reason)]); });",
  "})();",
].join("\n");

const html = ref(SAMPLE_HTML);
const css = ref(SAMPLE_CSS);
const js = ref(SAMPLE_JS);
const logs = ref<LogLine[]>([]);
const doc = ref("");
const frameKey = ref(0);
const frameRef = ref<HTMLIFrameElement | null>(null);
let logSeq = 0;

function buildDoc(): string {
  const open = "<" + "script>";
  const close = "<" + "/script>";
  return `<!doctype html><html><head><meta charset="utf-8"><style>${css.value}</style></head><body>${html.value}${open}${HOOK}\n${js.value}\n${close}</body></html>`;
}

function run(): void {
  logs.value = [];
  doc.value = "";
  frameKey.value += 1;
  void nextTick(() => {
    doc.value = buildDoc();
  });
}

function stop(): void {
  doc.value = "";
  frameKey.value += 1;
  logs.value = [];
}

function onMessage(event: MessageEvent): void {
  const data = event.data as { source?: string; level?: string; text?: unknown } | null;
  if (!data || data.source !== "hy-run-code") return;
  const frame = frameRef.value;
  if (!frame || event.source !== frame.contentWindow) return;
  const level = data.level === "info" || data.level === "warn" || data.level === "error" ? data.level : "log";
  logSeq += 1;
  const text = String(data.text ?? "");
  logs.value.push({ id: logSeq, level, text: text.length > 4000 ? `${text.slice(0, 4000)}…` : text });
  if (logs.value.length > 200) logs.value.splice(0, logs.value.length - 200);
}

onMounted(() => {
  window.addEventListener("message", onMessage);
  run();
});

onBeforeUnmount(() => {
  window.removeEventListener("message", onMessage);
});
</script>

<template>
  <div class="tool-grid">
    <section class="hy-panel">
      <div class="hy-panel__head">
        <h2>{{ t("common.tool.input") }}</h2>
        <div class="hy-panel__actions">
          <button id="run-code-run" type="button" class="hy-btn hy-btn--primary" @click="run">{{ t("tools.run-code.run") }}</button>
          <button id="run-code-stop" type="button" class="hy-btn hy-btn--ghost" @click="stop">{{ t("tools.run-code.stop") }}</button>
        </div>
      </div>
      <p class="hy-note">{{ t("tools.run-code.hint") }}</p>
      <div class="hy-field hy-field--plain">
        <label for="run-code-html">HTML</label>
        <textarea id="run-code-html" v-model="html" class="hy-textarea hy-textarea--short hy-result--mono" rows="5" spellcheck="false" />
      </div>
      <div class="hy-field hy-field--plain">
        <label for="run-code-css">CSS</label>
        <textarea id="run-code-css" v-model="css" class="hy-textarea hy-textarea--short hy-result--mono" rows="4" spellcheck="false" />
      </div>
      <div class="hy-field hy-field--plain">
        <label for="run-code-js">JavaScript</label>
        <textarea id="run-code-js" v-model="js" class="hy-textarea hy-textarea--short hy-result--mono" rows="7" spellcheck="false" />
      </div>
      <p class="hy-note">{{ t("tools.run-code.note") }}</p>
    </section>

    <div class="tool-stack">
      <section class="hy-panel">
        <div class="hy-panel__head">
          <h2>{{ t("tools.run-code.preview") }}</h2>
        </div>
        <iframe
          ref="frameRef"
          id="run-code-frame"
          :key="frameKey"
          class="rc-frame"
          :srcdoc="doc"
          sandbox="allow-scripts allow-modals allow-forms"
          :title="t('tools.run-code.preview')"
        />
      </section>

      <section class="hy-panel">
        <div class="hy-panel__head">
          <h2>{{ t("tools.run-code.console") }}</h2>
        </div>
        <div v-if="logs.length" id="run-code-console" class="rc-console" role="log">
          <div v-for="line in logs" :key="line.id" class="rc-line" :class="`rc-line--${line.level}`">
            <span class="rc-level">{{ line.level }}</span>
            <span class="rc-text">{{ line.text }}</span>
          </div>
        </div>
        <p v-else id="run-code-console-empty" class="hy-note">{{ t("tools.run-code.empty") }}</p>
      </section>
    </div>
  </div>
</template>

<style scoped>
.rc-frame {
  width: 100%;
  min-height: 220px;
  border: 1px solid var(--hy-border);
  border-radius: 10px;
  background: #ffffff;
}

.rc-console {
  max-height: 220px;
  overflow: auto;
  padding: 10px 12px;
  border: 1px solid var(--hy-border);
  border-radius: 10px;
  background: var(--hy-bg);
  font-family: var(--hy-mono);
  font-size: 12.5px;
  line-height: 1.6;
}

.rc-line {
  display: flex;
  gap: 8px;
  white-space: pre-wrap;
  word-break: break-word;
}

.rc-level {
  flex-shrink: 0;
  width: 44px;
  color: var(--hy-muted);
  text-transform: uppercase;
}

.rc-line--error .rc-text {
  color: var(--hy-danger);
}

.rc-line--warn .rc-text {
  color: var(--hy-accent-strong);
}
</style>
