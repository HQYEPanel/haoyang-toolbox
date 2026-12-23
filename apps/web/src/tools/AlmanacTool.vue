<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref } from "vue";
import { useI18n } from "vue-i18n";
import {
  getAlmanacDay,
  getCalendarMonth,
  localTodayIso,
  type AlmanacDay,
  type CalendarMonthDay,
} from "@haoyang/culture-tools";

const { t, locale } = useI18n();

const WEEKDAYS = [1, 2, 3, 4, 5, 6, 0] as const;
const YEAR_OPTIONS = Array.from({ length: 121 }, (_, i) => 1940 + i);

function pad2(n: number): string {
  return String(n).padStart(2, "0");
}

const initial = localTodayIso();
const [initYear, initMonth] = initial.split("-").map(Number);

const year = ref(initYear);
const month = ref(initMonth);
const selected = ref(initial);
const now = ref(new Date());
let timer: number | undefined;

onMounted(() => {
  timer = window.setInterval(() => {
    now.value = new Date();
  }, 1000);
});
onUnmounted(() => {
  if (timer !== undefined) window.clearInterval(timer);
});

function isoOf(date: Date): string {
  return `${date.getFullYear()}-${pad2(date.getMonth() + 1)}-${pad2(date.getDate())}`;
}

function parseIso(iso: string): Date {
  const [y, m, d] = iso.split("-").map(Number);
  return new Date(y, m - 1, d, 12);
}

function weekdayLabel(iso: string): string {
  try {
    return new Intl.DateTimeFormat(locale.value, { weekday: "long" }).format(parseIso(iso));
  } catch {
    return "";
  }
}

const todayIso = computed(() => isoOf(now.value));

const clock = computed(() => {
  const d = now.value;
  return {
    time: `${pad2(d.getHours())}:${pad2(d.getMinutes())}:${pad2(d.getSeconds())}`,
    date: isoOf(d),
  };
});

const monthTitle = computed(() => {
  const date = new Date(year.value, month.value - 1, 1, 12);
  try {
    return new Intl.DateTimeFormat(locale.value, { year: "numeric", month: "long" }).format(date);
  } catch {
    return `${year.value}-${pad2(month.value)}`;
  }
});

const monthData = computed(() => getCalendarMonth(year.value, month.value));

const day = computed<AlmanacDay | null>(() => {
  try {
    return getAlmanacDay(selected.value);
  } catch {
    return null;
  }
});

function cellCap(cell: CalendarMonthDay): { text: string; fest: boolean } {
  if (cell.jieQi) return { text: cell.jieQi, fest: true };
  if (cell.festivals[0]) return { text: cell.festivals[0], fest: true };
  if (cell.legalHoliday && !cell.legalHoliday.work) return { text: cell.legalHoliday.name, fest: true };
  return { text: cell.lunarShort, fest: false };
}

function isWeekendCell(cell: CalendarMonthDay): boolean {
  const dow = parseIso(cell.solarDate).getDay();
  return cell.inMonth && (dow === 0 || dow === 6);
}

function shift(delta: number): void {
  const date = new Date(year.value, month.value - 1 + delta, 1, 12);
  const nextY = date.getFullYear();
  const nextM = date.getMonth() + 1;
  year.value = nextY;
  month.value = nextM;
  const dayNum = Number(selected.value.slice(8, 10));
  const maxDay = new Date(nextY, nextM, 0).getDate();
  selected.value = `${nextY}-${pad2(nextM)}-${pad2(Math.min(dayNum, maxDay))}`;
}

function onPickYear(event: Event): void {
  const nextY = Number((event.target as HTMLSelectElement).value);
  year.value = nextY;
  const dayNum = Number(selected.value.slice(8, 10));
  const maxDay = new Date(nextY, month.value, 0).getDate();
  selected.value = `${nextY}-${pad2(month.value)}-${pad2(Math.min(dayNum, maxDay))}`;
}

function onPickMonth(event: Event): void {
  const nextM = Number((event.target as HTMLSelectElement).value);
  month.value = nextM;
  const dayNum = Number(selected.value.slice(8, 10));
  const maxDay = new Date(year.value, nextM, 0).getDate();
  selected.value = `${year.value}-${pad2(nextM)}-${pad2(Math.min(dayNum, maxDay))}`;
}

