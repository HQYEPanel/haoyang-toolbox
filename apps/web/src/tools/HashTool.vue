<script setup lang="ts">
import { ref, watch } from "vue";
import { useI18n } from "vue-i18n";
import { CopyButton } from "@haoyang/ui";
import { hashText } from "@haoyang/file-tools";

const { t } = useI18n();
const input = ref("");
const output = ref("");
let requestSeq = 0;

watch(
  input,
  async (value) => {
    const current = ++requestSeq;
    if (value === "") {
      output.value = "";
      return;
    }
    try {
      const result = await hashText(value);
      if (current !== requestSeq) return;
      output.value = [
        `MD5     ${result.md5}`,
        `SHA-1   ${result.sha1}`,
        `SHA-256 ${result.sha256}`,
        `SHA-512 ${result.sha512}`,
      ].join("\n");
    } catch {
      if (current === requestSeq) output.value = "";
    }
  },
  { immediate: true }
);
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
            :disabled="input === ''"
            @click="input = ''"
          >
            {{ t("common.tool.actions.clear") }}
          </button>
        </div>
      </div>
      <textarea
        v-model="input"
        class="hy-textarea"
        :placeholder="t('tools.hash.placeholder')"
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
      <textarea
        class="hy-textarea"
        :value="output"
        :aria-label="t('common.tool.output')"
        readonly
        spellcheck="false"
      />
    </section>
  </div>
</template>
