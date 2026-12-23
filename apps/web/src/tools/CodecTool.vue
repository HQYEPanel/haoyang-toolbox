<script setup lang="ts">
import { computed, ref } from "vue";
import { useI18n } from "vue-i18n";
import { CopyButton } from "@haoyang/ui";
import { encodeBase64, runCodec, type CodecMode } from "@haoyang/file-tools";

const { t } = useI18n();

const MODES: { value: CodecMode; labelKey: string }[] = [
  { value: "base64-encode", labelKey: "tools.codec.modes.b64Encode" },
  { value: "base64-decode", labelKey: "tools.codec.modes.b64Decode" },
  { value: "url-encode", labelKey: "tools.codec.modes.urlEncode" },
  { value: "url-decode", labelKey: "tools.codec.modes.urlDecode" },
];

const input = ref("");
const mode = ref<CodecMode>("base64-encode");
const result = computed(() => runCodec(input.value, mode.value));
const output = computed(() => (result.value.ok ? result.value.text : ""));

function fillSample(): void {
  const plain = t("tools.codec.sample");
  switch (mode.value) {
    case "base64-encode":
    case "url-encode":
      input.value = plain;
      break;
    case "base64-decode":
      input.value = encodeBase64(plain);
      break;
    case "url-decode":
      input.value = encodeURIComponent(plain);
      break;
  }
}
</script>

<template>
  <div class="tool-grid">
    <section class="hy-panel">
      <div class="hy-panel__head">
        <h2>{{ t("common.tool.input") }}</h2>
        <div class="hy-panel__actions">
          <button type="button" class="hy-btn hy-btn--ghost" @click="fillSample">
            {{ t("common.tool.actions.sample") }}
          </button>
          <button
            type="button"
            class="hy-btn hy-btn--ghost"
            :disabled="input === ''"
            @click="input = ''"
          >
            {{ t("common.tool.actions.clear") }}
          </button>
        </div>
      </div>
      <div class="hy-field">
        <label for="codec-mode">{{ t("tools.codec.modeLabel") }}</label>
        <select id="codec-mode" v-model="mode" class="hy-select">
          <option v-for="item in MODES" :key="item.value" :value="item.value">
            {{ t(item.labelKey) }}
          </option>
        </select>
      </div>
      <textarea
        v-model="input"
        class="hy-textarea"
        :placeholder="t('tools.codec.placeholder')"
        :aria-label="t('common.tool.input')"
        spellcheck="false"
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
        />
      </div>
      <p v-if="!result.ok" class="hy-error" role="alert">
        {{ t("common.tool.error", { message: result.error }) }}
      </p>
      <textarea
        class="hy-textarea"
        :value="output"
        :placeholder="t('tools.codec.outputPlaceholder')"
        :aria-label="t('common.tool.output')"
        readonly
        spellcheck="false"
      />
    </section>
  </div>
</template>