function goToday(): void {
  const today = localTodayIso();
  const [y, m] = today.split("-").map(Number);
  year.value = y;
  month.value = m;
  selected.value = today;
}

function joinList(items: string[], empty: string): string {
  return items.length ? items.join(locale.value.startsWith("zh") ? "、" : ", ") : empty;
}

const festivalsLine = computed(() => {
  const d = day.value;
  if (!d) return "";
  const items = [d.jieQi, d.legalHoliday && !d.legalHoliday.work ? d.legalHoliday.name : null, ...d.festivals].filter(
    (item): item is string => Boolean(item),
  );
  return [...new Set(items)].join(" · ");
});

const details = computed(() => {
  const d = day.value;
  if (!d) return [];
  return [
    { label: t("tools.almanac.gzYear"), value: d.ganZhiYear },
    { label: t("tools.almanac.gzMonth"), value: d.ganZhiMonth },
    { label: t("tools.almanac.gzDay"), value: d.ganZhiDay },
    { label: t("tools.almanac.shengXiao"), value: d.shengXiao },
    { label: t("tools.almanac.constellation"), value: d.constellation || "—" },
    { label: t("tools.almanac.naYin"), value: d.naYin },
    { label: t("tools.almanac.xiu"), value: `${d.xiu} · ${d.xiuLuck}` },
    { label: t("tools.almanac.zhiXing"), value: d.zhiXing },
    { label: t("tools.almanac.tianShen"), value: `${d.tianShen} · ${d.tianShenType}` },
    { label: t("tools.almanac.pengZu"), value: d.pengZu || "—", wide: true },
    { label: t("tools.almanac.taiShen"), value: d.taiShen || "—" },
    { label: t("tools.almanac.chong"), value: `${d.chong} · ${d.sha}` },
    { label: t("tools.almanac.yueXiang"), value: d.yueXiang || "—" },
    { label: t("tools.almanac.caiShen"), value: d.caiShen },
    { label: t("tools.almanac.xiShen"), value: d.xiShen },
    { label: t("tools.almanac.fuShen"), value: d.fuShen },
    { label: t("tools.almanac.sha"), value: d.sha },
  ];
});

function hmToMinutes(hm: string): number {
  const [h, m] = hm.split(":").map(Number);
  return h * 60 + m;
}

function isCurrentHour(start: string, end: string): boolean {
  const cur = now.value.getHours() * 60 + now.value.getMinutes();
  const s = hmToMinutes(start);
  const e = hmToMinutes(end);
  if (e <= s) return cur >= s || cur < e;
  return cur >= s && cur < e;
}
</script>

