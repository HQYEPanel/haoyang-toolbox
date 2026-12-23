<script setup lang="ts">
import { computed, ref } from "vue";
import { useI18n } from "vue-i18n";
import { CopyButton } from "@haoyang/ui";
import { randomColors } from "@haoyang/file-tools";

const { t } = useI18n();

const count = ref("8");
const colors = ref<string[]>([]);
const text = computed(() => colors.value.join("\n"));

function generate(): void {
  const n = Number(String(count.value ?? "").trim());
  colors.value = randomColors(Number.isFinite(n) && n > 0 ? n : 8);
}
</script>

<template>
  <div class="tool-grid">
    <section class="hy-panel">
      <div class="hy-panel__head">
        <h2>{{ t("common.tool.input") }}</h2>
      </div>
      <div class="hy-form-row">
        <div class="hy-field hy-field--plain">
          <label for="randcolor-count">{{ t("tools.randcolor.count") }}</label>
          <input id="randcolor-count" v-model="count" class="hy-input" type="number" min="1" max="24" step="1" inputmode="numeric" />
        </div>
        <button type="button" class="hy-btn hy-btn--primary" @click="generate">{{ t("common.tool.actions.generate") }}</button>
        <CopyButton
          :text="text"
          :label="t('common.tool.actions.copy')"
          :copied-label="t('common.tool.actions.copied')"
          :failed-label="t('common.tool.actions.copyFailed')"
          :disabled="colors.length === 0"
        />
      </div>
      <ul v-if="colors.length" class="rand-colors" style="display: grid; grid-template-columns: repeat(auto-fill, minmax(120px, 1fr)); gap: 10px; padding: 0; margin: 12px 0 0; list-style: none">
        <li v-for="(hex, i) in colors" :key="`${hex}-${i}`" style="border: 1px solid var(--hy-border); border-radius: 8px; overflow: hidden">
          <div :style="{ background: hex }" style="height: 56px" />
          <div class="hy-code" style="padding: 6px 8px">{{ hex }}</div>
        </li>
      </ul>
      <p v-else class="hy-note">{{ t("tools.randcolor.summary") }}</p>
    </section>
  </div>
</template>
