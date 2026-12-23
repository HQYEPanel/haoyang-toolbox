<script setup lang="ts">
import { computed, ref } from "vue";
import { useI18n } from "vue-i18n";
import { calcWorktime, type WorktimeResult } from "@haoyang/life-tools";

const { t } = useI18n();

const start = ref("09:00");
const end = ref("18:00");
const breakMin = ref("60");
const days = ref("1");

function num(value: string | number): number {
  const raw = String(value ?? "").trim();
  return raw === "" ? Number.NaN : Number(raw);
}

const parsed = computed<{ result: WorktimeResult | null; error: string }>(() => {
  try {
    return {
      result: calcWorktime({ start: start.value, end: end.value, breakMin: num(breakMin.value), days: num(days.value) }),
      error: "",
    };
  } catch {
    return { result: null, error: t("tools.worktime.invalid") };
  }
});

const hoursText = (n: number) => t("tools.worktime.hoursValue", { n: n.toFixed(2) });

const rows = computed(() => {
  const r = parsed.value.result;
  if (!r) return [];
  return [
    { label: t("tools.worktime.perDay"), value: hoursText(r.perDay) },
    { label: t("tools.worktime.hours"), value: hoursText(r.hours) },
    { label: t("tools.worktime.overtime"), value: hoursText(r.overtime) },
  ];
});
</script>

<template>
  <div class="tool-grid">
    <section class="hy-panel">
      <div class="hy-panel__head">
        <h2>{{ t("common.tool.input") }}</h2>
      </div>
      <p class="hy-note">{{ t("tools.worktime.hint") }}</p>
      <div class="hy-form-row">
        <div class="hy-field hy-field--plain">
          <label for="worktime-start">{{ t("tools.worktime.start") }}</label>
          <input id="worktime-start" v-model="start" class="hy-input" type="text" placeholder="09:00" />
        </div>
        <div class="hy-field hy-field--plain">
          <label for="worktime-end">{{ t("tools.worktime.end") }}</label>
          <input id="worktime-end" v-model="end" class="hy-input" type="text" placeholder="18:00" />
        </div>
        <div class="hy-field hy-field--plain">
          <label for="worktime-break">{{ t("tools.worktime.break") }}</label>
          <input id="worktime-break" v-model="breakMin" class="hy-input" type="number" min="0" max="600" step="5" inputmode="decimal" />
        </div>
        <div class="hy-field hy-field--plain">
          <label for="worktime-days">{{ t("tools.worktime.days") }}</label>
          <input id="worktime-days" v-model="days" class="hy-input" type="number" min="1" max="31" step="1" inputmode="numeric" />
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
