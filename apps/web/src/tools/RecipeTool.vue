<script setup lang="ts">
import { computed, ref } from "vue";
import { useI18n } from "vue-i18n";
import { CopyButton } from "@haoyang/ui";
import { scaleRecipe } from "@haoyang/life-tools";

const { t } = useI18n();

const from = ref("2");
const to = ref("4");
const input = ref("面粉 200 克\n牛奶 250 毫升\n鸡蛋 2 个");

function num(value: string | number): number {
  const raw = String(value ?? "").trim();
  return raw === "" ? Number.NaN : Number(raw);
}

const parsed = computed<{ output: string; error: string }>(() => {
  try {
    return { output: scaleRecipe(input.value, num(from.value), num(to.value)), error: "" };
  } catch {
    return { output: "", error: t("tools.recipe.invalid") };
  }
});
</script>

<template>
  <div class="tool-grid">
    <section class="hy-panel">
      <div class="hy-panel__head">
        <h2>{{ t("common.tool.input") }}</h2>
      </div>
      <p class="hy-note">{{ t("tools.recipe.hint") }}</p>
      <div class="hy-form-row">
        <div class="hy-field hy-field--plain">
          <label for="recipe-from">{{ t("tools.recipe.from") }}</label>
          <input id="recipe-from" v-model="from" class="hy-input" type="number" min="0.25" max="100" step="0.5" inputmode="decimal" />
        </div>
        <div class="hy-field hy-field--plain">
          <label for="recipe-to">{{ t("tools.recipe.to") }}</label>
          <input id="recipe-to" v-model="to" class="hy-input" type="number" min="0.25" max="100" step="0.5" inputmode="decimal" />
        </div>
      </div>
      <p v-if="parsed.error" class="hy-error" role="alert">{{ parsed.error }}</p>
      <textarea
        v-model="input"
        class="hy-textarea hy-result--mono"
        rows="8"
        spellcheck="false"
        :aria-label="t('common.tool.input')"
      />
    </section>

    <section class="hy-panel">
      <div class="hy-panel__head">
        <h2>{{ t("common.tool.output") }}</h2>
        <CopyButton
          :text="parsed.output"
          :label="t('common.tool.actions.copy')"
          :copied-label="t('common.tool.actions.copied')"
          :failed-label="t('common.tool.actions.copyFailed')"
          :disabled="parsed.output === ''"
        />
      </div>
      <textarea
        class="hy-textarea hy-result--mono"
        :value="parsed.output"
        readonly
        rows="8"
        spellcheck="false"
        :aria-label="t('common.tool.output')"
      />
    </section>
  </div>
</template>
