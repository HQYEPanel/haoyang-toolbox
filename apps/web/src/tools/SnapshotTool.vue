<script setup lang="ts">
import { onUnmounted, ref } from "vue";
import { useI18n } from "vue-i18n";
import { canvasToBlob, triggerDownload } from "./imageRuntime";

const { t } = useI18n();

const error = ref("");
const preview = ref("");
const hasBlob = ref(false);
const videoRef = ref<HTMLVideoElement | null>(null);

let stream: MediaStream | null = null;
let blob: Blob | null = null;
let openSeq = 0;

async function openCam(): Promise<void> {
  error.value = "";
  if (!navigator.mediaDevices?.getUserMedia) {
    error.value = t("tools.snapshot.unsupported");
    return;
  }
  const seq = ++openSeq;
  let next: MediaStream;
  try {
    next = await navigator.mediaDevices.getUserMedia({ video: { facingMode: "user" } });
  } catch {
    if (seq === openSeq) error.value = t("tools.snapshot.denied");
    return;
  }
  if (seq !== openSeq) {
    next.getTracks().forEach((track) => track.stop());
    return;
  }
  stream?.getTracks().forEach((track) => track.stop());
  stream = next;
  const video = videoRef.value;
  if (video) {
    video.srcObject = next;
    try {
      await video.play();
    } catch {
      /* 自动播放被拦截时忽略，不影响后续手动截取 */
    }
  }
}

async function capture(): Promise<void> {
  const video = videoRef.value;
  if (!video || !video.videoWidth) {
    error.value = t("tools.snapshot.needCam");
    return;
  }
  const canvas = document.createElement("canvas");
  canvas.width = video.videoWidth;
  canvas.height = video.videoHeight;
  const ctx = canvas.getContext("2d");
  if (!ctx) return;
  ctx.drawImage(video, 0, 0);
  try {
    const next = await canvasToBlob(canvas, "image/png");
    blob = next;
    hasBlob.value = true;
    if (preview.value) URL.revokeObjectURL(preview.value);
    preview.value = URL.createObjectURL(next);
    error.value = "";
  } catch {
    error.value = t("common.tool.error", { message: "canvas" });
  }
}

function closeCam(): void {
  openSeq += 1;
  stream?.getTracks().forEach((track) => track.stop());
  stream = null;
  if (videoRef.value) videoRef.value.srcObject = null;
}

function download(): void {
  if (!blob) return;
  const url = URL.createObjectURL(blob);
  triggerDownload(url, "photo.png");
  window.setTimeout(() => URL.revokeObjectURL(url), 2000);
}

onUnmounted(() => {
  stream?.getTracks().forEach((track) => track.stop());
  if (preview.value) URL.revokeObjectURL(preview.value);
});
</script>

<template>
  <div class="tool-stack">
    <section class="hy-panel">
      <div class="hy-panel__head">
        <h2>{{ t("tools.snapshot.name") }}</h2>
      </div>
      <p class="hy-note">{{ t("tools.snapshot.hint") }}</p>
      <div class="snapshot-actions">
        <button id="snapshot-open" type="button" class="hy-btn hy-btn--primary" @click="openCam">
          {{ t("tools.snapshot.open") }}
        </button>
        <button id="snapshot-shot" type="button" class="hy-btn hy-btn--ghost" @click="capture">
          {{ t("tools.snapshot.shot") }}
        </button>
        <button id="snapshot-close" type="button" class="hy-btn hy-btn--ghost" @click="closeCam">
          {{ t("tools.snapshot.close") }}
        </button>
        <button id="snapshot-download" type="button" class="hy-btn hy-btn--ghost" :disabled="!hasBlob" @click="download">
          {{ t("common.tool.actions.download") }}
        </button>
      </div>
      <p v-if="error" class="hy-error" role="alert">{{ error }}</p>
      <video id="snapshot-video" ref="videoRef" class="snapshot-video" playsinline muted></video>
      <img v-if="preview" id="snapshot-preview" class="snapshot-preview" :src="preview" alt="" />
    </section>
  </div>
</template>

<style scoped>
.snapshot-actions {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}
.snapshot-video,
.snapshot-preview {
  display: block;
  max-width: 100%;
  max-height: 300px;
  margin-top: 12px;
  border: 1px solid var(--hy-border);
  border-radius: var(--hy-radius-sm);
  background: var(--hy-surface-2);
}
</style>
