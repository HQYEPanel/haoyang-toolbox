<script setup lang="ts">
import { ref, watch } from "vue";
import { useI18n } from "vue-i18n";
import { CopyButton } from "@haoyang/ui";
import { compressText, decompressText } from "@haoyang/file-tools";

const { t } = useI18n();

type Mode = "compress" | "decompress";

const mode = ref<Mode>("compress");
const input = ref("");
const output = ref("");
const error = ref("");
const busy = ref(false);
let seq = 0;

watch(
  [input, mode],
  async ([text, current]) => {
    const my = ++seq;
    error.value = "";
    const raw = text.trim();
    if (!raw) {
      output.value = "";
      busy.value = false;
      return;
    }
    busy.value = true;
    try {
      const result = current === "compress" ? await compressText(text) : await decompressText(raw);
      if (my !== seq) return;
      output.value = result;
      error.value = "";
    } catch (err) {
      if (my !== seq) return;
      output.value = "";
      const code = err instanceof Error ? err.message : "";
      error.value = code === "tooLarge" ? t("tools.string-compress.tooLarge") : t("tools.string-compress.invalid");
    } finally {
      if (my === seq) busy.value = false;
    }
  },
  { immediate: true },
);

function onMode(event: Event): void {
  const next = (event.target as HTMLSelectElement).value as Mode;
  mode.value = next;
  input.value = "";
  output.value = "";
  error.value = "";
}

async function fillSample(): Promise<void> {
  const sample = t("tools.string-compress.sample");
  error.value = "";
  if (mode.value === "compress") {
    input.value = sample;
    return;
  }
  try {
    const packed = await compressText(sample);
    if (mode.value !== "decompress") return;
    input.value = packed;
  } catch {
    if (mode.value !== "decompress") return;
    input.value = "";
    error.value = t("tools.string-compress.invalid");
  }
}

function clearAll(): void {
  input.value = "";
  output.value = "";
  error.value = "";
}
</script>

<template>
  <div class="tool-grid">
    <section class="hy-panel">
      <div class="hy-panel__head">
        <h2>{{ t("common.tool.input") }}</h2>
        <div class="hy-panel__actions">
          <button type="button" class="hy-btn hy-btn--ghost" @click="fillSample">{{ t("common.tool.actions.sample") }}</button>
          <button type="button" class="hy-btn hy-btn--ghost" @click="clearAll">{{ t("common.tool.actions.clear") }}</button>
        </div>
      </div>
      <div class="hy-field hy-field--plain">
        <label for="string-compress-mode">{{ t("tools.string-compress.mode") }}</label>
        <select id="string-compress-mode" class="hy-select" :value="mode" @change="onMode">
          <option value="compress">{{ t("tools.string-compress.modeCompress") }}</option>
          <option value="decompress">{{ t("tools.string-compress.modeDecompress") }}</option>
        </select>
      </div>
      <p class="hy-note">{{ t(`tools.string-compress.hint.${mode}`) }}</p>
      <textarea
        id="string-compress-input"
        v-model="input"
        class="hy-textarea hy-result--mono"
        rows="11"
        spellcheck="false"
        :placeholder="t(`tools.string-compress.placeholder.${mode}`)"
      />
    </section>

    <section class="hy-panel">
      <div class="hy-panel__head">
        <h2>{{ t("common.tool.output") }}</h2>
        <CopyButton
          :text="output"
          :label="t('common.tool.actions.copy')"
          :copied-label="t('common.tool.actions.copied')"
          :failed-label="t('common.tool.actions.copyFailed')"
          :disabled="!output"
        />
      </div>
      <p v-if="error" id="string-compress-error" class="hy-error" role="alert">{{ error }}</p>
      <textarea
        v-else
        id="string-compress-output"
        class="hy-textarea hy-result--mono"
        :value="output"
        readonly
        rows="9"
        spellcheck="false"
        :aria-label="t('common.tool.output')"
      />
      <p v-if="busy" class="hy-note">{{ t("common.tool.actions.working") }}</p>
      <p v-else-if="mode === 'compress' && output" id="string-compress-ratio" class="hy-note">
        {{ t("tools.string-compress.ratio", { input: input.length, output: output.length }) }}
      </p>
      <p v-else class="hy-note">{{ t("tools.string-compress.note") }}</p>
    </section>
  </div>
</template>
