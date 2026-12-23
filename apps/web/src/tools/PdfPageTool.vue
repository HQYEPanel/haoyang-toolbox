<script setup lang="ts">
import { ref } from "vue";
import { useI18n } from "vue-i18n";
import { makeSamplePdf, stampPageNumbers, type PageNumPos } from "@haoyang/pdf-tools";
import { triggerDownload } from "./imageRuntime";
import { isPdfError, pdfFileBlob } from "./pdfRuntime";

const { t } = useI18n();

const LIMIT = 20 * 1024 * 1024;

const fileInput = ref<HTMLInputElement | null>(null);
const position = ref<PageNumPos>("bottom");
const withTotal = ref(true);
const start = ref("1");
const error = ref("");
const busy = ref(false);
const ready = ref(false);
const hasFile = ref(false);
const blob = ref<Blob | null>(null);
let source: ArrayBuffer | Uint8Array | null = null;

function pick(): void {
  fileInput.value?.click();
}

function loadBuffer(buffer: ArrayBuffer | Uint8Array): void {
  source = buffer;
  blob.value = null;
  ready.value = false;
  error.value = "";
  hasFile.value = true;
}

async function apply(): Promise<void> {
  if (!source) return;
  busy.value = true;
  error.value = "";
  try {
    const bytes = await stampPageNumbers(source, {
      position: position.value,
      withTotal: withTotal.value,
      start: Number(start.value),
    });
    blob.value = pdfFileBlob(bytes);
    ready.value = true;
  } catch (err) {
    blob.value = null;
    ready.value = false;
    if (isPdfError(err, "pages")) error.value = t("tools.pdfpage.tooMany");
    else if (isPdfError(err, "encrypt") || isPdfError(err, "password")) error.value = t("tools.pdfmerge.encrypted");
    else error.value = t("common.tool.error", { message: err instanceof Error ? err.message : String(err) });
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
    error.value = t("tools.pdfpage.tooLarge");
    return;
  }
  loadBuffer(await file.arrayBuffer());
}

async function sample(): Promise<void> {
  loadBuffer(await makeSamplePdf("Haoyang Toolbox", "", 3));
}

function download(): void {
  if (!blob.value) return;
  const url = URL.createObjectURL(blob.value);
  triggerDownload(url, "pages.pdf");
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
            :disabled="!hasFile && !error"
            @click="
              source = null;
              hasFile = false;
              ready = false;
              blob = null;
              error = '';
            "
          >
            {{ t("common.tool.actions.clear") }}
          </button>
        </div>
      </div>
      <p class="hy-note">{{ t("tools.pdfpage.hint") }}</p>
      <input ref="fileInput" class="hy-hidden-input" type="file" accept="application/pdf,.pdf" tabindex="-1" @change="onFile" />
      <div class="hy-file-row">
        <button type="button" class="hy-btn hy-btn--primary" @click="pick">
          {{ hasFile ? t("common.tool.actions.rechoose") : t("common.tool.actions.choose") }}
        </button>
        <button type="button" class="hy-btn hy-btn--ghost" :disabled="busy" @click="sample">
          {{ t("common.tool.actions.sample") }}
        </button>
      </div>
      <div class="hy-form-row">
        <div class="hy-field hy-field--plain">
          <label for="pdfpage-pos">{{ t("tools.pdfpage.position") }}</label>
          <select id="pdfpage-pos" v-model="position" class="hy-select">
            <option value="bottom">{{ t("tools.pdfpage.bottom") }}</option>
            <option value="bottomRight">{{ t("tools.pdfpage.bottomRight") }}</option>
            <option value="top">{{ t("tools.pdfpage.top") }}</option>
          </select>
        </div>
        <div class="hy-field hy-field--plain">
          <label for="pdfpage-start">{{ t("tools.pdfpage.start") }}</label>
          <input id="pdfpage-start" v-model="start" class="hy-input" type="number" min="1" max="9999" />
        </div>
      </div>
      <label class="hy-check">
        <input v-model="withTotal" type="checkbox" />
        <span>{{ t("tools.pdfpage.withTotal") }}</span>
      </label>
      <div class="hy-file-row">
        <button type="button" class="hy-btn hy-btn--primary" :disabled="!hasFile || busy" @click="apply">
          {{ busy ? t("common.tool.actions.working") : t("common.tool.actions.convert") }}
        </button>
      </div>
      <p v-if="error" class="hy-error" role="alert">{{ error }}</p>
    </section>

    <section class="hy-panel">
      <div class="hy-panel__head">
        <h2>{{ t("common.tool.output") }}</h2>
        <div class="hy-panel__actions">
          <button type="button" class="hy-btn hy-btn--primary" :disabled="!ready || busy" @click="download">
            {{ t("common.tool.actions.download") }}
          </button>
        </div>
      </div>
      <p v-if="ready" class="hy-note">{{ t("tools.pdfpage.name") }} ✓</p>
      <p v-else class="hy-note">—</p>
    </section>
  </div>
</template>
