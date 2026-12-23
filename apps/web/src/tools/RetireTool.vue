<script setup lang="ts">
import { computed, ref } from "vue";
import { useI18n } from "vue-i18n";
import { calcRetirement, type RetireKind, type RetireResult } from "@haoyang/life-tools";

const { t } = useI18n();

const year = ref("1970");
const month = ref("1");
const kind = ref<RetireKind>("male60");
const MONTHS = Array.from({ length: 12 }, (_, i) => String(i + 1));

const parsed = computed<{ result: RetireResult | null; error: string }>(() => {
  try {
    const rawYear = String(year.value ?? "").trim();
    const rawMonth = String(month.value ?? "").trim();
    return {
      result: calcRetirement(rawYear === "" ? Number.NaN : Number(rawYear), rawMonth === "" ? Number.NaN : Number(rawMonth), kind.value),
      error: "",
    };
  } catch {
    return { result: null, error: t("tools.retire.invalid") };
  }
});

function ym(y: number, m: number): string {
  return t("tools.retire.yearMonth", { year: y, month: m });
}

function span(oneKey: string, twoKey: string, years: number, months: number): string {
  return months > 0 ? t(twoKey, { years, months }) : t(oneKey, { years });
}
</script>

<template>
  <div class="tool-grid">
    <section class="hy-panel">
      <div class="hy-panel__head">
        <h2>{{ t("common.tool.input") }}</h2>
      </div>
      <p class="hy-note">{{ t("tools.retire.hint") }}</p>
      <ul class="hy-note" style="margin: 0 0 12px; padding-left: 18px; list-style: disc">
        <li>{{ t("tools.retire.rulePace") }}</li>
        <li>{{ t("tools.retire.ruleFemale") }}</li>
        <li>{{ t("tools.retire.ruleMin") }}</li>
        <li>{{ t("tools.retire.note") }}</li>
      </ul>
      <div class="hy-form-row">
        <div class="hy-field hy-field--plain">
          <label for="retire-year">{{ t("tools.retire.birthYear") }}</label>
          <input id="retire-year" v-model="year" class="hy-input" type="number" min="1940" max="2015" step="1" />
        </div>
        <div class="hy-field hy-field--plain">
          <label for="retire-month">{{ t("tools.retire.birthMonth") }}</label>
          <select id="retire-month" v-model="month" class="hy-select">
            <option v-for="m in MONTHS" :key="m" :value="m">{{ m }}</option>
          </select>
        </div>
        <div class="hy-field hy-field--plain">
          <label for="retire-kind">{{ t("tools.retire.kind") }}</label>
          <select id="retire-kind" v-model="kind" class="hy-select">
            <option value="male60">{{ t("tools.retire.male60") }}</option>
            <option value="female55">{{ t("tools.retire.female55") }}</option>
            <option value="female50">{{ t("tools.retire.female50") }}</option>
          </select>
        </div>
      </div>
    </section>

    <section class="hy-panel">
      <div class="hy-panel__head">
        <h2>{{ t("common.tool.output") }}</h2>
      </div>
      <p v-if="parsed.error" class="hy-error" role="alert">{{ parsed.error }}</p>
      <dl v-else-if="parsed.result" class="hy-kv">
        <dt>{{ t("tools.retire.when") }}</dt>
        <dd class="hy-code">{{ ym(parsed.result.retireYear, parsed.result.retireMonth) }}</dd>
        <dt>{{ t("tools.retire.age") }}</dt>
        <dd class="hy-code">{{ span("tools.retire.ageYears", "tools.retire.ageYearsMonths", parsed.result.ageYears, parsed.result.ageMonths) }}</dd>
        <dt>{{ t("tools.retire.delay") }}</dt>
        <dd class="hy-code">{{ t("tools.retire.months", { months: parsed.result.delayMonths }) }}</dd>
        <dt>{{ t("tools.retire.original") }}</dt>
        <dd class="hy-code">{{ ym(parsed.result.originalYear, parsed.result.originalMonth) }}</dd>
        <dt>{{ t("tools.retire.minYears") }}</dt>
        <dd class="hy-code">{{ span("tools.retire.yearsOnly", "tools.retire.yearsMonths", parsed.result.minYears, parsed.result.minMonths) }}</dd>
        <dt>{{ t("tools.retire.early") }}</dt>
        <dd class="hy-code">{{ ym(parsed.result.earlyYear, parsed.result.earlyMonth) }}</dd>
        <dt>{{ t("tools.retire.late") }}</dt>
        <dd class="hy-code">{{ ym(parsed.result.lateYear, parsed.result.lateMonth) }}</dd>
      </dl>
      <p v-else class="hy-note">—</p>
    </section>
  </div>
</template>
