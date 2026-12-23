<script setup lang="ts">
import { ref } from "vue";
import { useI18n } from "vue-i18n";
import { makeSamplePdf, mergePdfs, pdfPageCount, splitPdf } from "@haoyang/pdf-tools";
import { triggerDownload } from "./imageRuntime";
import { isPdfError, pdfFileBlob } from "./pdfRuntime";

const { t } = useI18n();

const LIMIT = 20 * 1024 * 1024;

const fileInput = ref<HTMLInputElement | null>(null);
const from = ref("1");
const to = ref("1");
const total = ref(0);
const error = ref("");
const busy = ref(false);
const blob = ref<Blob | null>(null);
let source: ArrayBuffer | Uint8Array | null = null;
let fileName = "document.pdf";

function pick(): void {
  fileInput.value?.click();
}

async function loadBuffer(buffer: ArrayBuffer | Uint8Array): Promise<void> {
  busy.value = true;
  error.value = "";
  try {
    const count = await pdfPageCount(buffer);
    source = buffer;
    total.value = count;
    from.value = "1";
    to.value = String(count);
    blob.value = pdfFileBlob(await splitPdf(buffer, 1, count));
  } catch (err) {
    source = null;
    blob.value = null;
    total.value = 0;
    error.value =
      isPdfError(err, "encrypt") || isPdfError(err, "password")
        ? t("tools.pdfmerge.encrypted")
        : t("common.tool.error", { message: err instanceof Error ? err.message : String(err) });
  } finally {
    busy.value = false;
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
  fileName = file.name.replace(/\.pdf$/i, "") || "document";
  await loadBuffer(await file.arrayBuffer());
}

async function applyRange(): Promise<void> {
  if (!source) return;
  busy.value = true;
  error.value = "";
  try {
    blob.value = pdfFileBlob(await splitPdf(source, Number(from.value), Number(to.value)));
  } catch {
    blob.value = null;
    error.value = t("tools.pdfsplit.invalid");
  } finally {
    busy.value = false;
  }
}

async function sample(): Promise<void> {
  fileName = "sample";
  const first = await makeSamplePdf("Page 1");
  const second = await makeSamplePdf("Page 2", "Keep this page");
  await loadBuffer(await mergePdfs([first, second]));
}

function download(): void {
  if (!blob.value) return;
  const url = URL.createObjectURL(blob.value);
  triggerDownload(url, `${fileName}-split.pdf`);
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
            :disabled="!total && !error"
            @click="
              source = null;
              total = 0;
              blob = null;
              error = '';
            "
          >
            {{ t("common.tool.actions.clear") }}
          </button>
        </div>
      </div>
      <p class="hy-note">{{ t("tools.pdfsplit.hint") }}</p>
      <input ref="fileInput" class="hy-hidden-input" type="file" accept="application/pdf,.pdf" tabindex="-1" @change="onFile" />
      <div class="hy-file-row">
        <button type="button" class="hy-btn hy-btn--primary" @click="pick">
          {{ total ? t("common.tool.actions.rechoose") : t("common.tool.actions.choose") }}
        </button>
        <button type="button" class="hy-btn hy-btn--ghost" :disabled="busy" @click="sample">
          {{ t("common.tool.actions.sample") }}
        </button>
      </div>
      <div class="hy-form-row">
        <div class="hy-field hy-field--plain">
          <label for="pdfsplit-from">{{ t("tools.pdfsplit.from") }}</label>
          <input id="pdfsplit-from" v-model="from" class="hy-input" type="number" min="1" :max="total || 1" />
        </div>
        <div class="hy-field hy-field--plain">
          <label for="pdfsplit-to">{{ t("tools.pdfsplit.to") }}</label>
          <input id="pdfsplit-to" v-model="to" class="hy-input" type="number" min="1" :max="total || 1" />
        </div>
        <div class="hy-field hy-field--plain">
          <button type="button" class="hy-btn hy-btn--ghost" :disabled="!source || busy" @click="applyRange">
            {{ t("tools.pdfsplit.apply") }}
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
      <p v-if="blob" class="hy-note">{{ t("tools.pdfsplit.apply") }} · {{ from }}–{{ to }}</p>
      <p v-else class="hy-note">—</p>
    </section>
  </div>
</template>
