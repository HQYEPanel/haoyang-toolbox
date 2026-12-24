<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref } from "vue";
import { useI18n } from "vue-i18n";
import { CopyButton } from "@haoyang/ui";
import {
  clipboardSnippet,
  clipboardTextStats,
  pickClipboardKind,
  type ClipboardTextStats,
} from "@haoyang/file-tools";
import { formatBytes } from "@haoyang/image-tools";

const { t } = useI18n();

const MAX_ENTRIES = 20;

interface ClipEntry {
  id: number;
  kind: "text" | "image";
  text: string;
  snippet: string;
  stats: ClipboardTextStats | null;
  imageUrl: string;
  width: number;
  height: number;
  size: number;
  time: string;
  source: "read" | "paste";
}

const entries = ref<ClipEntry[]>([]);
const error = ref("");
const reading = ref(false);
let nextId = 0;

function nowLabel(): string {
  const date = new Date();
  const pad = (n: number): string => String(n).padStart(2, "0");
  return `${pad(date.getHours())}:${pad(date.getMinutes())}:${pad(date.getSeconds())}`;
}

function trimEntries(): void {
  while (entries.value.length > MAX_ENTRIES) {
    const removed = entries.value.pop();
    if (removed?.imageUrl) URL.revokeObjectURL(removed.imageUrl);
  }
}

function addText(text: string, source: "read" | "paste"): void {
  if (!text) {
    error.value = t("tools.clipboard-view.errEmpty");
    return;
  }
  error.value = "";
  entries.value.unshift({
    id: (nextId += 1),
    kind: "text",
    text,
    snippet: clipboardSnippet(text, 120),
    stats: clipboardTextStats(text),
    imageUrl: "",
    width: 0,
    height: 0,
    size: new Blob([text]).size,
    time: nowLabel(),
    source,
  });
  trimEntries();
}

function addImage(blob: Blob, source: "read" | "paste"): void {
  if (blob.size === 0) {
    error.value = t("tools.clipboard-view.errEmpty");
    return;
  }
  error.value = "";
  const url = URL.createObjectURL(blob);
  const id = (nextId += 1);
  entries.value.unshift({
    id,
    kind: "image",
    text: "",
    snippet: "",
    stats: null,
    imageUrl: url,
    width: 0,
    height: 0,
    size: blob.size,
    time: nowLabel(),
    source,
  });
  trimEntries();
  const probe = new Image();
  probe.onload = () => {
    const target = entries.value.find((item) => item.id === id);
    if (!target) return;
    target.width = probe.naturalWidth;
    target.height = probe.naturalHeight;
  };
  probe.src = url;
}

async function readClipboard(): Promise<void> {
  error.value = "";
  const clipboard = navigator.clipboard;
  if (!clipboard) {
    error.value = t("tools.clipboard-view.errUnsupported");
    return;
  }
  reading.value = true;
  try {
    if (typeof clipboard.read === "function") {
      const items = await clipboard.read();
      for (const item of items) {
        const kind = pickClipboardKind(item.types ?? []);
        if (kind === "text") {
          const blob = await item.getType("text/plain");
          addText(await blob.text(), "read");
          return;
        }
        if (kind === "image") {
          const blob = await item.getType("image/png");
          addImage(blob, "read");
          return;
        }
      }
      error.value = t("tools.clipboard-view.errEmpty");
      return;
    }
    if (typeof clipboard.readText === "function") {
      addText(await clipboard.readText(), "read");
      return;
    }
    error.value = t("tools.clipboard-view.errUnsupported");
  } catch {
    error.value = t("tools.clipboard-view.errDenied");
  } finally {
    reading.value = false;
  }
}

function onPaste(event: ClipboardEvent): void {
  const data = event.clipboardData;
  if (!data) return;
  const files = [...(data.files ?? [])];
  const image = files.find((file) => file.type.startsWith("image/"));
  if (image) {
    addImage(image, "paste");
    return;
  }
  const text = data.getData("text/plain");
  if (text) addText(text, "paste");
}

function clearAll(): void {
  for (const item of entries.value) if (item.imageUrl) URL.revokeObjectURL(item.imageUrl);
  entries.value = [];
  error.value = "";
}

onMounted(() => {
  window.addEventListener("paste", onPaste);
});

