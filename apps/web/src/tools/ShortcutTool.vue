<script setup lang="ts">
import { computed, ref } from "vue";
import { useI18n } from "vue-i18n";
import { CopyButton } from "@haoyang/ui";
import { buildUrlShortcut, shortcutFileName } from "@haoyang/file-tools";
import { triggerDownload } from "./imageRuntime";

const { t } = useI18n();

const url = ref("");
const name = ref("");
const icon = ref("");

const result = computed<{ text: string; error: string }>(() => {
  if (!url.value.trim()) return { text: "", error: "" };
  try {
    return { text: buildUrlShortcut({ url: url.value, name: name.value, icon: icon.value }), error: "" };
  } catch (err) {
    const code = err instanceof Error ? err.message : "";
    return { text: "", error: code === "protocol" ? t("tools.shortcut.errProtocol") : t("tools.shortcut.errInvalid") };
  }
});

const filename = computed(() => shortcutFileName(name.value));

function download(): void {
  if (!result.value.text) return;
  const blob = new Blob([result.value.text], { type: "application/octet-stream" });
  const objectUrl = URL.createObjectURL(blob);
  triggerDownload(objectUrl, filename.value);
  window.setTimeout(() => URL.revokeObjectURL(objectUrl), 4000);
}

function fillSample(): void {
  url.value = "https://hqyepanel.github.io/haoyang-toolbox/";
  name.value = "haoyang-toolbox";
  icon.value = "";
}

function clearAll(): void {
  url.value = "";
  name.value = "";
  icon.value = "";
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
      <p class="hy-note">{{ t("tools.shortcut.hint") }}</p>
      <div class="hy-field hy-field--plain">
        <label for="shortcut-url">{{ t("tools.shortcut.urlLabel") }}</label>
        <input
          id="shortcut-url"
          v-model="url"
          class="hy-input hy-result--mono"
          type="text"
          spellcheck="false"
          :placeholder="t('tools.shortcut.urlPlaceholder')"
        />
      </div>
      <div class="hy-field hy-field--plain">
        <label for="shortcut-name">{{ t("tools.shortcut.nameLabel") }}</label>
        <input
          id="shortcut-name"
          v-model="name"
          class="hy-input"
          type="text"
          spellcheck="false"
          :placeholder="t('tools.shortcut.namePlaceholder')"
        />
      </div>
      <div class="hy-field hy-field--plain">
        <label for="shortcut-icon">{{ t("tools.shortcut.iconLabel") }}</label>
        <input
          id="shortcut-icon"
          v-model="icon"
          class="hy-input hy-result--mono"
          type="text"
          spellcheck="false"
          :placeholder="t('tools.shortcut.iconPlaceholder')"
        />
      </div>
      <p class="hy-note">{{ t("tools.shortcut.note") }}</p>
    </section>

    <section class="hy-panel">
      <div class="hy-panel__head">
        <h2>{{ t("tools.shortcut.previewLabel") }}</h2>
        <CopyButton
          :text="result.text"
          :label="t('common.tool.actions.copy')"
          :copied-label="t('common.tool.actions.copied')"
          :failed-label="t('common.tool.actions.copyFailed')"
          :disabled="!result.text"
        />
      </div>
      <p v-if="result.error" id="shortcut-error" class="hy-error" role="alert">{{ result.error }}</p>
      <template v-else>
        <p v-if="!result.text" id="shortcut-empty" class="hy-note">{{ t("tools.shortcut.empty") }}</p>
        <textarea
          v-else
          id="shortcut-preview"
          class="hy-textarea hy-result--mono"
          readonly
          rows="8"
          spellcheck="false"
          :value="result.text"
          :aria-label="t('tools.shortcut.previewLabel')"
        />
      </template>
      <div class="sc-actions">
        <button id="shortcut-download" type="button" class="hy-btn hy-btn--primary" :disabled="!result.text" @click="download">
          {{ t("tools.shortcut.download", { name: filename }) }}
        </button>
      </div>
    </section>
  </div>
</template>

<style scoped>
.sc-actions {
  margin-top: 10px;
}
</style>
