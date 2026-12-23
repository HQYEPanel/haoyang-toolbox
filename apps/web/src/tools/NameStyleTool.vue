<script setup lang="ts">
import { computed, ref } from "vue";
import { useI18n } from "vue-i18n";
import { CopyButton } from "@haoyang/ui";
import { convertCase, type CaseStyle } from "@haoyang/text-tools";

const { t } = useI18n();

const STYLES: { value: CaseStyle; labelKey: string }[] = [
  { value: "camel", labelKey: "tools.name-style.camel" },
  { value: "pascal", labelKey: "tools.name-style.pascal" },
  { value: "snake", labelKey: "tools.name-style.snake" },
  { value: "kebab", labelKey: "tools.name-style.kebab" },
  { value: "constant", labelKey: "tools.name-style.constant" },
  { value: "title", labelKey: "tools.name-style.titleCase" },
  { value: "lower", labelKey: "tools.name-style.lower" },
  { value: "upper", labelKey: "tools.name-style.upper" },
];

const input = ref("");
const style = ref<CaseStyle>("camel");
const output = computed(() => convertCase(input.value, style.value));

function fillSample(): void {
  input.value = t("tools.name-style.sample");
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
        <label for="name-style-mode">{{ t("tools.name-style.name") }}</label>
        <select id="name-style-mode" v-model="style" class="hy-select">
          <option v-for="item in STYLES" :key="item.value" :value="item.value">
            {{ t(item.labelKey) }}
          </option>
        </select>
      </div>
      <textarea
        v-model="input"
        class="hy-textarea hy-textarea--short"
        :placeholder="t('tools.name-style.placeholder')"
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
