<script setup lang="ts">
import { computed, ref } from "vue";
import { useI18n } from "vue-i18n";
import { countWorkdays, holidaySchedule, HOLIDAY_YEARS } from "@haoyang/culture-tools";
import { addDays, formatIsoDate, parseIsoDate } from "@haoyang/life-tools";

const { t } = useI18n();

const today = new Date();
const from = ref(formatIsoDate(today));
const to = ref(formatIsoDate(addDays(today, 30)));
const holidays = ref(true);

const parsed = computed(() => {
  const start = parseIsoDate(from.value);
  const end = parseIsoDate(to.value);
  if (!start || !end) return { result: null, error: t("tools.workday.invalid") };
  try {
    return { result: countWorkdays(start, end, holidays.value), error: "" };
  } catch {
    return { result: null, error: t("tools.workday.order") };
  }
});

const schedule = computed(() => {
  const year = Number((from.value || "").slice(0, 4));
  return holidaySchedule(year) ?? holidaySchedule(HOLIDAY_YEARS[HOLIDAY_YEARS.length - 1]);
});

const rows = computed(() => {
  const r = parsed.value.result;
  if (!r) return [];
  return [
    { label: t("tools.workday.natural"), value: r.natural },
    { label: t("tools.workday.work"), value: r.work },
    { label: t("tools.workday.weekend"), value: r.weekend },
    { label: t("tools.workday.holiday"), value: r.holiday },
    { label: t("tools.workday.makeup"), value: r.makeup },
  ];
});
</script>

<template>
  <div class="tool-grid">
    <section class="hy-panel">
      <div class="hy-panel__head">
        <h2>{{ t("common.tool.input") }}</h2>
      </div>
      <p class="hy-note">{{ t("tools.workday.hint") }}</p>
      <div class="hy-form-row">
        <div class="hy-field hy-field--plain">
          <label for="workday-from">{{ t("tools.workday.from") }}</label>
          <input id="workday-from" v-model="from" class="hy-input" type="date" />
        </div>
        <div class="hy-field hy-field--plain">
          <label for="workday-to">{{ t("tools.workday.to") }}</label>
          <input id="workday-to" v-model="to" class="hy-input" type="date" />
        </div>
      </div>
      <label class="hy-check">
        <input v-model="holidays" type="checkbox" />
        <span>{{ t("tools.workday.holidays") }}</span>
      </label>
      <p v-if="parsed.error" class="hy-error" role="alert">{{ parsed.error }}</p>
      <dl v-if="rows.length" class="hy-kv">
        <template v-for="row in rows" :key="row.label">
          <dt>{{ row.label }}</dt>
          <dd class="hy-code">{{ row.value }}</dd>
        </template>
      </dl>
    </section>

    <section class="hy-panel">
      <div class="hy-panel__head">
        <h2>{{ t("tools.workday.schedule") }}</h2>
      </div>
      <template v-if="schedule">
        <ul class="wd-list">
          <li v-for="span in schedule.spans" :key="span.id + span.from">
            <span class="wd-k">{{ t("tools.workday.off") }}</span>
            <span>{{ t(`tools.almanac.h.${span.id}`) }} · {{ span.from }} ~ {{ span.to }}</span>
          </li>
          <li v-for="day in schedule.work" :key="day">
            <span class="wd-k">{{ t("tools.workday.makeupDay") }}</span>
            <span>{{ day }}</span>
          </li>
        </ul>
      </template>
      <p v-else class="hy-note">{{ t("tools.workday.scheduleEmpty") }}</p>
    </section>
  </div>
</template>

<style scoped>
.wd-list {
  display: flex;
  flex-direction: column;
  gap: 6px;
  margin: 0;
  padding: 0;
  list-style: none;
  font-size: 13.5px;
  color: var(--hy-text);
}
.wd-list li {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}
.wd-k {
  min-width: 56px;
  color: var(--hy-muted);
}
</style>
