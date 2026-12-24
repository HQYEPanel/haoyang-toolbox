<script setup lang="ts">
import { ref } from "vue";
import { useI18n } from "vue-i18n";
import { CopyButton } from "@haoyang/ui";
import { formatBytes } from "@haoyang/image-tools";
import { hashBytes } from "@haoyang/file-tools";

const { t } = useI18n();

const LIMIT = 20 * 1024 * 1024;

const fileInput = ref<HTMLInputElement | null>(null);
const output = ref("");
const error = ref("");
const loading = ref(false);
let seq = 0;

function choose(): void {
  fileInput.value?.click();
}

async function onFile(event: Event): Promise<void> {
  const input = event.target as HTMLInputElement;
  const file = input.files?.[0];
  input.value = "";
  if (!file) return;
  if (file.size > LIMIT) {
    seq += 1;
    loading.value = false;
    error.value = t("tools.filehash.tooLarge");
    output.value = "";
    return;
  }
  const id = ++seq;
  loading.value = true;
  error.value = "";
  try {
    const buf = new Uint8Array(await file.arrayBuffer());
    const digest = await hashBytes(buf);
    if (id !== seq) return;
    output.value = [
      `${t("tools.filehash.name")}  ${file.name}`,
      `${t("tools.filehash.size")}  ${file.size} (${formatBytes(file.size)})`,
      `MD5      ${digest.md5}`,
      `SHA-1    ${digest.sha1}`,
      `SHA-256  ${digest.sha256}`,
      `SHA-512  ${digest.sha512}`,
    ].join("\n");
  } catch {
    if (id !== seq) return;
    error.value = t("common.tool.error", { message: "hash" });
    output.value = "";
  } finally {
    if (id === seq) loading.value = false;
  }
}

function clear(): void {
  seq += 1;
  loading.value = false;
  output.value = "";
  error.value = "";
}
</script>

<template>
  <div class="tool-stack">
    <section class="hy-panel">
      <div class="hy-panel__head">
        <h2>{{ t("common.tool.input") }}</h2>
      </div>
      <div class="fh-row">
        <input
          ref="fileInput"
          id="filehash-input"
          class="fh-native"
          type="file"
          tabindex="-1"
          aria-hidden="true"
          @change="onFile"
        />
        <button type="button" class="hy-btn hy-btn--primary" @click="choose">{{ t("tools.filehash.choose") }}</button>
        <span class="hy-note">{{ loading ? t("common.tool.actions.working") : t("tools.filehash.hint") }}</span>
      </div>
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
            :disabled="output === ''"
          />
          <button type="button" class="hy-btn hy-btn--ghost" :disabled="output === '' && error === ''" @click="clear">
            {{ t("common.tool.actions.clear") }}
          </button>
        </div>
      </div>
      <textarea
        id="filehash-output"
        class="hy-textarea hy-code"
        :value="output"
        readonly
        rows="8"
        spellcheck="false"
        :placeholder="t('tools.filehash.hint')"
        :aria-label="t('common.tool.output')"
      />
    </section>
  </div>
</template>

<style scoped>
.fh-row {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 10px;
}
.fh-native {
  position: absolute;
  width: 1px;
  height: 1px;
  overflow: hidden;
  opacity: 0;
  pointer-events: none;
}
</style>
