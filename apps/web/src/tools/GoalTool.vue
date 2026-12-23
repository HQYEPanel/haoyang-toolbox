<script setup lang="ts">
import { computed, ref } from "vue";
import { useI18n } from "vue-i18n";
import { monthlyGoal, type MonthlyGoalResult } from "@haoyang/life-tools";

const { t } = useI18n();

const goal = ref("50000");
const months = ref("12");
const rate = ref("1.5");

function num(value: string | number): number {
  const raw = String(value ?? "").trim();
  return raw === "" ? Number.NaN : Number(raw);
}

const parsed = computed<{ result: MonthlyGoalResult | null; error: string }>(() => {
  try {
    return { result: monthlyGoal({ goal: num(goal.value), months: num(months.value), rate: num(rate.value) }), error: "" };
  } catch {
    return { result: null, error: t("tools.goal.invalid") };
  }
});

const rows = computed(() => {
  const r = parsed.value.result;
  if (!r) return [];
  return [
  { label: t("tools.goal.payment"), value: money(r.payment) },
  { label: t("tools.goal.total"), value: money(r.total) },
  ];
});

const money = (n: number) => n.toFixed(2);
</script>

<template>
  <div class="tool-grid">
    <section class="hy-panel">
      <div class="hy-panel__head">
        <h2>{{ t("common.tool.input") }}</h2>
      </div>
      <p class="hy-note">{{ t("tools.goal.hint") }}</p>
      <div class="hy-form-row">
        <div class="hy-field hy-field--plain">
          <label for="goal-goal">{{ t("tools.goal.goal") }}</label>
          <input id="goal-goal" v-model="goal" class="hy-input" type="number" step="1000" inputmode="decimal" />
        </div>
        <div class="hy-field hy-field--plain">
          <label for="goal-months">{{ t("tools.goal.months") }}</label>
          <input id="goal-months" v-model="months" class="hy-input" type="number" step="1" inputmode="decimal" />
        </div>
        <div class="hy-field hy-field--plain">
          <label for="goal-rate">{{ t("tools.goal.rate") }}</label>
          <input id="goal-rate" v-model="rate" class="hy-input" type="number" step="0.1" inputmode="decimal" />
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
