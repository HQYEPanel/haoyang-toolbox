<script setup lang="ts">
import { computed, ref } from "vue";
import { useI18n } from "vue-i18n";
import { CopyButton } from "@haoyang/ui";
import { toFullWidth, toHalfWidth } from "@haoyang/text-tools";

const { t } = useI18n();
const input = ref("");
const mode = ref<"full" | "half">("full");
const output = computed(() =>
  mode.value === "full" ? toFullWidth(input.value) : toHalfWidth(input.value)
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
            class="hy-btn"
            :class="{ 'hy-btn--active': mode === 'full' }"
            :aria-pressed="mode === 'full'"
            @click="mode = 'full'"
          >
            {{ t("tools.width.toFull") }}
          </button>
          <button
            type="button"
            class="hy-btn"
            :class="{ 'hy-btn--active': mode === 'half' }"
            :aria-pressed="mode === 'half'"
            @click="mode = 'half'"
          >
            {{ t("tools.width.toHalf") }}
          </button>
        </div>
      </div>
      <textarea
        v-model="input"
        class="hy-textarea"
        :placeholder="t('tools.width.placeholder')"
        :aria-label="t('common.tool.input')"
        spellcheck="false"
      />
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
