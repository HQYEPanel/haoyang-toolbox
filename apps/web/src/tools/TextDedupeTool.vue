<script setup lang="ts">
import { computed, ref } from "vue";
import { useI18n } from "vue-i18n";
import { CopyButton } from "@haoyang/ui";
import { dedupeLines } from "@haoyang/text-tools";

const { t } = useI18n();
const input = ref("");
const ignoreEmpty = ref(true);
const trim = ref(false);
const ignoreCase = ref(false);

const result = computed(() =>
  dedupeLines(input.value, {
    ignoreEmpty: ignoreEmpty.value,
    trim: trim.value,
    ignoreCase: ignoreCase.value,
  })
);

function fillSample(): void {
  input.value = t("tools.text-dedupe.sample");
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
      <textarea
        v-model="input"
        class="hy-textarea"
        :placeholder="t('tools.text-dedupe.placeholder')"
        :aria-label="t('common.tool.input')"
        spellcheck="false"
      />
      <div class="hy-options">
        <label class="hy-option">
          <input v-model="ignoreEmpty" type="checkbox" />
          {{ t("tools.text-dedupe.options.ignoreEmpty") }}
        </label>
        <label class="hy-option">
          <input v-model="trim" type="checkbox" />
          {{ t("tools.text-dedupe.options.trim") }}
        </label>
        <label class="hy-option">
          <input v-model="ignoreCase" type="checkbox" />
          {{ t("tools.text-dedupe.options.ignoreCase") }}
        </label>
      </div>
    </section>

    <section class="hy-panel">
      <div class="hy-panel__head">
        <h2>{{ t("common.tool.output") }}</h2>
        <CopyButton
          :text="result.text"
          :label="t('common.tool.actions.copy')"
          :copied-label="t('common.tool.actions.copied')"
          :failed-label="t('common.tool.actions.copyFailed')"
        />
      </div>
      <textarea
        class="hy-textarea"
        :value="result.text"
        :aria-label="t('common.tool.output')"
        readonly
        spellcheck="false"
      />
      <p class="hy-note">
        {{
          t("tools.text-dedupe.stats", {
            total: result.total,
            kept: result.kept,
            removed: result.removed,
          })
        }}
      </p>
    </section>
  </div>
</template>