onBeforeUnmount(() => {
  window.removeEventListener("paste", onPaste);
  for (const item of entries.value) if (item.imageUrl) URL.revokeObjectURL(item.imageUrl);
});
</script>

<template>
  <div class="tool-stack">
    <section class="hy-panel">
      <div class="hy-panel__head">
        <h2>{{ t("common.tool.input") }}</h2>
        <div class="hy-panel__actions">
          <button id="clip-clear" type="button" class="hy-btn hy-btn--ghost" :disabled="entries.length === 0" @click="clearAll">
            {{ t("tools.clipboard-view.clear") }}
          </button>
          <button id="clip-read" type="button" class="hy-btn hy-btn--primary" :disabled="reading" @click="readClipboard">
            {{ reading ? t("tools.clipboard-view.reading") : t("tools.clipboard-view.read") }}
          </button>
        </div>
      </div>
      <p class="hy-note">{{ t("tools.clipboard-view.hint") }}</p>
      <p id="clip-paste-hint" class="hy-note">{{ t("tools.clipboard-view.pasteHint") }}</p>
      <p v-if="error" id="clip-error" class="hy-error" role="alert">{{ error }}</p>
      <p class="hy-note">{{ t("tools.clipboard-view.note") }}</p>
    </section>

    <section class="hy-panel">
      <div class="hy-panel__head">
        <h2>{{ t("tools.clipboard-view.historyTitle") }}</h2>
        <span v-if="entries.length" id="clip-count" class="hy-note">{{ t("tools.clipboard-view.countLabel", { n: entries.length }) }}</span>
      </div>
      <p v-if="entries.length === 0" id="clip-empty" class="hy-note">{{ t("tools.clipboard-view.empty") }}</p>
      <div v-else id="clip-list" class="clip-list">
        <article v-for="item in entries" :key="item.id" class="clip-entry" :data-kind="item.kind">
          <header class="clip-entry__head">
            <span class="hy-chip">{{ item.kind === "text" ? t("tools.clipboard-view.textLabel") : t("tools.clipboard-view.imageLabel") }}</span>
            <span class="hy-note">{{ t("tools.clipboard-view.sourceLabel") }}: {{ item.source === "read" ? t("tools.clipboard-view.sourceRead") : t("tools.clipboard-view.sourcePaste") }}</span>
            <span class="hy-note hy-code">{{ item.time }}</span>
            <CopyButton
              v-if="item.kind === 'text'"
              class="clip-entry__copy"
              :text="item.text"
              :label="t('common.tool.actions.copy')"
              :copied-label="t('common.tool.actions.copied')"
              :failed-label="t('common.tool.actions.copyFailed')"
            />
          </header>
          <template v-if="item.kind === 'text'">
            <pre class="clip-text hy-code">{{ item.text }}</pre>
            <p v-if="item.stats" class="hy-note clip-stats">
              {{ t("tools.clipboard-view.statsLabel", { chars: item.stats.chars, lines: item.stats.lines, bytes: formatBytes(item.stats.bytes) }) }}
            </p>
          </template>
          <template v-else>
            <img class="clip-image" :src="item.imageUrl" :alt="t('tools.clipboard-view.imageLabel')" />
            <p class="hy-note clip-stats">
              {{ item.width > 0 ? `${item.width} × ${item.height} · ` : "" }}{{ formatBytes(item.size) }}
            </p>
          </template>
        </article>
      </div>
    </section>
  </div>
</template>

<style scoped>
.clip-list {
  display: flex;
  flex-direction: column;
  gap: 12px;
}
.clip-entry {
  padding: 12px;
  border: 1px solid var(--hy-border);
  border-radius: 12px;
  background: var(--hy-surface);
}
.clip-entry__head {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 8px;
}
.clip-entry__copy {
  margin-left: auto;
}
.clip-text {
  margin: 8px 0 0;
  padding: 8px 10px;
  max-height: 180px;
  overflow: auto;
  border-radius: 8px;
  background: rgba(127, 127, 127, 0.1);
  white-space: pre-wrap;
  word-break: break-word;
  font-size: 13px;
}
.clip-image {
  display: block;
  max-width: min(100%, 320px);
  max-height: 220px;
  margin-top: 8px;
  border-radius: 8px;
  border: 1px solid var(--hy-border);
}
.clip-stats {
  margin: 6px 0 0;
  font-size: 12px;
}
</style>
