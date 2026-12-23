<script setup lang="ts">
import { computed, ref } from "vue";
import { useI18n } from "vue-i18n";
import { curtainNeed, type CurtainResult } from "@haoyang/life-tools";

const { t } = useI18n();

const windowW = ref("2.4");
const drop = ref("2.6");
const fullness = ref("2");
const fabricW = ref("2.8");

function num(value: string | number): number {
  const raw = String(value ?? "").trim();
  return raw === "" ? Number.NaN : Number(raw);
}

const parsed = computed<{ result: CurtainResult | null; error: string }>(() => {
  try {
    return { result: curtainNeed({ windowW: num(windowW.value), drop: num(drop.value), fullness: num(fullness.value), fabricW: num(fabricW.value) }), error: "" };
  } catch {
    return { result: null, error: t("tools.curtain.invalid") };
  }
});

const rows = computed(() => {
  const r = parsed.value.result;
  if (!r) return [];
  return [
  { label: t("tools.curtain.widths"), value: String(r.widths) },
  { label: t("tools.curtain.metres"), value: r.metres.toFixed(2) },
  ];
});
</script>

<template>
  <div class="tool-grid">
    <section class="hy-panel">
      <div class="hy-panel__head">
        <h2>{{ t("common.tool.input") }}</h2>
      </div>
      <p class="hy-note">{{ t("tools.curtain.hint") }}</p>
      <div class="hy-form-row">
        <div class="hy-field hy-field--plain">
          <label for="curtain-windowW">{{ t("tools.curtain.windowW") }}</label>
          <input id="curtain-windowW" v-model="windowW" class="hy-input" type="number" step="0.1" inputmode="decimal" />
        </div>
        <div class="hy-field hy-field--plain">
          <label for="curtain-drop">{{ t("tools.curtain.drop") }}</label>
          <input id="curtain-drop" v-model="drop" class="hy-input" type="number" step="0.1" inputmode="decimal" />
        </div>
        <div class="hy-field hy-field--plain">
          <label for="curtain-fullness">{{ t("tools.curtain.fullness") }}</label>
          <input id="curtain-fullness" v-model="fullness" class="hy-input" type="number" step="0.1" inputmode="decimal" />
        </div>
        <div class="hy-field hy-field--plain">
          <label for="curtain-fabricW">{{ t("tools.curtain.fabricW") }}</label>
          <input id="curtain-fabricW" v-model="fabricW" class="hy-input" type="number" step="0.1" inputmode="decimal" />
        </div>
      </div>
    </section>

    <section class="hy-panel">
      <div class="hy-panel__head">
        <h2>{{ t("common.tool.output") }}</h2>
      </div>
      <p v-if="parsed.error" class="hy-error" role="alert">{{ parsed.error }}</p>
      <dl v-else-if="parsed.result" class="hy-kv">
        <template v-for="row in rows" :key="row.label">
          <dt>{{ row.label }}</dt>
          <dd class="hy-code">{{ row.value }}</dd>
        </template>
      </dl>
      <p v-else class="hy-note">—</p>
    </section>
  </div>
</template>
