<script setup lang="ts">
import { onBeforeUnmount, ref } from "vue";
import { useI18n } from "vue-i18n";
import { makeSamplePdf } from "@haoyang/pdf-tools";
import { triggerDownload } from "./imageRuntime";
import { isPdfError, renderPdfPage } from "./pdfRuntime";

const { t } = useI18n();

const LIMIT = 20 * 1024 * 1024;

const fileInput = ref<HTMLInputElement | null>(null);
const page = ref("1");
const total = ref(0);
const preview = ref("");
const error = ref("");
const busy = ref(false);
let source: ArrayBuffer | Uint8Array | null = null;
let blob: Blob | null = null;

function pick(): void {
  fileInput.value?.click();
}

function fail(err: unknown): string {
  if (isPdfError(err, "pages")) return t("tools.pdfimg.tooMany");
  if (isPdfError(err, "encrypt") || isPdfError(err, "password")) return t("tools.pdfmerge.encrypted");
  return t("common.tool.error", { message: err instanceof Error ? err.message : String(err) });
}

let showSeq = 0;

async function showPage(buffer: ArrayBuffer | Uint8Array, pageNumber: number): Promise<void> {
  const seq = ++showSeq;
  busy.value = true;
  error.value = "";
  try {
    const result = await renderPdfPage(buffer, pageNumber);
    if (seq !== showSeq) return;
    source = buffer;
    blob = result.blob;
    total.value = result.pages;
    page.value = String(pageNumber);
    if (preview.value) URL.revokeObjectURL(preview.value);
    preview.value = URL.createObjectURL(result.blob);
  } catch (err) {
    if (seq !== showSeq) return;
    source = null;
    blob = null;
    total.value = 0;
    if (preview.value) URL.revokeObjectURL(preview.value);
    preview.value = "";
    error.value = fail(err);
  } finally {
    if (seq === showSeq) busy.value = false;
  }
}

async function onFile(event: Event): Promise<void> {
  const target = event.target as HTMLInputElement;
  const file = target.files?.[0];
  target.value = "";
  if (!file) return;
  if (file.size > LIMIT) {
    error.value = t("tools.pdfmerge.tooLarge");
    return;
  }
  await showPage(await file.arrayBuffer(), 1);
}

async function onPageChange(): Promise<void> {
  if (!source) return;
  const next = Math.min(total.value || 1, Math.max(1, Math.round(Number(page.value) || 1)));
  await showPage(source, next);
}

async function sample(): Promise<void> {
  await showPage(await makeSamplePdf("Preview"), 1);
}

function download(): void {
  if (!blob) return;
  const url = URL.createObjectURL(blob);
  triggerDownload(url, `page-${page.value}.png`);
  window.setTimeout(() => URL.revokeObjectURL(url), 2000);
}

onBeforeUnmount(() => {
  if (preview.value) URL.revokeObjectURL(preview.value);
});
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
            :disabled="!total && !error"
            @click="
              source = null;
              total = 0;
              blob = null;
              preview = '';
              error = '';
            "
          >
            {{ t("common.tool.actions.clear") }}
          </button>
        </div>
      </div>
      <p class="hy-note">{{ t("tools.pdfimg.hint") }}</p>
      <input ref="fileInput" class="hy-hidden-input" type="file" accept="application/pdf,.pdf" tabindex="-1" @change="onFile" />
      <div class="hy-file-row">
        <button type="button" class="hy-btn hy-btn--primary" @click="pick">
          {{ total ? t("common.tool.actions.rechoose") : t("common.tool.actions.choose") }}
        </button>
        <button type="button" class="hy-btn hy-btn--ghost" :disabled="busy" @click="sample">
          {{ t("common.tool.actions.sample") }}
        </button>
      </div>
      <div v-if="total" class="hy-form-row">
        <div class="hy-field hy-field--plain">
          <label for="pdfimg-page">{{ t("tools.pdfimg.page") }}</label>
          <input
            id="pdfimg-page"
            v-model="page"
            class="hy-input"
            type="number"
            min="1"
            :max="total"
            @change="onPageChange"
          />
        </div>
        <div class="hy-field hy-field--plain">
          <button type="button" class="hy-btn hy-btn--ghost" :disabled="busy" @click="onPageChange">
            {{ t("common.tool.actions.convert") }}
          </button>
        </div>
      </div>
      <p v-if="total" class="hy-note">{{ t("tools.pdfsplit.total", { n: total }) }}</p>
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
      <img v-if="preview" class="hy-preview" :src="preview" :alt="t('tools.pdfimg.name')" />
      <p v-else class="hy-note">—</p>
    </section>
  </div>
</template>
