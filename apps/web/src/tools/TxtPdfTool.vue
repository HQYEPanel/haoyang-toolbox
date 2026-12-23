<script setup lang="ts">
import { ref } from "vue";
import { useI18n } from "vue-i18n";
import { pngPagesToA4Pdf } from "@haoyang/pdf-tools";
import { triggerDownload } from "./imageRuntime";
import { isPdfError, pdfFileBlob, textToPngPages } from "./pdfRuntime";

const { t } = useI18n();

const text = ref("");
const error = ref("");
const busy = ref(false);
const ready = ref(false);
const blob = ref<Blob | null>(null);

async function run(value: string): Promise<void> {
  const body = value.trim();
  if (!body) {
    error.value = t("tools.txtpdf.empty");
    blob.value = null;
    ready.value = false;
    return;
  }
  busy.value = true;
  error.value = "";
  try {
    const pages = await textToPngPages(body);
    const bytes = await pngPagesToA4Pdf(pages);
    blob.value = pdfFileBlob(bytes);
    ready.value = true;
  } catch (err) {
    blob.value = null;
    ready.value = false;
    error.value = isPdfError(err, "pages")
      ? t("tools.pdfimg.tooMany")
      : t("common.tool.error", { message: err instanceof Error ? err.message : String(err) });
  } finally {
    busy.value = false;
  }
}

function fillSample(): void {
  const sample = t("tools.txtpdf.sample");
  text.value = sample;
  void run(sample);
}

function download(): void {
  if (!blob.value) return;
  const url = URL.createObjectURL(blob.value);
  triggerDownload(url, "text.pdf");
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
            :disabled="!text && !error"
            @click="
              text = '';
              error = '';
              blob = null;
              ready = false;
            "
          >
            {{ t("common.tool.actions.clear") }}
          </button>
        </div>
      </div>
      <p class="hy-note">{{ t("tools.txtpdf.hint") }}</p>
      <div class="hy-field hy-field--plain">
        <label for="txtpdf-text">{{ t("tools.txtpdf.placeholder") }}</label>
        <textarea
          id="txtpdf-text"
          v-model="text"
          class="hy-textarea"
          rows="10"
          spellcheck="false"
          :placeholder="t('tools.txtpdf.placeholder')"
        />
      </div>
      <div class="hy-file-row">
        <button type="button" class="hy-btn hy-btn--primary" :disabled="busy" @click="run(text)">
          {{ busy ? t("common.tool.actions.working") : t("tools.txtpdf.make") }}
        </button>
        <button type="button" class="hy-btn hy-btn--ghost" :disabled="busy" @click="fillSample">
          {{ t("common.tool.actions.sample") }}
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
      <p v-if="ready" class="hy-note">{{ t("tools.txtpdf.name") }} ✓</p>
      <p v-else class="hy-note">—</p>
    </section>
  </div>
</template>
