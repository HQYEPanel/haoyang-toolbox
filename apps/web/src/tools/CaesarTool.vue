<script setup lang="ts">
import { computed, ref } from "vue";
import { useI18n } from "vue-i18n";
import { CopyButton } from "@haoyang/ui";
import { caesarShift } from "@haoyang/text-tools";

const { t } = useI18n();

const input = ref("Hello HAOYANG 2026");
const shift = ref<string | number>(13);
const output = computed(() => caesarShift(input.value, Number(shift.value)));
</script>

<template>
  <div class="tool-grid">
    <section class="hy-panel">
      <div class="hy-panel__head">
        <h2>{{ t("common.tool.input") }}</h2>
      </div>
      <p class="hy-note">{{ t("tools.caesar.hint") }}</p>
      <div class="caesar-row">
        <label for="caesar-shift">{{ t("tools.caesar.shift") }}</label>
        <input id="caesar-shift" v-model.number="shift" class="hy-range" type="range" min="0" max="25" step="1" />
        <span class="caesar-val">{{ shift }}</span>
        <button type="button" class="hy-btn hy-btn--ghost" @click="shift = 13">ROT13</button>
      </div>
      <textarea
        v-model="input"
        class="hy-textarea"
        rows="6"
        spellcheck="false"
        :aria-label="t('common.tool.input')"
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
        class="hy-textarea hy-result--mono"
        :value="output"
        readonly
        rows="6"
        spellcheck="false"
        :aria-label="t('common.tool.output')"
      />
    </section>
  </div>
</template>

<style scoped>
.caesar-row {
  display: flex;
  align-items: center;
  gap: 10px;
}
.caesar-row label {
  font-size: 13px;
  color: var(--hy-muted);
  white-space: nowrap;
}
.caesar-val {
  min-width: 22px;
  text-align: center;
  font-family: var(--hy-mono);
  font-weight: 700;
  color: var(--hy-accent-strong);
}
</style>
