<script setup lang="ts">
import { computed, ref } from "vue";
import { useI18n } from "vue-i18n";
import { paintNeed } from "@haoyang/life-tools";

const { t } = useI18n();

const area = ref<string | number>("40");
const coats = ref<string | number>("2");
const coverage = ref<string | number>("10");
const waste = ref<string | number>("10");
const can = ref<string | number>("5");

function numOf(value: string | number, fallback: number): number {
  const raw = String(value ?? "").trim();
  if (raw === "") return fallback;
  const n = Number(raw);
  return Number.isFinite(n) ? n : fallback;
}

const parsed = computed<{ result: { liters: number; cans: number } | null; error: string }>(() => {
  try {
    return {
      result: paintNeed({
        area: numOf(area.value, Number.NaN),
        coats: numOf(coats.value, Number.NaN),
        coverage: numOf(coverage.value, Number.NaN),
        waste: waste.value === "" ? 0 : Number(waste.value),
        can: numOf(can.value, Number.NaN),
      }),
      error: "",
    };
  } catch {
    return { result: null, error: t("tools.paint.invalid") };
  }
});

const rows = computed(() => {
  const r = parsed.value.result;
  if (!r) return [];
  return [
    { label: t("tools.paint.liters"), value: r.liters.toFixed(2) },
    { label: t("tools.paint.cans"), value: String(r.cans) },
  ];
});
</script>

<template>
  <div class="tool-grid">
    <section class="hy-panel">
      <div class="hy-panel__head">
        <h2>{{ t("common.tool.input") }}</h2>
      </div>
      <p class="hy-note">{{ t("tools.paint.hint") }}</p>
      <div class="paint-grid">
        <div class="hy-field hy-field--plain">
          <label for="paint-area">{{ t("tools.paint.area") }}</label>
          <input id="paint-area" v-model="area" class="hy-input" type="number" step="1" min="0.5" inputmode="decimal" />
        </div>
        <div class="hy-field hy-field--plain">
          <label for="paint-coats">{{ t("tools.paint.coats") }}</label>
          <input id="paint-coats" v-model="coats" class="hy-input" type="number" step="1" min="1" max="6" inputmode="numeric" />
        </div>
        <div class="hy-field hy-field--plain">
          <label for="paint-coverage">{{ t("tools.paint.coverage") }}</label>
          <input id="paint-coverage" v-model="coverage" class="hy-input" type="number" step="1" min="1" inputmode="decimal" />
        </div>
        <div class="hy-field hy-field--plain">
          <label for="paint-waste">{{ t("tools.paint.waste") }}</label>
          <input id="paint-waste" v-model="waste" class="hy-input" type="number" step="1" min="0" max="40" inputmode="decimal" />
        </div>
        <div class="hy-field hy-field--plain">
          <label for="paint-can">{{ t("tools.paint.can") }}</label>
          <input id="paint-can" v-model="can" class="hy-input" type="number" step="0.5" min="0.5" inputmode="decimal" />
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

<style scoped>
.paint-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 10px;
}
@media (max-width: 640px) {
  .paint-grid {
    grid-template-columns: 1fr;
  }
}
</style>
