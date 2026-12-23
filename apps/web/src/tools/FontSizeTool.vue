<script setup lang="ts">
import { computed, ref } from "vue";
import { useI18n } from "vue-i18n";
import { fontUnits, type FontFrom, type FontUnitsResult } from "@haoyang/file-tools";

const { t } = useI18n();

const from = ref<FontFrom>("px");
const value = ref("16");
const base = ref("16");

function num(input: string | number): number {
  const raw = String(input ?? "").trim();
  return raw === "" ? Number.NaN : Number(raw);
}

const parsed = computed<{ result: FontUnitsResult | null; error: string }>(() => {
  try {
    return { result: fontUnits(num(value.value), from.value, num(base.value)), error: "" };
  } catch {
    return { result: null, error: t("tools.fontsize.invalid") };
  }
});
</script>

<template>
  <div class="tool-grid">
    <section class="hy-panel">
      <div class="hy-panel__head">
        <h2>{{ t("common.tool.input") }}</h2>
      </div>
      <p class="hy-note">{{ t("tools.fontsize.hint") }}</p>
      <div class="hy-form-row">
        <div class="hy-field hy-field--plain">
          <label for="fontsize-from">{{ t("tools.fontsize.from") }}</label>
          <select id="fontsize-from" v-model="from" class="hy-select">
            <option value="px">px</option>
            <option value="pt">pt</option>
            <option value="em">em</option>
          </select>
        </div>
        <div class="hy-field hy-field--plain">
          <label for="fontsize-value">{{ t("tools.fontsize.value") }}</label>
          <input id="fontsize-value" v-model="value" class="hy-input" type="number" min="1" max="400" step="1" inputmode="decimal" />
        </div>
        <div class="hy-field hy-field--plain">
          <label for="fontsize-base">{{ t("tools.fontsize.base") }}</label>
          <input id="fontsize-base" v-model="base" class="hy-input" type="number" min="8" max="64" step="1" inputmode="numeric" />
        </div>
      </div>
    </section>

    <section class="hy-panel">
      <div class="hy-panel__head">
        <h2>{{ t("common.tool.output") }}</h2>
      </div>
      <p v-if="parsed.error" class="hy-error" role="alert">{{ parsed.error }}</p>
      <template v-else-if="parsed.result">
        <dl class="hy-kv">
          <dt>px</dt>
          <dd class="hy-code">{{ parsed.result.px.toFixed(2) }}</dd>
          <dt>pt</dt>
          <dd class="hy-code">{{ parsed.result.pt.toFixed(2) }}</dd>
          <dt>em / rem</dt>
          <dd class="hy-code">{{ parsed.result.em.toFixed(4) }}</dd>
        </dl>
        <p :style="{ fontSize: `${parsed.result.px}px` }">{{ t("tools.fontsize.preview") }}</p>
      </template>
      <p v-else class="hy-note">—</p>
    </section>
  </div>
</template>
