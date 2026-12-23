<script setup lang="ts">
import { computed, ref } from "vue";
import { useI18n } from "vue-i18n";
import { CopyButton } from "@haoyang/ui";
import { changeTextCase, type TextCaseMode } from "@haoyang/text-tools";

const { t } = useI18n();

const MODES: { value: TextCaseMode; labelKey: string }[] = [
  { value: "upper", labelKey: "tools.text-case.upper" },
  { value: "lower", labelKey: "tools.text-case.lower" },
  { value: "title", labelKey: "tools.text-case.titleCase" },
  { value: "sentence", labelKey: "tools.text-case.sentence" },
  { value: "invert", labelKey: "tools.text-case.invert" },
];

const input = ref("");
const mode = ref<TextCaseMode>("upper");
const output = computed(() => changeTextCase(input.value, mode.value));

function fillSample(): void {
  input.value = t("tools.text-case.sample");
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
      <div class="hy-field hy-field--plain">
        <label for="text-case-mode">{{ t("tools.text-case.name") }}</label>
        <select id="text-case-mode" v-model="mode" class="hy-select">
          <option v-for="item in MODES" :key="item.value" :value="item.value">
            {{ t(item.labelKey) }}
          </option>
        </select>
      </div>
      <textarea
        v-model="input"
        class="hy-textarea hy-textarea--short"
        :placeholder="t('tools.text-case.placeholder')"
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
          :disabled="output === ''"
        />
      </div>
      <textarea
        class="hy-textarea hy-textarea--short"
        :value="output"
        :aria-label="t('common.tool.output')"
        readonly
        spellcheck="false"
      />
    </section>
  </div>
</template>
