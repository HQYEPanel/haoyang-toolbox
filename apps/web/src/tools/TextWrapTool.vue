<script setup lang="ts">
import { computed, ref } from "vue";
import { useI18n } from "vue-i18n";
import { CopyButton } from "@haoyang/ui";
import { wrapText } from "@haoyang/text-tools";

const { t } = useI18n();

const input = ref("");
const width = ref(20);
const output = computed(() => wrapText(input.value, width.value));

function fillSample(): void {
  input.value = t("tools.text-wrap.sample");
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
        <label for="text-wrap-width">
          {{ t("tools.text-wrap.width") }} · <span class="hy-code">{{ width }}</span>
        </label>
        <input
          id="text-wrap-width"
          v-model.number="width"
          class="hy-range"
          type="range"
          min="8"
          max="80"
          step="1"
        />
      </div>
      <textarea
        v-model="input"
        class="hy-textarea"
        :placeholder="t('tools.text-wrap.placeholder')"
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
        class="hy-textarea"
        :value="output"
        :aria-label="t('common.tool.output')"
        readonly
        spellcheck="false"
      />
    </section>
  </div>
</template>
