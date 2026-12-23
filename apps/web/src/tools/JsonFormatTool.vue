<script setup lang="ts">
import { computed, ref } from "vue";
import { useI18n } from "vue-i18n";
import { CopyButton } from "@haoyang/ui";
import { transformJson, type JsonMode } from "@haoyang/file-tools";

const { t } = useI18n();

const SAMPLE =
  '{"name":"昊炀开源工具箱","free":true,"tools":["text-dedupe","json-format"],"meta":{"version":"0.1.0"}}';

const input = ref("");
const mode = ref<JsonMode>("pretty");
const result = computed(() => transformJson(input.value, mode.value));
const output = computed(() => (result.value.ok ? result.value.text : ""));

function fillSample(): void {
  input.value = SAMPLE;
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
        :placeholder="t('tools.json-format.placeholder')"
        :aria-label="t('common.tool.input')"
        spellcheck="false"
      />
      <div class="hy-seg" role="group">
        <button
          type="button"
          class="hy-btn"
          :class="{ 'hy-btn--active': mode === 'pretty' }"
          :aria-pressed="mode === 'pretty'"
          @click="mode = 'pretty'"
        >
          {{ t("tools.json-format.pretty") }}
        </button>
        <button
          type="button"
          class="hy-btn"
          :class="{ 'hy-btn--active': mode === 'minify' }"
          :aria-pressed="mode === 'minify'"
          @click="mode = 'minify'"
        >
          {{ t("tools.json-format.minify") }}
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
      <p v-if="!result.ok" class="hy-error" role="alert">
        {{ t("common.tool.error", { message: result.error }) }}
      </p>
      <textarea
        class="hy-textarea"
        :value="output"
        :placeholder="t('tools.json-format.outputPlaceholder')"
        :aria-label="t('common.tool.output')"
        readonly
        spellcheck="false"
      />
    </section>
  </div>
</template>
