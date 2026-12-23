<script setup lang="ts">
import { ref } from "vue";
import { useI18n } from "vue-i18n";
import { CopyButton } from "@haoyang/ui";
import { pngPagesToA4Pdf } from "@haoyang/pdf-tools";
import { docxPlainText } from "@haoyang/file-tools";
import { triggerDownload } from "./imageRuntime";
import { isPdfError, pdfFileBlob, textToPngPages } from "./pdfRuntime";

const { t } = useI18n();

const FILE_LIMIT = 8 * 1024 * 1024;

const text = ref("");
const error = ref("");
const busy = ref(false);
const fileInput = ref<HTMLInputElement | null>(null);

function clear(): void {
  text.value = "";
  error.value = "";
}

function choose(): void {
  fileInput.value?.click();
}

async function onFile(event: Event): Promise<void> {
  const input = event.target as HTMLInputElement;
  const file = input.files?.[0];
  input.value = "";
  if (!file) return;
  error.value = "";
  text.value = "";
  if (!file.name.toLowerCase().endsWith(".docx")) {
    error.value = t("tools.docx.needDocx");
    return;
  }
  if (file.size > FILE_LIMIT) {
    error.value = t("tools.docx.tooLarge");
    return;
  }
  try {
    text.value = await docxPlainText(await file.arrayBuffer());
  } catch {
    error.value = t("tools.docx.bad");
  }
}

function downloadTxt(): void {
  const body = text.value;
  if (!body.trim()) return;
  const url = URL.createObjectURL(new Blob([body], { type: "text/plain;charset=utf-8" }));
  triggerDownload(url, "document.txt");
  window.setTimeout(() => URL.revokeObjectURL(url), 2000);
}

async function downloadPdf(): Promise<void> {
  const body = text.value;
  if (!body.trim() || busy.value) return;
  busy.value = true;
  error.value = "";
  try {
    const pages = await textToPngPages(body);
    const bytes = await pngPagesToA4Pdf(pages);
    const url = URL.createObjectURL(pdfFileBlob(bytes));
    triggerDownload(url, "document.pdf");
    window.setTimeout(() => URL.revokeObjectURL(url), 4000);
  } catch (err) {
    error.value = isPdfError(err, "pages") ? t("tools.pdfimg.tooMany") : t("tools.docx.bad");
  } finally {
    busy.value = false;
  }
}
</script>

<template>
  <div class="tool-grid">
    <section class="hy-panel">
      <div class="hy-panel__head">
        <h2>{{ t("common.tool.input") }}</h2>
        <div class="hy-panel__actions">
          <button type="button" class="hy-btn hy-btn--ghost" :disabled="!text && !error" @click="clear">
            {{ t("common.tool.actions.clear") }}
          </button>
        </div>
      </div>
      <p class="hy-note">{{ t("tools.docx.hint") }}</p>
      <div class="hy-file-row">
        <input
          ref="fileInput"
          id="docx-file"
          class="docx-native"
          type="file"
          accept=".docx,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
          tabindex="-1"
          aria-hidden="true"
          @change="onFile"
        />
        <button type="button" class="hy-btn hy-btn--ghost" @click="choose">{{ t("tools.docx.choose") }}</button>
      </div>
      <p v-if="error" class="hy-error" role="alert">{{ error }}</p>
    </section>

    <section class="hy-panel">
      <div class="hy-panel__head">
        <h2>{{ t("common.tool.output") }}</h2>
        <div class="hy-panel__actions">
          <CopyButton
            :text="text"
            :label="t('common.tool.actions.copy')"
            :copied-label="t('common.tool.actions.copied')"
            :failed-label="t('common.tool.actions.copyFailed')"
            :disabled="!text.trim()"
          />
          <button id="docx-txt" type="button" class="hy-btn hy-btn--ghost" :disabled="!text.trim()" @click="downloadTxt">
            {{ t("tools.docx.txt") }}
          </button>
          <button id="docx-pdf" type="button" class="hy-btn hy-btn--primary" :disabled="!text.trim() || busy" @click="downloadPdf">
            {{ busy ? t("common.tool.actions.working") : t("tools.docx.pdf") }}
          </button>
        </div>
      </div>
      <div class="hy-field hy-field--plain">
        <label for="docx-text">Text</label>
        <textarea id="docx-text" v-model="text" class="hy-textarea" rows="12" spellcheck="false"></textarea>
      </div>
      <p v-if="error" class="hy-error" role="alert">{{ error }}</p>
    </section>
  </div>
</template>

<style scoped>
.docx-native {
  display: none;
}
</style>