<template>
  <div class="tool-stack">
    <section class="hy-panel">
      <div class="alm-toolbar">
        <div class="alm-nav">
          <button type="button" class="hy-btn hy-btn--ghost" @click="shift(-1)">{{ t("tools.almanac.prev") }}</button>
          <select id="almanac-year" class="hy-select alm-select" :value="year" aria-label="year" @change="onPickYear">
            <option v-for="y in YEAR_OPTIONS" :key="y" :value="y">{{ y }}</option>
          </select>
          <select id="almanac-month" class="hy-select alm-select" :value="month" aria-label="month" @change="onPickMonth">
            <option v-for="m in 12" :key="m" :value="m">{{ m }}</option>
          </select>
          <button type="button" class="hy-btn hy-btn--ghost" @click="shift(1)">{{ t("tools.almanac.next") }}</button>
          <button type="button" class="hy-btn hy-btn--primary" @click="goToday">{{ t("tools.almanac.today") }}</button>
        </div>
        <div class="alm-clock" :title="t('tools.almanac.tzHint')">
          <span class="alm-clock-label">{{ t("tools.almanac.nowLabel") }}</span>
          <span class="alm-clock-time">{{ clock.time }}</span>
          <span class="alm-clock-date">{{ clock.date }} {{ weekdayLabel(clock.date) }}</span>
        </div>
      </div>

      <div class="alm-layout">
        <div class="alm-month">
          <div class="alm-month-title">{{ monthTitle }}</div>
          <div class="alm-week">
            <span v-for="dow in WEEKDAYS" :key="dow">{{ t(`tools.almanac.dow${dow}`) }}</span>
          </div>
          <div class="alm-grid">
            <button
              v-for="cell in monthData.days"
              :key="cell.solarDate"
              type="button"
              class="alm-cell"
              :class="{
                'is-out': !cell.inMonth,
                'is-today': cell.solarDate === todayIso,
                'is-selected': cell.solarDate === selected,
                'is-off': Boolean(cell.legalHoliday && !cell.legalHoliday.work),
                'is-work': Boolean(cell.legalHoliday?.work),
                'is-weekend': isWeekendCell(cell),
              }"
              @click="selected = cell.solarDate"
            >
              <span v-if="cell.solarDate === todayIso" class="alm-badge">{{ t("tools.almanac.todayMark") }}</span>
              <span v-else-if="cell.legalHoliday && !cell.legalHoliday.work" class="alm-badge is-off">{{ t("tools.almanac.offMark") }}</span>
              <span v-else-if="cell.legalHoliday?.work" class="alm-badge is-work">{{ t("tools.almanac.workMark") }}</span>
              <span class="alm-cell-num">{{ cell.day }}</span>
              <span class="alm-cell-cap" :class="{ 'is-fest': cellCap(cell).fest }">{{ cellCap(cell).text }}</span>
            </button>
          </div>
        </div>

        <aside class="alm-summary">
          <template v-if="day">
            <div class="alm-sum-head">{{ monthTitle }} · {{ weekdayLabel(day.solarDate) }}</div>
            <div class="alm-sum-hero">
              <div class="alm-sum-num">{{ Number(day.solarDate.slice(8, 10)) }}</div>
              <div class="alm-sum-meta">
                <div class="alm-sum-lunar">{{ day.lunarMonthDay }}</div>
                <div class="alm-sum-gz">
                  {{ t("tools.almanac.gzYear") }} {{ day.ganZhiYear }} · {{ t("tools.almanac.gzMonth") }} {{ day.ganZhiMonth }} ·
                  {{ t("tools.almanac.gzDay") }} {{ day.ganZhiDay }}
                </div>
              </div>
            </div>
            <div v-if="festivalsLine" class="alm-sum-row">
              <span class="alm-sum-k is-fest">{{ t("tools.almanac.festival") }}</span>
              <span class="alm-sum-v">{{ festivalsLine }}</span>
            </div>
            <div class="alm-sum-row">
              <span class="alm-sum-k is-yi">{{ t("tools.almanac.yi") }}</span>
              <span class="alm-sum-v">{{ joinList(day.yi, t("tools.almanac.none")) }}</span>
            </div>
            <div class="alm-sum-row">
              <span class="alm-sum-k is-ji">{{ t("tools.almanac.ji") }}</span>
              <span class="alm-sum-v">{{ joinList(day.ji, t("tools.almanac.none")) }}</span>
            </div>
          </template>
          <p v-else class="hy-note">{{ t("tools.almanac.pickDay") }}</p>
        </aside>
      </div>
    </section>

    <section v-if="day" class="hy-panel">
      <div class="hy-panel__head">
        <h2>{{ day.solarDate }} · {{ t("tools.almanac.detail") }}</h2>
      </div>
      <div class="alm-detail-grid">
        <div v-for="item in details" :key="item.label" class="alm-ditem" :class="{ 'is-wide': item.wide }">
          <div class="alm-ditem-label">{{ item.label }}</div>
          <div class="alm-ditem-value">{{ item.value }}</div>
        </div>
      </div>

      <div v-if="day.jiShen.length || day.xiongSha.length" class="alm-gods">
        <div v-if="day.jiShen.length" class="alm-god is-good">
          <span class="alm-god-k">{{ t("tools.almanac.jiShen") }}</span>
          <span class="alm-god-v">{{ joinList(day.jiShen, "—") }}</span>
        </div>
        <div v-if="day.xiongSha.length" class="alm-god is-bad">
          <span class="alm-god-k">{{ t("tools.almanac.xiongSha") }}</span>
          <span class="alm-god-v">{{ joinList(day.xiongSha, "—") }}</span>
        </div>
      </div>

      <div class="alm-hours-title">{{ t("tools.almanac.hours") }}</div>
      <div class="alm-hours">
        <div v-for="hour in day.hours" :key="`${hour.zhi}-${hour.start}`" class="alm-hour" :class="{ 'is-now': isCurrentHour(hour.start, hour.end) }">
          <div class="alm-hour-top">
            <span class="alm-hour-head">
              {{ hour.zhi }} · {{ hour.ganZhi }}
              <span v-if="isCurrentHour(hour.start, hour.end)" class="alm-hour-now">{{ t("tools.almanac.nowMark") }}</span>
            </span>
            <span class="alm-hour-range">{{ hour.start }}–{{ hour.end }}</span>
          </div>
          <div class="alm-hour-line is-yi">
            <span class="alm-hour-mark">{{ t("tools.almanac.yi") }}</span>
            <span>{{ joinList(hour.yi, "—") }}</span>
          </div>
          <div class="alm-hour-line is-ji">
            <span class="alm-hour-mark">{{ t("tools.almanac.ji") }}</span>
            <span>{{ joinList(hour.ji, "—") }}</span>
          </div>
        </div>
      </div>
    </section>

    <p class="hy-note">{{ t("tools.almanac.hint") }}</p>
  </div>
