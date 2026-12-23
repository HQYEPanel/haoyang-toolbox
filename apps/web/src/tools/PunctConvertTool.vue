<script setup lang="ts">
import { ref } from "vue";
import { useI18n } from "vue-i18n";
import { CopyButton } from "@haoyang/ui";
import { punctToChinese, punctToEnglish } from "@haoyang/text-tools";

const { t } = useI18n();

const input = ref("");
const output = ref("");

function convert(direction: "en" | "cn"): void {
  output.value = direction === "en" ? punctToEnglish(input.value) : punctToChinese(input.value);
}

function fillSample(): void {
  input.value = t("tools.punct-convert.sample");
  output.value = "";
}

function clearAll(): void {
  input.value = "";
  output.value = "";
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
            :disabled="input === '' && output === ''"
            @click="clearAll"
          >
            {{ t("common.tool.actions.clear") }}
          </button>
        </div>
      </div>
      <p class="hy-note">{{ t("tools.punct-convert.hint") }}</p>
      <textarea
        v-model="input"
        class="hy-textarea"
        :placeholder="t('tools.punct-convert.placeholder')"
        :aria-label="t('common.tool.input')"
        spellcheck="false"
      />
      <div class="hy-seg">
        <button type="button" class="hy-btn hy-btn--primary" :disabled="input === ''" @click="convert('en')">
          {{ t("tools.punct-convert.toEn") }}
        </button>
        <button type="button" class="hy-btn hy-btn--primary" :disabled="input === ''" @click="convert('cn')">
          {{ t("tools.punct-convert.toCn") }}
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
