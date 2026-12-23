<script setup lang="ts">
import { computed, ref } from "vue";
import { useI18n } from "vue-i18n";
import { ageParts, formatIsoDate, nextBirthday, parseIsoDate } from "@haoyang/life-tools";

const { t } = useI18n();

const birth = ref("1990-09-15");
const today = ref(new Date());

const result = computed(() => {
  const date = parseIsoDate(birth.value);
  if (!date) return { ok: false as const, error: t("tools.age.invalid") };
  try {
    const age = ageParts(date, today.value);
    const next = nextBirthday(date, today.value);
    return {
      ok: true as const,
      years: age.years,
      months: age.months,
      days: age.days,
      totalDays: age.totalDays,
      next: formatIsoDate(next.date),
      until: next.days,
    };
  } catch {
    return { ok: false as const, error: t("tools.age.future") };
  }
});
</script>

<template>
  <div class="tool-grid">
    <section class="hy-panel">
      <div class="hy-panel__head">
        <h2>{{ t("common.tool.input") }}</h2>
      </div>
      <p class="hy-note">{{ t("tools.age.hint") }}</p>
      <div class="hy-field hy-field--plain">
        <label for="age-birth">{{ t("tools.age.birth") }}</label>
        <input id="age-birth" v-model="birth" class="hy-input" type="date" />
      </div>
      <p v-if="!result.ok" class="hy-error" role="alert">{{ result.error }}</p>
    </section>

    <section class="hy-panel">
      <div class="hy-panel__head">
        <h2>{{ t("common.tool.output") }}</h2>
      </div>
      <dl v-if="result.ok" class="hy-kv">
        <dt>{{ t("tools.age.years") }}</dt>
        <dd class="hy-code">{{ result.years }}</dd>
        <dt>{{ t("tools.age.months") }}</dt>
        <dd class="hy-code">{{ result.months }}</dd>
        <dt>{{ t("tools.age.days") }}</dt>
        <dd class="hy-code">{{ result.days }}</dd>
        <dt>{{ t("tools.age.total") }}</dt>
        <dd class="hy-code">{{ result.totalDays }}</dd>
        <dt>{{ t("tools.age.next") }}</dt>
        <dd class="hy-code">{{ result.next }}</dd>
        <dt>{{ t("tools.age.until") }}</dt>
        <dd class="hy-code">{{ t("tools.age.untilValue", { n: result.until }) }}</dd>
      </dl>
      <p v-else class="hy-note">—</p>
    </section>
  </div>
</template>
