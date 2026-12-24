<script setup lang="ts">
import { onUnmounted, ref } from "vue";
import { useI18n } from "vue-i18n";
import { triggerDownload } from "./imageRuntime";

const { t } = useI18n();

const error = ref("");
const running = ref(false);
const url = ref("");
const hasBlob = ref(false);

let recorder: MediaRecorder | null = null;
let stream: MediaStream | null = null;
let startSeq = 0;
let blob: Blob | null = null;
let blobExt = "webm";

function extFromMime(mime: string): string {
  const type = mime.toLowerCase();
  if (type.includes("ogg")) return "ogg";
  if (type.includes("mp4") || type.includes("aac")) return "m4a";
  if (type.includes("mpeg")) return "mp3";
  if (type.includes("wav")) return "wav";
  return "webm";
}

async function start(): Promise<void> {
  error.value = "";
  if (running.value) return;
  if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === "undefined") {
    error.value = t("tools.record.unsupported");
    return;
  }
  const seq = ++startSeq;
  try {
    const nextStream = await navigator.mediaDevices.getUserMedia({ audio: true });
    if (seq !== startSeq) {
      nextStream.getTracks().forEach((track) => track.stop());
      return;
    }
    stream = nextStream;
    const rec = new MediaRecorder(nextStream);
    const localChunks: Blob[] = [];
    rec.ondataavailable = (event) => {
      if (event.data.size) localChunks.push(event.data);
    };
    rec.onstop = () => {
      nextStream.getTracks().forEach((track) => track.stop());
      if (stream === nextStream) stream = null;
      if (localChunks.length === 0) return;
      const mime = rec.mimeType || "audio/webm";
      blob = new Blob(localChunks, { type: mime });
      blobExt = extFromMime(mime);
      hasBlob.value = true;
      if (url.value) URL.revokeObjectURL(url.value);
      url.value = URL.createObjectURL(blob);
    };
    recorder = rec;
    rec.start();
    running.value = true;
  } catch {
    if (seq === startSeq) {
      error.value = t("tools.record.denied");
      running.value = false;
    }
  }
}

function stop(): void {
  if (recorder && recorder.state !== "inactive") recorder.stop();
  running.value = false;
}

function download(): void {
  if (!blob) return;
  const link = URL.createObjectURL(blob);
  triggerDownload(link, `recording.${blobExt}`);
  window.setTimeout(() => URL.revokeObjectURL(link), 2000);
}

onUnmounted(() => {
  startSeq += 1;
  if (recorder && recorder.state === "recording") recorder.stop();
  stream?.getTracks().forEach((track) => track.stop());
  if (url.value) URL.revokeObjectURL(url.value);
});
</script>

<template>
  <div class="tool-stack">
    <section class="hy-panel">
      <div class="hy-panel__head">
        <h2>{{ t("tools.record.name") }}</h2>
      </div>
      <p class="hy-note">{{ t("tools.record.hint") }}</p>
      <div class="record-actions">
        <button id="record-start" type="button" class="hy-btn hy-btn--primary" :disabled="running" @click="start">
          {{ t("tools.record.start") }}
        </button>
        <button id="record-stop" type="button" class="hy-btn hy-btn--ghost" :disabled="!running" @click="stop">
          {{ t("tools.record.stop") }}
        </button>
        <button id="record-download" type="button" class="hy-btn hy-btn--ghost" :disabled="!hasBlob" @click="download">
          {{ t("common.tool.actions.download") }}
        </button>
      </div>
      <p v-if="error" class="hy-error" role="alert">{{ error }}</p>
      <audio v-if="url" id="record-audio" class="record-audio" controls :src="url"></audio>
    </section>
  </div>
</template>

<style scoped>
.record-actions {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}
.record-audio {
  width: 100%;
  margin-top: 12px;
}
</style>
