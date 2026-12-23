<script setup lang="ts">
import { computed, ref } from "vue";
import { useI18n } from "vue-i18n";
import {
  HOLIDAY_YEARS,
  getHolidayMonthView,
  holidaySchedule,
  nextHolidayFrom,
} from "@haoyang/culture-tools";

const { t } = useI18n();

const WEEKDAYS = ["sun", "mon", "tue", "wed", "thu", "fri", "sat"] as const;

const now = new Date();
const year = ref(now.getFullYear());
const month = ref(now.getMonth() + 1);

const yearOptions = computed(() => {
  const set = new Set<number>([...HOLIDAY_YEARS, now.getFullYear(), now.getFullYear() + 1]);
  return [...set].sort((a, b) => a - b);
});

const monthView = computed(() => {
  try {
    return getHolidayMonthView(year.value, month.value);
  } catch {
    return null;
  }
});
const schedule = computed(() => holidaySchedule(year.value));
const next = nextHolidayFrom(new Date());

function shiftMonth(delta: number): void {
  const d = new Date(year.value, month.value - 1 + delta, 1, 12);
  year.value = d.getFullYear();
  month.value = d.getMonth() + 1;
}

function goToday(): void {
  const d = new Date();
  year.value = d.getFullYear();
  month.value = d.getMonth() + 1;
}
</script>

<template>
  <div class="tool-stack">
    <section class="hy-panel">
      <p class="hy-note">{{ t("tools.holiday.hint") }}</p>

      <div v-if="next" class="cal-next">
        <div class="cal-next-title">{{ t("tools.holiday.next") }}</div>
        <div class="cal-next-body">
          <strong>{{ t(`tools.almanac.h.${next.id}`) }}</strong>
          <span>{{ next.from }} ~ {{ next.to }}</span>
          <span class="cal-next-in">
            {{
              next.daysUntil === 0
                ? t("tools.holiday.nextToday")
                : t("tools.holiday.nextIn", { days: next.daysUntil })
            }}
          </span>
        </div>
      </div>

      <div class="cal-controls">
        <div class="hy-field hy-field--plain cal-field">
          <label for="holiday-year">{{ t("tools.holiday.year") }}</label>
          <select id="holiday-year" v-model="year" class="hy-select">
            <option v-for="y in yearOptions" :key="y" :value="y">{{ y }}</option>
          </select>
        </div>
        <div class="hy-field hy-field--plain cal-field">
          <label for="holiday-month">{{ t("tools.holiday.month") }}</label>
          <select id="holiday-month" v-model="month" class="hy-select">
            <option v-for="m in 12" :key="m" :value="m">{{ m }}</option>
          </select>
        </div>
        <div class="cal-btns">
          <button type="button" class="hy-btn hy-btn--ghost" @click="shiftMonth(-1)">{{ t("tools.holiday.prev") }}</button>
          <button type="button" class="hy-btn hy-btn--ghost" @click="shiftMonth(1)">{{ t("tools.holiday.nextMonth") }}</button>
          <button type="button" class="hy-btn hy-btn--ghost" @click="goToday">{{ t("tools.holiday.today") }}</button>
        </div>
      </div>

      <div class="cal-legend">
        <span><i class="cal-dot is-off"></i>{{ t("tools.holiday.legendOff") }}</span>
        <span><i class="cal-dot is-makeup"></i>{{ t("tools.holiday.legendMakeup") }}</span>
        <span><i class="cal-dot is-weekend"></i>{{ t("tools.holiday.legendWeekend") }}</span>
      </div>

      <div v-if="monthView">
        <div class="cal-week">
          <span v-for="d in WEEKDAYS" :key="d">{{ t(`tools.holiday.w.${d}`) }}</span>
        </div>
        <div class="cal-grid">
          <div
            v-for="cell in monthView.cells"
            :key="cell.iso"
            class="cal-cell"
            :class="{
              'is-out': !cell.inMonth,
              'is-off': cell.kind === 'off',
              'is-makeup': cell.kind === 'makeup',
              'is-weekend': cell.kind === 'weekend',
            }"
          >
            <span class="cal-day">{{ cell.day }}</span>
            <span v-if="cell.kind === 'off' && cell.holidayId" class="cal-tag is-off">{{ t(`tools.almanac.h.${cell.holidayId}`) }}</span>
            <span v-else-if="cell.kind === 'makeup'" class="cal-tag is-makeup">{{ t("tools.holiday.makeupTag") }}</span>
          </div>
        </div>
      </div>
    </section>

    <section class="hy-panel">
      <div class="hy-panel__head">
        <h2>{{ t("tools.holiday.scheduleTitle", { year }) }}</h2>
      </div>
      <ul v-if="schedule" class="cal-list">
        <li v-for="span in schedule.spans" :key="span.id + span.from">
          <span class="cal-list-k">{{ t("tools.holiday.off") }}</span>
          <span>{{ t(`tools.almanac.h.${span.id}`) }} · {{ span.from }} ~ {{ span.to }}</span>
        </li>
        <li v-for="day in schedule.work" :key="day">
          <span class="cal-list-k">{{ t("tools.holiday.makeup") }}</span>
          <span>{{ day }}</span>
        </li>
      </ul>
      <p v-else class="hy-note">{{ t("tools.holiday.scheduleEmpty") }}</p>
      <p class="hy-note">{{ t("tools.holiday.note") }}</p>
    </section>
  </div>
