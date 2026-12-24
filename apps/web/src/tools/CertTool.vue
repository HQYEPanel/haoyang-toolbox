<script setup lang="ts">
import { computed, ref, watch } from "vue";
import { useI18n } from "vue-i18n";
import { CopyButton } from "@haoyang/ui";
import { derToPem, readCertificate, type CertificateInfo } from "@haoyang/file-tools";

const { t } = useI18n();

const FILE_LIMIT = 1024 * 1024;

const pem = ref("");
const fileError = ref("");
const fileInput = ref<HTMLInputElement | null>(null);

const parsed = computed<{ result: CertificateInfo | null; error: string }>(() => {
  const trimmed = pem.value.trim();
  if (!trimmed) return { result: null, error: "" };
  try {
    return { result: readCertificate(trimmed), error: "" };
  } catch {
    return { result: null, error: t("tools.cert.invalid") };
  }
});

const displayError = computed(() => fileError.value || parsed.value.error);

watch(pem, () => {
  fileError.value = "";
});

function choose(): void {
  fileInput.value?.click();
}

async function onFile(event: Event): Promise<void> {
  const input = event.target as HTMLInputElement;
  const file = input.files?.[0];
  input.value = "";
  if (!file) return;
  fileError.value = "";
  if (file.size > FILE_LIMIT) {
    pem.value = "";
    fileError.value = t("tools.cert.invalid");
    return;
  }
  try {
    const bytes = new Uint8Array(await file.arrayBuffer());
    const text = new TextDecoder().decode(bytes);
    pem.value = text.trimStart().startsWith("-----BEGIN ") ? text : derToPem(bytes);
  } catch {
    pem.value = "";
    fileError.value = t("tools.cert.invalid");
  }
}

function clear(): void {
  pem.value = "";
  fileError.value = "";
}

function downloadDer(): void {
  const info = parsed.value.result;
  if (!info) return;
  const copy = new Uint8Array(info.der.byteLength);
  copy.set(info.der);
  const url = URL.createObjectURL(new Blob([copy.buffer], { type: "application/pkix-cert" }));
  const link = document.createElement("a");
  link.href = url;
  link.download = "certificate.cer";
  link.rel = "noopener";
  document.body.appendChild(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 2000);
}
</script>

<template>
  <div class="tool-grid">
    <section class="hy-panel">
      <div class="hy-panel__head">
        <h2>{{ t("common.tool.input") }}</h2>
        <div class="hy-panel__actions">
          <button type="button" class="hy-btn hy-btn--ghost" :disabled="!pem && !fileError" @click="clear">
            {{ t("common.tool.actions.clear") }}
          </button>
        </div>
      </div>
      <p class="hy-note">{{ t("tools.cert.hint") }}</p>
      <div class="hy-file-row">
        <input
          ref="fileInput"
          id="cert-file"
          class="cert-native"
          type="file"
          accept=".pem,.cer,.crt,.der,application/pkix-cert,application/x-pem-file"
          tabindex="-1"
          aria-hidden="true"
          @change="onFile"
        />
        <button type="button" class="hy-btn hy-btn--ghost" @click="choose">{{ t("tools.cert.choose") }}</button>
      </div>
      <div class="hy-field hy-field--plain">
        <label for="cert-pem">PEM / DER</label>
        <textarea
          id="cert-pem"
          v-model="pem"
          class="hy-textarea"
          rows="9"
          spellcheck="false"
          :placeholder="t('tools.cert.placeholder')"
        ></textarea>
      </div>
      <p v-if="displayError" class="hy-error" role="alert">{{ displayError }}</p>
    </section>

    <section class="hy-panel">
      <div class="hy-panel__head">
        <h2>{{ t("common.tool.output") }}</h2>
        <div class="hy-panel__actions">
          <CopyButton
            :text="parsed.result?.pem ?? ''"
            :label="t('common.tool.actions.copy')"
            :copied-label="t('common.tool.actions.copied')"
            :failed-label="t('common.tool.actions.copyFailed')"
            :disabled="!parsed.result"
          />
          <button
            id="cert-download"
            type="button"
            class="hy-btn hy-btn--ghost"
            :disabled="!parsed.result"
            @click="downloadDer"
          >
            {{ t("tools.cert.der") }}
          </button>
        </div>
      </div>
      <textarea
        id="cert-output"
        class="hy-textarea"
        rows="6"
        readonly
        spellcheck="false"
        :value="parsed.result?.pem ?? ''"
      ></textarea>
      <dl v-if="parsed.result" class="hy-kv cert-kv">
        <dt>{{ t("tools.cert.subject") }}</dt>
        <dd class="hy-code">{{ parsed.result.subject || "—" }}</dd>
        <dt>{{ t("tools.cert.issuer") }}</dt>
        <dd class="hy-code">{{ parsed.result.issuer || "—" }}</dd>
        <dt>{{ t("tools.cert.serial") }}</dt>
        <dd class="hy-code">{{ parsed.result.serial }}</dd>
        <dt>{{ t("tools.cert.from") }}</dt>
        <dd class="hy-code">{{ parsed.result.notBefore }}</dd>
        <dt>{{ t("tools.cert.to") }}</dt>
        <dd class="hy-code">{{ parsed.result.notAfter }}</dd>
      </dl>
      <p v-else class="hy-note">—</p>
    </section>
  </div>
</template>

<style scoped>
.cert-native {
  display: none;
}
.cert-kv {
  margin-top: 12px;
}
</style>
