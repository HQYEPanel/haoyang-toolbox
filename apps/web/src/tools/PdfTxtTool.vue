<script setup lang="ts">
import { ref } from "vue";
import { useI18n } from "vue-i18n";
import { CopyButton } from "@haoyang/ui";
import { makeSamplePdf } from "@haoyang/pdf-tools";
import { triggerDownload } from "./imageRuntime";
import { extractPdfText, isPdfError } from "./pdfRuntime";

const { t } = useI18n();

const LIMIT = 20 * 1024 * 1024;

const fileInput = ref<HTMLInputElement | null>(null);
const error = ref("");
const busy = ref(false);
const output = ref("");
const pages = ref(0);
const hasFile = ref(false);

function pick(): void {
  fileInput.value?.click();
}

async function run(buffer: ArrayBuffer | Uint8Array): Promise<void> {
  busy.value = true;
  error.value = "";
  try {
    const result = await extractPdfText(buffer);
    output.value = result.text;
    pages.value = result.pages;
    if (!result.text.trim()) error.value = t("tools.pdftxt.empty");
  } catch (err) {
    output.value = "";
    pages.value = 0;
    if (isPdfError(err, "pages")) error.value = t("tools.pdftxt.tooMany");
    else if (isPdfError(err, "encrypt") || isPdfError(err, "password")) error.value = t("tools.pdftxt.encrypted");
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
    error.value = t("tools.pdftxt.tooLarge");
    return;
  }
  hasFile.value = true;
  await run(await file.arrayBuffer());
}

async function sample(): Promise<void> {
  hasFile.value = true;
  await run(await makeSamplePdf("Haoyang Toolbox"));
}

function download(): void {
  const blob = new Blob([output.value], { type: "text/plain;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  triggerDownload(url, "pdf-text.txt");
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
              hasFile = false;
              output = '';
              pages = 0;
              error = '';
            "
          >
            {{ t("common.tool.actions.clear") }}
          </button>
        </div>
      </div>
      <p class="hy-note">{{ t("tools.pdftxt.hint") }}</p>
      <input ref="fileInput" class="hy-hidden-input" type="file" accept="application/pdf,.pdf" tabindex="-1" @change="onFile" />
      <div class="hy-file-row">
        <button type="button" class="hy-btn hy-btn--primary" @click="pick">
          {{ hasFile ? t("common.tool.actions.rechoose") : t("common.tool.actions.choose") }}
        </button>
        <button type="button" class="hy-btn hy-btn--ghost" :disabled="busy" @click="sample">
          {{ t("common.tool.actions.sample") }}
        </button>
      </div>
      <p v-if="pages" class="hy-note">{{ t("tools.pdftxt.pages", { n: pages }) }}</p>
      <p v-if="error" class="hy-error" role="alert">{{ error }}</p>
    </section>

    <section class="hy-panel">
      <div class="hy-panel__head">
        <h2>{{ t("common.tool.output") }}</h2>
        <div class="hy-panel__actions">
          <CopyButton
            :text="output"
            :label="t('common.tool.actions.copy')"
            :copied-label="t('common.tool.actions.copied')"
            :failed-label="t('common.tool.actions.copyFailed')"
          />
          <button type="button" class="hy-btn hy-btn--ghost" :disabled="!output" @click="download">
            {{ t("common.tool.actions.download") }}
          </button>
        </div>
      </div>
      <textarea
        class="hy-textarea"
        :value="output"
        :placeholder="t('common.tool.output')"
        :aria-label="t('common.tool.output')"
        readonly
        spellcheck="false"
      />
    </section>
  </div>
</template>