</template>

<style scoped>
.alm-toolbar {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
}
.alm-nav {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
}
.alm-select {
  width: auto;
  min-width: 72px;
}
.alm-clock {
  display: flex;
  align-items: baseline;
  gap: 8px;
  font-variant-numeric: tabular-nums;
  color: var(--hy-muted);
  font-size: 13px;
}
.alm-clock-time {
  font-family: var(--hy-mono);
  font-size: 18px;
  font-weight: 700;
  color: var(--hy-text);
}
.alm-layout {
  display: grid;
  grid-template-columns: minmax(0, 1.5fr) minmax(260px, 1fr);
  gap: 16px;
  align-items: start;
}
.alm-month-title {
  margin-bottom: 8px;
  font-size: 15px;
  font-weight: 700;
  color: var(--hy-text);
}
.alm-week {
  display: grid;
  grid-template-columns: repeat(7, minmax(0, 1fr));
  gap: 6px;
  margin-bottom: 6px;
  text-align: center;
  font-size: 12px;
  color: var(--hy-muted);
}
.alm-grid {
  display: grid;
  grid-template-columns: repeat(7, minmax(0, 1fr));
  gap: 6px;
}
.alm-cell {
  position: relative;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 1px;
  min-height: 58px;
  padding: 6px 2px;
  border: 1px solid var(--hy-border);
  border-radius: 10px;
  background: var(--hy-surface);
  color: var(--hy-text);
  font: inherit;
  cursor: pointer;
  transition: border-color 0.15s ease, background 0.15s ease;
}
.alm-cell:hover {
  border-color: var(--hy-accent);
}
.alm-cell.is-out {
  opacity: 0.38;
}
.alm-cell.is-weekend .alm-cell-num {
  color: var(--hy-accent-strong);
}
.alm-cell.is-off {
  background: var(--hy-danger-soft);
}
.alm-cell.is-work {
  background: var(--hy-accent-soft);
}
.alm-cell.is-selected {
  border-color: var(--hy-accent);
  box-shadow: 0 0 0 1px var(--hy-accent) inset;
}
.alm-cell.is-today {
  border-color: var(--hy-accent);
  font-weight: 700;
}
.alm-badge {
  position: absolute;
  top: 3px;
  left: 4px;
  padding: 0 4px;
  border-radius: 4px;
  background: var(--hy-accent);
  color: var(--hy-on-accent);
  font-size: 10px;
  line-height: 1.5;
}
.alm-badge.is-off {
  background: var(--hy-danger);
}
.alm-badge.is-work {
  background: var(--hy-accent-strong);
}
.alm-cell-num {
  font-size: 16px;
  font-weight: 600;
  line-height: 1.3;
  font-variant-numeric: tabular-nums;
}
.alm-cell-cap {
  max-width: 100%;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  font-size: 10.5px;
  color: var(--hy-muted);
}
.alm-cell-cap.is-fest {
  color: var(--hy-danger);
}
.alm-summary {
  display: flex;
  flex-direction: column;
  gap: 10px;
  padding: 14px;
  border: 1px solid var(--hy-border);
  border-radius: var(--hy-radius-sm);
  background: var(--hy-surface-2);
}
.alm-sum-head {
  font-size: 13px;
  font-weight: 600;
  color: var(--hy-muted);
}
.alm-sum-hero {
  display: flex;
  align-items: center;
  gap: 14px;
}
.alm-sum-num {
  font-size: 46px;
  font-weight: 800;
  line-height: 1;
  color: var(--hy-accent-strong);
  font-variant-numeric: tabular-nums;
}
.alm-sum-lunar {
  font-size: 16px;
  font-weight: 700;
  color: var(--hy-text);
}
.alm-sum-gz {
  margin-top: 2px;
  font-size: 12.5px;
  color: var(--hy-muted);
}
.alm-sum-row {
  display: flex;
  align-items: flex-start;
  gap: 8px;
  font-size: 13px;
}
.alm-sum-k {
  flex-shrink: 0;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 28px;
  height: 24px;
  border-radius: 6px;
  font-size: 12px;
  font-weight: 700;
}
.alm-sum-k.is-yi {
  background: var(--hy-add-bg);
  color: var(--hy-add-text);
}
.alm-sum-k.is-ji {
  background: var(--hy-del-bg);
  color: var(--hy-del-text);
}
.alm-sum-k.is-fest {
  width: auto;
  padding: 0 6px;
  background: var(--hy-accent-soft);
  color: var(--hy-accent-strong);
}
.alm-sum-v {
  flex: 1;
  min-width: 0;
  color: var(--hy-text);
  line-height: 1.55;
}
.alm-detail-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(180px, 1fr));
  gap: 10px;
}
.alm-ditem {
  padding: 8px 10px;
  border: 1px solid var(--hy-border);
  border-radius: 8px;
  background: var(--hy-surface-2);
}
.alm-ditem.is-wide {
  grid-column: 1 / -1;
}
.alm-ditem-label {
  font-size: 11.5px;
  color: var(--hy-muted);
}
.alm-ditem-value {
  margin-top: 2px;
  font-size: 13.5px;
  color: var(--hy-text);
  word-break: break-word;
}
.alm-gods {
  display: flex;
  flex-wrap: wrap;
  gap: 10px;
}
.alm-god {
  display: flex;
  align-items: baseline;
  gap: 8px;
  padding: 8px 10px;
  border-radius: 8px;
  font-size: 13px;
}
.alm-god.is-good {
  background: var(--hy-add-bg);
  color: var(--hy-add-text);
}
.alm-god.is-bad {
  background: var(--hy-del-bg);
  color: var(--hy-del-text);
}
.alm-god-k {
  font-weight: 700;
  white-space: nowrap;
}
.alm-hours-title {
  margin-top: 4px;
  font-size: 14px;
  font-weight: 700;
  color: var(--hy-text);
}
.alm-hours {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(250px, 1fr));
  gap: 10px;
}
.alm-hour {
  padding: 10px;
  border: 1px solid var(--hy-border);
  border-radius: 8px;
  background: var(--hy-surface);
  font-size: 12.5px;
}
.alm-hour.is-now {
  border-color: var(--hy-accent);
  background: var(--hy-accent-soft);
}
.alm-hour-top {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 8px;
  margin-bottom: 6px;
}
.alm-hour-head {
  font-weight: 700;
  color: var(--hy-text);
}
.alm-hour-now {
  margin-left: 4px;
  padding: 1px 5px;
  border-radius: 4px;
  background: var(--hy-accent);
  color: var(--hy-on-accent);
  font-size: 10.5px;
  font-weight: 600;
}
.alm-hour-range {
  color: var(--hy-muted);
  font-family: var(--hy-mono);
  font-size: 12px;
  white-space: nowrap;
}
.alm-hour-line {
  display: flex;
  gap: 6px;
  line-height: 1.55;
  color: var(--hy-text);
}
.alm-hour-line.is-yi .alm-hour-mark {
  color: var(--hy-add-text);
}
.alm-hour-line.is-ji .alm-hour-mark {
  color: var(--hy-del-text);
}
.alm-hour-mark {
  flex-shrink: 0;
  font-weight: 700;
}
@media (max-width: 860px) {
  .alm-layout {
    grid-template-columns: minmax(0, 1fr);
  }
}
</style>
