<script setup lang="ts">
import { computed, ref } from "vue";
import { useI18n } from "vue-i18n";
import { dueFromLmp, formatIsoDate, parseIsoDate, type DueResult } from "@haoyang/life-tools";

const { t } = useI18n();

const lmp = ref("2026-01-01");

const parsed = computed<{ result: DueResult | null; error: string }>(() => {
  try {
    const start = parseIsoDate(lmp.value);
    if (!start) throw new Error("invalid");
    return { result: dueFromLmp(start, new Date()), error: "" };
  } catch {
    return { result: null, error: t("tools.due.invalid") };
  }
});

const rows = computed(() => {
  const r = parsed.value.result;
  if (!r) return [];
  return [
    { label: t("tools.due.date"), value: formatIsoDate(r.due) },
    { label: t("tools.due.weeks"), value: t("tools.due.weeksValue", { w: r.weeks, d: r.weekDays }) },
    {
      label: t("tools.due.remaining"),
      value: r.remaining >= 0 ? t("tools.due.daysLeft", { n: r.remaining }) : t("tools.due.overdue", { n: Math.abs(r.remaining) }),
    },
  ];
});
</script>

<template>
  <div class="tool-grid">
    <section class="hy-panel">
      <div class="hy-panel__head">
        <h2>{{ t("common.tool.input") }}</h2>
      </div>
      <p class="hy-note">{{ t("tools.due.hint") }}</p>
      <div class="hy-field hy-field--plain">
        <label for="due-lmp">{{ t("tools.due.lmp") }}</label>
        <input id="due-lmp" v-model="lmp" class="hy-input" type="date" />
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