</template>

<style scoped>
.cal-next {
  padding: 12px 14px;
  border: 1px solid var(--hy-border);
  border-radius: var(--hy-radius-sm);
  background: var(--hy-accent-soft);
}
.cal-next-title {
  font-size: 12px;
  font-weight: 700;
  color: var(--hy-accent-strong);
}
.cal-next-body {
  display: flex;
  flex-wrap: wrap;
  align-items: baseline;
  gap: 10px;
  margin-top: 2px;
  font-size: 14px;
  color: var(--hy-text);
}
.cal-next-in {
  color: var(--hy-accent-strong);
  font-weight: 600;
}
.cal-controls {
  display: flex;
  flex-wrap: wrap;
  align-items: flex-end;
  gap: 10px;
}
.cal-field {
  min-width: 110px;
}
.cal-btns {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}
.cal-legend {
  display: flex;
  flex-wrap: wrap;
  gap: 14px;
  font-size: 12px;
  color: var(--hy-muted);
}
.cal-legend span {
  display: inline-flex;
  align-items: center;
  gap: 6px;
}
.cal-dot {
  display: inline-block;
  width: 10px;
  height: 10px;
  border-radius: 3px;
}
.cal-dot.is-off {
  background: var(--hy-danger);
}
.cal-dot.is-makeup {
  background: #d97706;
}
.cal-dot.is-weekend {
  background: var(--hy-accent);
}
.cal-week {
  display: grid;
  grid-template-columns: repeat(7, minmax(0, 1fr));
  gap: 6px;
  margin-bottom: 6px;
  text-align: center;
  font-size: 12px;
  font-weight: 600;
  color: var(--hy-muted);
}
.cal-grid {
  display: grid;
  grid-template-columns: repeat(7, minmax(0, 1fr));
  gap: 6px;
}
.cal-cell {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 2px;
  min-height: 56px;
  padding: 6px 7px;
  border: 1px solid var(--hy-border);
  border-radius: 10px;
  background: var(--hy-surface);
}
.cal-cell.is-out {
  opacity: 0.35;
  border-color: transparent;
}
.cal-cell.is-off {
  border-color: var(--hy-danger);
  background: var(--hy-danger-soft);
}
.cal-cell.is-makeup {
  border-color: #d97706;
  background: rgba(217, 119, 6, 0.12);
}
.cal-cell.is-weekend {
  background: var(--hy-surface-2);
}
.cal-day {
  font-size: 15px;
  font-weight: 700;
  line-height: 1.2;
  color: var(--hy-text);
  font-variant-numeric: tabular-nums;
}
.cal-tag {
  max-width: 100%;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  font-size: 10.5px;
  font-weight: 600;
}
.cal-tag.is-off {
  color: var(--hy-danger);
}
.cal-tag.is-makeup {
  color: #b45309;
}
.cal-list {
  display: flex;
  flex-direction: column;
  gap: 6px;
  margin: 0;
  padding: 0;
  list-style: none;
  font-size: 13.5px;
  color: var(--hy-text);
}
.cal-list li {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}
.cal-list-k {
  min-width: 44px;
  color: var(--hy-muted);
}
</style>
