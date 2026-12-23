<script setup lang="ts">
import { ref } from "vue";
import { useI18n } from "vue-i18n";
import { makeSamplePdf, mergePdfs, pdfPageCount } from "@haoyang/pdf-tools";
import { triggerDownload } from "./imageRuntime";
import { isPdfError, pdfFileBlob } from "./pdfRuntime";

const { t } = useI18n();

const MAX_FILES = 10;
const LIMIT = 20 * 1024 * 1024;

const fileInput = ref<HTMLInputElement | null>(null);
const names = ref<string[]>([]);
const error = ref("");
const busy = ref(false);
const pages = ref(0);
const blob = ref<Blob | null>(null);

function pick(): void {
  fileInput.value?.click();
}

async function run(buffers: (ArrayBuffer | Uint8Array)[]): Promise<void> {
  busy.value = true;
  error.value = "";
  try {
    const bytes = await mergePdfs(buffers);
    blob.value = pdfFileBlob(bytes);
    pages.value = await pdfPageCount(bytes);
  } catch (err) {
    blob.value = null;
    pages.value = 0;
    error.value =
      isPdfError(err, "encrypt") || isPdfError(err, "password")
        ? t("tools.pdfmerge.encrypted")
        : t("common.tool.error", { message: err instanceof Error ? err.message : String(err) });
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
    error.value = t("tools.pdfmerge.tooLarge");
    return;
  }
  names.value = files.map((file) => file.name);
  blob.value = null;
  pages.value = 0;
  await run(await Promise.all(files.map((file) => file.arrayBuffer())));
}

async function sample(): Promise<void> {
  names.value = [t("tools.pdfmerge.sampleA"), t("tools.pdfmerge.sampleB")];
  await run([await makeSamplePdf("Page 1"), await makeSamplePdf("Page 2")]);
}

function download(): void {
  if (!blob.value) return;
  const url = URL.createObjectURL(blob.value);
  triggerDownload(url, "merged.pdf");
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
              pages = 0;
              error = '';
            "
          >
            {{ t("common.tool.actions.clear") }}
          </button>
        </div>
      </div>
      <p class="hy-note">{{ t("tools.pdfmerge.hint") }}</p>
      <input
        ref="fileInput"
        class="hy-hidden-input"
        type="file"
        accept="application/pdf,.pdf"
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
      <p v-if="names.length" class="hy-note">{{ names.join(" · ") }}</p>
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
      <p v-if="pages" class="hy-result-primary">{{ t("tools.pdfmerge.pages", { n: pages }) }}</p>
      <p v-else class="hy-note">—</p>
    </section>
  </div>
</template>
