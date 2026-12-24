<script setup lang="ts">
import { computed, ref } from "vue";
import { useI18n } from "vue-i18n";
import {
  addDays,
  addMonths,
  addWorkdays,
  addYears,
  ageParts,
  countWeekdays,
  diffDays,
  formatIsoDate,
  parseIsoDate,
} from "@haoyang/life-tools";

const { t, locale } = useI18n();

const now = new Date();
const todayIso = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;

const from = ref(todayIso);
const to = ref(todayIso);
const base = ref(todayIso);
const amount = ref("180");
const direction = ref<"forward" | "backward">("forward");
const unit = ref<"day" | "week" | "month" | "year" | "workday">("day");
const birth = ref("1990-01-01");
const shiftError = ref("");
const shiftResult = ref("");

const span = computed(() => {
  const a = parseIsoDate(from.value);
  const b = parseIsoDate(to.value);
  if (!a || !b) return null;
  const total = diffDays(a, b);
  const ordered = total >= 0 ? { start: a, end: b } : { start: b, end: a };
  const parts = ageParts(ordered.start, ordered.end);
  return { total, absTotal: Math.abs(total), parts, weekdays: countWeekdays(a, b) };
});

function weekdayLabel(date: Date): string {
  try {
    return new Intl.DateTimeFormat(locale.value, { weekday: "long" }).format(date);
  } catch {
    return "";
  }
}

function runShift(): void {
  const a = parseIsoDate(base.value);
  const raw = String(amount.value ?? "").trim();
  const n = raw === "" ? Number.NaN : Number(raw);
  if (!a || !Number.isInteger(n) || n < 0) {
    shiftResult.value = "";
    shiftError.value = t("tools.datecalc.invalid");
    return;
  }
  const signed = direction.value === "forward" ? n : -n;
  let result: Date;
  switch (unit.value) {
    case "week":
      result = addDays(a, signed * 7);
      break;
    case "month":
      result = addMonths(a, signed);
      break;
    case "year":
      result = addYears(a, signed);
      break;
    case "workday":
      result = addWorkdays(a, signed);
      break;
    default:
      result = addDays(a, signed);
      break;
  }
  shiftError.value = "";
  shiftResult.value = t("tools.datecalc.shiftResult", { date: formatIsoDate(result), weekday: weekdayLabel(result) });
}

const ageText = computed(() => {
  const a = parseIsoDate(birth.value);
  if (!a) return { ok: false as const, error: t("tools.datecalc.invalid") };
  try {
    const parts = ageParts(a, new Date());
    return {
      ok: true as const,
      text: t("tools.datecalc.ageResult", { years: parts.years, months: parts.months, days: parts.days, total: parts.totalDays }),
    };
  } catch {
    return { ok: false as const, error: t("tools.datecalc.future") };
  }
});
</script>

<template>
  <div class="tool-grid">
    <section class="hy-panel">
      <div class="hy-panel__head">
        <h2>{{ t("tools.datecalc.sectionSpan") }}</h2>
      </div>
      <div class="hy-form-row">
        <div class="hy-field hy-field--plain">
          <label for="datecalc-from">{{ t("tools.datecalc.from") }}</label>
          <input id="datecalc-from" v-model="from" class="hy-input" type="date" />
        </div>
        <div class="hy-field hy-field--plain">
          <label for="datecalc-to">{{ t("tools.datecalc.to") }}</label>
          <input id="datecalc-to" v-model="to" class="hy-input" type="date" />
        </div>
      </div>
      <template v-if="span">
        <p class="hy-result-primary">{{ t("tools.datecalc.spanResult", { days: span.total }) }}</p>
        <p class="hy-note">
          {{ t("tools.datecalc.spanDetail", { years: span.parts.years, months: span.parts.months, days: span.parts.days, abs: span.absTotal }) }}
        </p>
        <p class="hy-note">{{ t("tools.datecalc.spanWeekdays", { count: span.weekdays }) }}</p>
      </template>
      <p v-else class="hy-error" role="alert">{{ t("tools.datecalc.invalid") }}</p>
    </section>

    <section class="hy-panel">
      <div class="hy-panel__head">
        <h2>{{ t("tools.datecalc.sectionShift") }}</h2>
      </div>
      <div class="hy-form-row">
        <div class="hy-field hy-field--plain">
          <label for="datecalc-base">{{ t("tools.datecalc.base") }}</label>
          <input id="datecalc-base" v-model="base" class="hy-input" type="date" />
        </div>
        <div class="hy-field hy-field--plain">
          <label for="datecalc-direction">{{ t("tools.datecalc.direction") }}</label>
          <select id="datecalc-direction" v-model="direction" class="hy-select">
            <option value="forward">{{ t("tools.datecalc.forward") }}</option>
            <option value="backward">{{ t("tools.datecalc.backward") }}</option>
          </select>
        </div>
        <div class="hy-field hy-field--plain">
          <label for="datecalc-amount">{{ t("tools.datecalc.amount") }}</label>
          <input id="datecalc-amount" v-model="amount" class="hy-input" type="number" min="0" step="1" />
        </div>
        <div class="hy-field hy-field--plain">
          <label for="datecalc-unit">{{ t("tools.datecalc.unit") }}</label>
          <select id="datecalc-unit" v-model="unit" class="hy-select">
            <option value="day">{{ t("tools.datecalc.unitDay") }}</option>
            <option value="week">{{ t("tools.datecalc.unitWeek") }}</option>
            <option value="month">{{ t("tools.datecalc.unitMonth") }}</option>
            <option value="year">{{ t("tools.datecalc.unitYear") }}</option>
            <option value="workday">{{ t("tools.datecalc.unitWorkday") }}</option>
          </select>
        </div>
      </div>
      <p class="hy-note">{{ t("tools.datecalc.workdayHint") }}</p>
      <div class="hy-file-row">
        <button type="button" class="hy-btn hy-btn--primary" @click="runShift">{{ t("tools.datecalc.calc") }}</button>
      </div>
      <p v-if="shiftResult" class="hy-result hy-result--mono">{{ shiftResult }}</p>
      <p v-else-if="shiftError" class="hy-error" role="alert">{{ shiftError }}</p>

      <div class="hy-panel__head" style="margin-top: 18px">
        <h2>{{ t("tools.datecalc.sectionAge") }}</h2>
      </div>
      <div class="hy-field hy-field--plain">
        <label for="datecalc-birth">{{ t("tools.datecalc.birth") }}</label>
        <input id="datecalc-birth" v-model="birth" class="hy-input" type="date" />
      </div>
      <p v-if="ageText.ok" class="hy-result">{{ ageText.text }}</p>
      <p v-else class="hy-error" role="alert">{{ ageText.error }}</p>
    </section>
  </div>
</template>
