<script setup lang="ts">
import { ref } from "vue";
import { useI18n } from "vue-i18n";
import { CopyButton } from "@haoyang/ui";
import { decodeHtml, decodeUnicode, decodeUrl, encodeHtml, encodeUnicode, encodeUrl } from "@haoyang/text-tools";

const { t } = useI18n();

type Mode = "url" | "html" | "unicode";

const MODES: Mode[] = ["url", "html", "unicode"];

const mode = ref<Mode>("url");
const input = ref("");
const output = ref("");
const error = ref("");

function onMode(event: Event): void {
  mode.value = (event.target as HTMLSelectElement).value as Mode;
  output.value = "";
  error.value = "";
}

function run(action: "encode" | "decode"): void {
  error.value = "";
  try {
    if (mode.value === "url") {
      output.value = action === "encode" ? encodeUrl(input.value) : decodeUrl(input.value);
    } else if (mode.value === "html") {
      output.value = action === "encode" ? encodeHtml(input.value) : decodeHtml(input.value);
    } else {
      output.value = action === "encode" ? encodeUnicode(input.value) : decodeUnicode(input.value);
    }
  } catch {
    output.value = "";
    error.value = t("common.tool.error", { message: t("tools.decode.name") });
  }
}
</script>

<template>
  <div class="tool-grid">
    <section class="hy-panel">
      <div class="hy-panel__head">
        <h2>{{ t("common.tool.input") }}</h2>
      </div>
      <div class="hy-field hy-field--plain">
        <label for="decode-mode">{{ t("common.tool.input") }}</label>
        <select id="decode-mode" class="hy-select" :value="mode" @change="onMode">
          <option v-for="item in MODES" :key="item" :value="item">{{ t(`tools.decode.${item}`) }}</option>
        </select>
      </div>
      <textarea
        id="decode-input"
        v-model="input"
        class="hy-textarea"
        rows="7"
        spellcheck="false"
        :aria-label="t('common.tool.input')"
      />
      <div class="dec-actions">
        <button type="button" class="hy-btn hy-btn--primary" @click="run('encode')">{{ t("tools.decode.encode") }}</button>
        <button type="button" class="hy-btn" @click="run('decode')">{{ t("tools.decode.decode") }}</button>
        <button type="button" class="hy-btn hy-btn--ghost" @click="input = ''; output = ''; error = ''">
          {{ t("common.tool.actions.clear") }}
        </button>
      </div>
    </section>

    <section class="hy-panel">
      <div class="hy-panel__head">
        <h2>{{ t("common.tool.output") }}</h2>
        <CopyButton
          :text="output"
          :label="t('common.tool.actions.copy')"
          :copied-label="t('common.tool.actions.copied')"
          :failed-label="t('common.tool.actions.copyFailed')"
          :disabled="output === ''"
        />
      </div>
      <p v-if="error" class="hy-error" role="alert">{{ error }}</p>
      <textarea
        id="decode-output"
        class="hy-textarea hy-code"
        :value="output"
        readonly
        rows="9"
        spellcheck="false"
        :aria-label="t('common.tool.output')"
      />
    </section>
  </div>
</template>

<style scoped>
.dec-actions {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  margin-top: 10px;
}
</style>
