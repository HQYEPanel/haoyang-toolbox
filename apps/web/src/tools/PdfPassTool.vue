<script setup lang="ts">
import { ref } from "vue";
import { useI18n } from "vue-i18n";
import { encryptPdf, makeSamplePdf } from "@haoyang/pdf-tools";
import { triggerDownload } from "./imageRuntime";
import { isPdfError, pdfFileBlob } from "./pdfRuntime";

const { t } = useI18n();

const LIMIT = 20 * 1024 * 1024;

const fileInput = ref<HTMLInputElement | null>(null);
const password = ref("");
const confirm = ref("");
const error = ref("");
const info = ref("");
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
  if (!password.value.trim()) {
    error.value = t("tools.pdfpass.empty");
    return;
  }
  if (password.value !== confirm.value) {
    error.value = t("tools.pdfpass.mismatch");
    return;
  }
  busy.value = true;
  error.value = "";
  info.value = "";
  try {
    const bytes = await encryptPdf(source, password.value);
    blob.value = pdfFileBlob(bytes);
    ready.value = true;
  } catch (err) {
    blob.value = null;
    ready.value = false;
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
  loadBuffer(await file.arrayBuffer());
}

async function sample(): Promise<void> {
  loadBuffer(await makeSamplePdf("Locked"));
  password.value = "1234";
  confirm.value = "1234";
  info.value = t("tools.pdfpass.samplePass");
}

function download(): void {
  if (!blob.value) return;
  const url = URL.createObjectURL(blob.value);
  triggerDownload(url, "locked.pdf");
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
              password = '';
              confirm = '';
              info = '';
              error = '';
            "
          >
            {{ t("common.tool.actions.clear") }}
          </button>
        </div>
      </div>
      <p class="hy-note">{{ t("tools.pdfpass.hint") }}</p>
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
          <label for="pdfpass-pass">{{ t("tools.pdfpass.password") }}</label>
          <input id="pdfpass-pass" v-model="password" class="hy-input" type="password" autocomplete="off" />
        </div>
        <div class="hy-field hy-field--plain">
          <label for="pdfpass-confirm">{{ t("tools.pdfpass.confirm") }}</label>
          <input id="pdfpass-confirm" v-model="confirm" class="hy-input" type="password" autocomplete="off" />
        </div>
      </div>
      <div class="hy-file-row">
        <button type="button" class="hy-btn hy-btn--ghost" :disabled="!hasFile || busy" @click="apply">
          {{ t("tools.pdfpass.apply") }}
        </button>
      </div>
      <p v-if="info" class="hy-note">{{ info }}</p>
      <p v-if="error" class="hy-error" role="alert">{{ error }}</p>
    </section>

    <section class="hy-panel">
      <div class="hy-panel__head">
        <h2>{{ t("common.tool.output") }}</h2>
        <div class="hy-panel__actions">
          <button type="button" class="hy-btn hy-btn--primary" :disabled="!ready || busy" @click="download">
            {{ busy ? t("common.tool.actions.working") : t("common.tool.actions.download") }}
          </button>
        </div>
      </div>
      <p v-if="ready" class="hy-note">{{ t("tools.pdfpass.apply") }} ✓</p>
      <p v-else class="hy-note">—</p>
    </section>
  </div>
</template>
