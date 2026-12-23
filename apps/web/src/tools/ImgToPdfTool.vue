<script setup lang="ts">
import { ref } from "vue";
import { useI18n } from "vue-i18n";
import { imagesToPdf } from "@haoyang/pdf-tools";
import { triggerDownload } from "./imageRuntime";
import { blobToPdfImage, pdfFileBlob } from "./pdfRuntime";

const { t } = useI18n();

const MAX_FILES = 12;
const LIMIT = 20 * 1024 * 1024;

const fileInput = ref<HTMLInputElement | null>(null);
const names = ref<string[]>([]);
const error = ref("");
const busy = ref(false);
const blob = ref<Blob | null>(null);

function pick(): void {
  fileInput.value?.click();
}

async function run(files: Blob[], labels: string[]): Promise<void> {
  busy.value = true;
  error.value = "";
  try {
    const items = await Promise.all(files.map(blobToPdfImage));
    const bytes = await imagesToPdf(items);
    blob.value = pdfFileBlob(bytes);
    names.value = labels;
  } catch (err) {
    blob.value = null;
    names.value = [];
    error.value = t("common.tool.error", { message: err instanceof Error ? err.message : String(err) });
  } finally {
    busy.value = false;
  }
}

async function onFiles(event: Event): Promise<void> {
  const target = event.target as HTMLInputElement;
  const files = [...(target.files ?? [])].slice(0, MAX_FILES);
  target.value = "";
  if (files.length === 0) return;
  if (files.some((file) => file.size > LIMIT)) {
    error.value = t("tools.imgtopdf.tooLarge");
    return;
  }
  await run(files, files.map((file) => file.name));
}

async function sample(): Promise<void> {
  // 复用示例 PDF 里的空白页不现实，这里用 Canvas 画一张示例图再转 PDF
  const canvas = document.createElement("canvas");
  canvas.width = 900;
  canvas.height = 540;
  const ctx = canvas.getContext("2d");
  if (!ctx) return;
  ctx.fillStyle = "#16baaa";
  ctx.fillRect(0, 0, 900, 540);
  ctx.fillStyle = "#ffffff";
  ctx.font = "bold 64px sans-serif";
  ctx.fillText("HAOYANG", 270, 270);
  ctx.font = "24px sans-serif";
  ctx.fillText("sample image", 350, 330);
  const png = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/png"));
  if (!png) return;
  await run([png], [t("tools.imgtopdf.sample")]);
}

function download(): void {
  if (!blob.value) return;
  const url = URL.createObjectURL(blob.value);
  triggerDownload(url, "images.pdf");
  window.setTimeout(() => URL.revokeObjectURL(url), 2000);
}
</script>

<template>
  <div class="tool-grid">
    <section class="hy-panel">
      <div class="hy-panel__head">
        <h2>{{ t("common.tool.input") }}</h2>
        <div class="hy-panel__actions">
          <button
            type="button"
            class="hy-btn hy-btn--ghost"
            :disabled="!names.length && !error"
            @click="
              names = [];
              blob = null;
              error = '';
            "
          >
            {{ t("common.tool.actions.clear") }}
          </button>
        </div>
      </div>
      <p class="hy-note">{{ t("tools.imgtopdf.hint") }}</p>
      <input
        ref="fileInput"
        class="hy-hidden-input"
        type="file"
        accept="image/*"
        multiple
        tabindex="-1"
        @change="onFiles"
      />
      <div class="hy-file-row">
        <button type="button" class="hy-btn hy-btn--primary" @click="pick">
          {{ names.length ? t("common.tool.actions.rechoose") : t("common.tool.actions.choose") }}
        </button>
        <button type="button" class="hy-btn hy-btn--ghost" :disabled="busy" @click="sample">
          {{ t("common.tool.actions.sample") }}
        </button>
      </div>
      <p v-if="error" class="hy-error" role="alert">{{ error }}</p>
    </section>

    <section class="hy-panel">
      <div class="hy-panel__head">
        <h2>{{ t("common.tool.output") }}</h2>
        <div class="hy-panel__actions">
          <button type="button" class="hy-btn hy-btn--primary" :disabled="!blob || busy" @click="download">
            {{ busy ? t("common.tool.actions.working") : t("common.tool.actions.download") }}
          </button>
        </div>
      </div>
      <p v-if="names.length" class="hy-note">{{ names.join(" · ") }}</p>
      <p v-else class="hy-note">—</p>
    </section>
  </div>
</template>
