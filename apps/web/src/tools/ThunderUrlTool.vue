<script setup lang="ts">
import { computed, ref } from "vue";
import { useI18n } from "vue-i18n";
import { CopyButton } from "@haoyang/ui";
import { decodeThunder, encodeQqdl, encodeThunder } from "@haoyang/file-tools";

const { t } = useI18n();

type Mode = "encode" | "decode";
type Protocol = "thunder" | "qqdl";

const mode = ref<Mode>("encode");
const protocol = ref<Protocol>("thunder");
const input = ref("");

const result = computed<{ text: string; error: string }>(() => {
  if (!input.value.trim()) return { text: "", error: "" };
  try {
    if (mode.value === "encode") {
      const url = input.value.trim();
      return { text: protocol.value === "thunder" ? encodeThunder(url) : encodeQqdl(url), error: "" };
    }
    return { text: decodeThunder(input.value).url, error: "" };
  } catch {
    return { text: "", error: t("tools.thunder-url.invalid") };
  }
});

function fillSample(): void {
  if (mode.value === "encode") {
    input.value = "https://example.com/files/demo.zip";
  } else {
    input.value = encodeThunder("https://example.com/files/demo.zip");
  }
}

function clearAll(): void {
  input.value = "";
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
      <p class="hy-note">{{ t("tools.thunder-url.hint") }}</p>
      <div class="hy-form-row">
        <div class="hy-field hy-field--plain">
          <label for="thunder-mode">{{ t("tools.thunder-url.mode") }}</label>
          <select id="thunder-mode" v-model="mode" class="hy-select">
            <option value="encode">{{ t("tools.thunder-url.modeEncode") }}</option>
            <option value="decode">{{ t("tools.thunder-url.modeDecode") }}</option>
          </select>
        </div>
        <div v-if="mode === 'encode'" class="hy-field hy-field--plain">
          <label for="thunder-protocol">{{ t("tools.thunder-url.protocol") }}</label>
          <select id="thunder-protocol" v-model="protocol" class="hy-select">
            <option value="thunder">{{ t("tools.thunder-url.protocolThunder") }}</option>
            <option value="qqdl">{{ t("tools.thunder-url.protocolQqdl") }}</option>
          </select>
        </div>
      </div>
      <textarea
        id="thunder-input"
        v-model="input"
        class="hy-textarea hy-result--mono"
        rows="9"
        spellcheck="false"
        :placeholder="t('tools.thunder-url.placeholder')"
      />
    </section>

    <section class="hy-panel">
      <div class="hy-panel__head">
        <h2>{{ t("common.tool.output") }}</h2>
        <CopyButton
          :text="result.text"
          :label="t('common.tool.actions.copy')"
          :copied-label="t('common.tool.actions.copied')"
          :failed-label="t('common.tool.actions.copyFailed')"
          :disabled="!result.text"
        />
      </div>
      <p v-if="result.error" id="thunder-error" class="hy-error" role="alert">{{ result.error }}</p>
      <textarea
        v-else
        id="thunder-output"
        class="hy-textarea hy-result--mono"
        readonly
        rows="9"
        spellcheck="false"
        :value="result.text"
        :aria-label="t('common.tool.output')"
      />
    </section>
  </div>
</template>
