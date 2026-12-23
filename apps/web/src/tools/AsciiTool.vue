<script setup lang="ts">
import { computed, ref } from "vue";
import { useI18n } from "vue-i18n";
import { CopyButton } from "@haoyang/ui";
import { renderBanner, toFullWidth } from "@haoyang/text-tools";

const { t } = useI18n();

const input = ref("HELLO");
const fill = ref<"#" | "█">("#");
const output = computed(() => renderBanner(input.value, fill.value));
const fullwidth = computed(() => toFullWidth(input.value));
</script>

<template>
  <div class="tool-grid">
    <section class="hy-panel">
      <div class="hy-panel__head">
        <h2>{{ t("common.tool.input") }}</h2>
      </div>
      <div class="hy-field hy-field--plain">
        <label for="ascii-input">{{ t("common.tool.input") }}</label>
        <input
          id="ascii-input"
          v-model="input"
          class="hy-input hy-code"
          type="text"
          :placeholder="t('tools.ascii.placeholder')"
          autocomplete="off"
          spellcheck="false"
        />
      </div>
      <div class="hy-seg ascii-fill">
        <button type="button" class="hy-btn" :class="{ 'hy-btn--active': fill === '#' }" @click="fill = '#'">
          {{ t("tools.ascii.hash") }}
        </button>
        <button type="button" class="hy-btn" :class="{ 'hy-btn--active': fill === '█' }" @click="fill = '█'">
          {{ t("tools.ascii.block") }}
        </button>
        <button type="button" class="hy-btn hy-btn--ghost" @click="input = ''">{{ t("common.tool.actions.clear") }}</button>
      </div>
      <p class="hy-note">{{ t("tools.ascii.hint") }}</p>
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
      <pre class="ascii-out hy-code">{{ output || "—" }}</pre>
      <p class="ascii-label">{{ t("tools.ascii.fullwidth") }}</p>
      <pre class="ascii-full">{{ fullwidth || "—" }}</pre>
    </section>
  </div>
</template>

<style scoped>
.ascii-fill {
  margin-top: 10px;
}
.ascii-out {
  overflow-x: auto;
  padding: 12px;
  border: 1px solid var(--hy-border);
  border-radius: 10px;
  background: var(--hy-surface-2);
  font-size: 12px;
  line-height: 1.25;
  white-space: pre;
}
.ascii-label {
  margin: 12px 0 4px;
  font-size: 13px;
  color: var(--hy-muted);
}
.ascii-full {
  overflow-x: auto;
  padding: 10px 12px;
  border: 1px solid var(--hy-border);
  border-radius: 10px;
  background: var(--hy-surface);
  font-size: 20px;
  line-height: 1.6;
  white-space: pre-wrap;
  word-break: break-all;
}
</style>
