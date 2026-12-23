<script setup lang="ts">
import { computed, ref } from "vue";
import { useI18n } from "vue-i18n";
import { oneRepMax, type OneRmResult } from "@haoyang/life-tools";

const { t } = useI18n();

const weight = ref("60");
const reps = ref("8");

function num(value: string | number): number {
  const raw = String(value ?? "").trim();
  return raw === "" ? Number.NaN : Number(raw);
}

const parsed = computed<{ result: OneRmResult | null; error: string }>(() => {
  try {
    return { result: oneRepMax(num(weight.value), num(reps.value)), error: "" };
  } catch {
    return { result: null, error: t("tools.onerm.invalid") };
  }
});

const rows = computed(() => {
  const r = parsed.value.result;
  if (!r) return [];
  return [
  { label: t("tools.onerm.epley"), value: r.epley.toFixed(1) },
  { label: t("tools.onerm.brzycki"), value: r.brzycki.toFixed(1) },
  ];
});
</script>

<template>
  <div class="tool-grid">
    <section class="hy-panel">
      <div class="hy-panel__head">
        <h2>{{ t("common.tool.input") }}</h2>
      </div>
      <p class="hy-note">{{ t("tools.onerm.hint") }}</p>
      <div class="hy-form-row">
        <div class="hy-field hy-field--plain">
          <label for="onerm-weight">{{ t("tools.onerm.weight") }}</label>
          <input id="onerm-weight" v-model="weight" class="hy-input" type="number" step="0.5" inputmode="decimal" />
        </div>
        <div class="hy-field hy-field--plain">
          <label for="onerm-reps">{{ t("tools.onerm.reps") }}</label>
          <input id="onerm-reps" v-model="reps" class="hy-input" type="number" step="1" inputmode="decimal" />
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
