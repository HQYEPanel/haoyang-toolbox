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
let chunks: Blob[] = [];
let blob: Blob | null = null;

async function start(): Promise<void> {
  error.value = "";
  if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === "undefined") {
    error.value = t("tools.record.unsupported");
    return;
  }
  try {
    const nextStream = await navigator.mediaDevices.getUserMedia({ audio: true });
    stream = nextStream;
    const rec = new MediaRecorder(nextStream);
    chunks = [];
    rec.ondataavailable = (event) => {
      if (event.data.size) chunks.push(event.data);
    };
    rec.onstop = () => {
      nextStream.getTracks().forEach((track) => track.stop());
      if (stream === nextStream) stream = null;
      blob = new Blob(chunks, { type: rec.mimeType || "audio/webm" });
      hasBlob.value = true;
      if (url.value) URL.revokeObjectURL(url.value);
      url.value = URL.createObjectURL(blob);
    };
    recorder = rec;
    rec.start();
    running.value = true;
  } catch {
    error.value = t("tools.record.denied");
    running.value = false;
  }
}

function stop(): void {
  if (recorder && recorder.state !== "inactive") recorder.stop();
  running.value = false;
}

function download(): void {
  if (!blob) return;
  const link = URL.createObjectURL(blob);
  triggerDownload(link, "recording.webm");
  window.setTimeout(() => URL.revokeObjectURL(link), 2000);
}

onUnmounted(() => {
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
