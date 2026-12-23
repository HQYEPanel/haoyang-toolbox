<script setup lang="ts">
import { computed, ref } from "vue";
import { useI18n } from "vue-i18n";
import { formatIsoDate, ovulationPlan, parseIsoDate, type OvulationPlan } from "@haoyang/life-tools";

const { t } = useI18n();

const lmp = ref("2026-09-01");
const cycle = ref("28");

const parsed = computed<{ result: OvulationPlan | null; error: string }>(() => {
  try {
    const start = parseIsoDate(lmp.value);
    if (!start) throw new Error("invalid");
    const raw = String(cycle.value ?? "").trim();
    return { result: ovulationPlan(start, raw === "" ? Number.NaN : Number(raw)), error: "" };
  } catch {
    return { result: null, error: t("tools.ovul.invalid") };
  }
});

const rows = computed(() => {
  const r = parsed.value.result;
  if (!r) return [];
  return [
    { label: t("tools.ovul.day"), value: formatIsoDate(r.ovulation) },
    { label: t("tools.ovul.fertile"), value: `${formatIsoDate(r.fertileFrom)} – ${formatIsoDate(r.fertileTo)}` },
    { label: t("tools.ovul.period"), value: `${lmp.value} – ${formatIsoDate(r.periodEnd)}` },
    { label: t("tools.ovul.next"), value: formatIsoDate(r.next) },
  ];
});
</script>

<template>
  <div class="tool-grid">
    <section class="hy-panel">
      <div class="hy-panel__head">
        <h2>{{ t("common.tool.input") }}</h2>
      </div>
      <p class="hy-note">{{ t("tools.ovul.hint") }}</p>
      <div class="hy-form-row">
        <div class="hy-field hy-field--plain">
          <label for="ovul-lmp">{{ t("tools.ovul.lmp") }}</label>
          <input id="ovul-lmp" v-model="lmp" class="hy-input" type="date" />
        </div>
        <div class="hy-field hy-field--plain">
          <label for="ovul-cycle">{{ t("tools.ovul.cycle") }}</label>
          <input id="ovul-cycle" v-model="cycle" class="hy-input" type="number" min="21" max="45" step="1" inputmode="numeric" />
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
