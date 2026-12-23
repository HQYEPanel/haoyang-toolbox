<script setup lang="ts">
import { computed, ref } from "vue";
import { useI18n } from "vue-i18n";
import { calcWage, type WageFrom, type WageResult } from "@haoyang/life-tools";

const { t } = useI18n();

const from = ref<WageFrom>("monthly");
const value = ref("8000");
const days = ref("21.75");
const hours = ref("8");

function num(input: string | number): number {
  const raw = String(input ?? "").trim();
  return raw === "" ? Number.NaN : Number(raw);
}

const parsed = computed<{ result: WageResult | null; error: string }>(() => {
  try {
    return {
      result: calcWage({ value: num(value.value), from: from.value, days: num(days.value), hours: num(hours.value) }),
      error: "",
    };
  } catch {
    return { result: null, error: t("tools.wage.invalid") };
  }
});

const money = (n: number) => n.toFixed(2);
</script>

<template>
  <div class="tool-grid">
    <section class="hy-panel">
      <div class="hy-panel__head">
        <h2>{{ t("common.tool.input") }}</h2>
      </div>
      <p class="hy-note">{{ t("tools.wage.hint") }}</p>
      <div class="hy-form-row">
        <div class="hy-field hy-field--plain">
          <label for="wage-from">{{ t("tools.wage.from") }}</label>
          <select id="wage-from" v-model="from" class="hy-select">
            <option value="monthly">{{ t("tools.wage.monthly") }}</option>
            <option value="daily">{{ t("tools.wage.daily") }}</option>
            <option value="hourly">{{ t("tools.wage.hourly") }}</option>
            <option value="yearly">{{ t("tools.wage.yearly") }}</option>
          </select>
        </div>
        <div class="hy-field hy-field--plain">
          <label for="wage-value">{{ t("tools.wage.value") }}</label>
          <input id="wage-value" v-model="value" class="hy-input" type="number" min="0" step="100" inputmode="decimal" />
        </div>
        <div class="hy-field hy-field--plain">
          <label for="wage-days">{{ t("tools.wage.days") }}</label>
          <input id="wage-days" v-model="days" class="hy-input" type="number" min="1" max="31" step="0.25" inputmode="decimal" />
        </div>
        <div class="hy-field hy-field--plain">
          <label for="wage-hours">{{ t("tools.wage.hours") }}</label>
          <input id="wage-hours" v-model="hours" class="hy-input" type="number" min="1" max="24" step="1" inputmode="decimal" />
        </div>
      </div>
    </section>

    <section class="hy-panel">
      <div class="hy-panel__head">
        <h2>{{ t("common.tool.output") }}</h2>
      </div>
      <p v-if="parsed.error" class="hy-error" role="alert">{{ parsed.error }}</p>
      <dl v-else-if="parsed.result" class="hy-kv">
        <dt>{{ t("tools.wage.monthly") }}</dt>
        <dd class="hy-code">{{ money(parsed.result.monthly) }}</dd>
        <dt>{{ t("tools.wage.daily") }}</dt>
        <dd class="hy-code">{{ money(parsed.result.daily) }}</dd>
        <dt>{{ t("tools.wage.hourly") }}</dt>
        <dd class="hy-code">{{ money(parsed.result.hourly) }}</dd>
        <dt>{{ t("tools.wage.yearly") }}</dt>
        <dd class="hy-code">{{ money(parsed.result.yearly) }}</dd>
      </dl>
      <p v-else class="hy-note">—</p>
    </section>
  </div>
</template>
