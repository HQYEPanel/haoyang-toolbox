<script setup lang="ts">
import { computed, ref } from "vue";
import { useI18n } from "vue-i18n";
import { CopyButton } from "@haoyang/ui";
import { buildCron, nextCronDates, type CronPreset } from "@haoyang/dev-tools";

const { t } = useI18n();

const preset = ref<CronPreset>("daily");
const minute = ref<string | number>(0);
const hour = ref<string | number>(9);
const weekday = ref<string | number>(1);
const monthDay = ref<string | number>(1);

function intOf(value: string | number, fallback: number): number {
  const n = Number(String(value ?? "").trim());
  return Number.isFinite(n) ? Math.round(n) : fallback;
}

const expr = computed(() =>
  buildCron({
    preset: preset.value,
    minute: intOf(minute.value, 0),
    hour: intOf(hour.value, 9),
    weekday: intOf(weekday.value, 1),
    monthDay: intOf(monthDay.value, 1),
  }),
);

const showTime = computed(() => preset.value !== "min" && preset.value !== "min5");

const preview = computed<{ dates: string[]; error: string }>(() => {
  try {
    const zone = Intl.DateTimeFormat().resolvedOptions().timeZone;
    return { dates: nextCronDates(expr.value, 5, zone).map((date) => date.toLocaleString()), error: "" };
  } catch {
    return { dates: [], error: t("tools.crongen.invalid") };
  }
});

function onPreset(event: Event): void {
  preset.value = (event.target as HTMLSelectElement).value as CronPreset;
}
</script>

<template>
  <div class="tool-grid">
    <section class="hy-panel">
      <div class="hy-panel__head">
        <h2>{{ t("common.tool.input") }}</h2>
      </div>
      <p class="hy-note">{{ t("tools.crongen.hint") }}</p>
      <div class="hy-field hy-field--plain">
        <label for="crongen-preset">{{ t("tools.crongen.preset") }}</label>
        <select id="crongen-preset" class="hy-select" :value="preset" @change="onPreset">
          <option value="min">{{ t("tools.crongen.min") }}</option>
          <option value="min5">{{ t("tools.crongen.min5") }}</option>
          <option value="hourly">{{ t("tools.crongen.hourly") }}</option>
          <option value="daily">{{ t("tools.crongen.daily") }}</option>
          <option value="weekdays">{{ t("tools.crongen.weekdays") }}</option>
          <option value="weekly">{{ t("tools.crongen.weekly") }}</option>
          <option value="monthly">{{ t("tools.crongen.monthly") }}</option>
        </select>
      </div>
      <template v-if="showTime">
        <div class="cron-grid">
          <div v-if="preset !== 'hourly'" class="hy-field hy-field--plain">
            <label for="crongen-hour">{{ t("tools.crongen.hour") }}</label>
            <input id="crongen-hour" v-model="hour" class="hy-input" type="number" min="0" max="23" step="1" />
          </div>
          <div class="hy-field hy-field--plain">
            <label for="crongen-minute">{{ t("tools.crongen.minute") }}</label>
            <input id="crongen-minute" v-model="minute" class="hy-input" type="number" min="0" max="59" step="1" />
          </div>
          <div v-if="preset === 'weekly'" class="hy-field hy-field--plain">
            <label for="crongen-weekday">{{ t("tools.crongen.weekday") }}</label>
            <select id="crongen-weekday" v-model="weekday" class="hy-select">
              <option v-for="day in [0, 1, 2, 3, 4, 5, 6]" :key="day" :value="day">
                {{ t(`tools.weeknum.dow${day}`) }}
              </option>
            </select>
          </div>
          <div v-if="preset === 'monthly'" class="hy-field hy-field--plain">
            <label for="crongen-monthday">{{ t("tools.crongen.monthDay") }}</label>
            <input id="crongen-monthday" v-model="monthDay" class="hy-input" type="number" min="1" max="31" step="1" />
          </div>
        </div>
      </template>
    </section>

    <section class="hy-panel">
      <div class="hy-panel__head">
        <h2>{{ t("common.tool.output") }}</h2>
        <CopyButton
          :text="expr"
          :label="t('common.tool.actions.copy')"
          :copied-label="t('common.tool.actions.copied')"
          :failed-label="t('common.tool.actions.copyFailed')"
        />
      </div>
      <p id="crongen-expr" class="hy-code cron-expr">{{ expr }}</p>
      <p v-if="preview.error" class="hy-error" role="alert">{{ preview.error }}</p>
      <ol v-else class="cron-dates hy-code">
        <li v-for="date in preview.dates" :key="date">{{ date }}</li>
      </ol>
    </section>
  </div>
</template>

<style scoped>
.cron-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 10px;
  margin-top: 10px;
}
.cron-expr {
  padding: 12px 14px;
  border: 1px solid var(--hy-border);
  border-radius: 10px;
  background: var(--hy-surface-2);
  font-size: 20px;
  font-weight: 700;
  letter-spacing: 0.04em;
}
.cron-dates {
  margin-top: 10px;
  padding-left: 22px;
  font-size: 13px;
  line-height: 1.9;
  color: var(--hy-muted);
}
@media (max-width: 640px) {
  .cron-grid {
    grid-template-columns: 1fr;
  }
}
</style>
