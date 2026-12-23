<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref } from "vue";
import { useI18n } from "vue-i18n";
import { formatDateTimeLocal, parseDateTimeLocal, untilParts } from "@haoyang/life-tools";

const { t } = useI18n();

function defaultTarget(): string {
  const d = new Date();
  d.setDate(d.getDate() + 1);
  d.setHours(9, 0, 0, 0);
  return formatDateTimeLocal(d);
}

const target = ref(defaultTarget());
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

const parsed = computed<{ rows: { label: string; value: string }[]; error: string }>(() => {
  const when = parseDateTimeLocal(target.value);
  if (!when) {
    return { rows: [], error: target.value.trim() ? t("tools.until.invalid") : t("tools.until.reading") };
  }
  const p = untilParts(now.value, when);
  return {
    rows: [
      { label: t("tools.until.status"), value: p.past ? t("tools.until.past") : t("tools.until.future") },
      { label: t("tools.until.days"), value: String(p.days) },
      { label: t("tools.until.hours"), value: String(p.hours) },
      { label: t("tools.until.minutes"), value: String(p.minutes) },
      { label: t("tools.until.seconds"), value: String(p.seconds) },
    ],
    error: "",
  };
});
</script>

<template>
  <div class="tool-grid">
    <section class="hy-panel">
      <div class="hy-panel__head">
        <h2>{{ t("common.tool.input") }}</h2>
      </div>
      <div class="hy-field hy-field--plain">
        <label for="until-when">{{ t("tools.until.when") }}</label>
        <input id="until-when" v-model="target" class="hy-input" type="datetime-local" />
      </div>
    </section>

    <section class="hy-panel">
      <div class="hy-panel__head">
        <h2>{{ t("common.tool.output") }}</h2>
      </div>
      <p v-if="parsed.error" class="hy-note" role="status">{{ parsed.error }}</p>
      <dl v-else class="hy-kv">
        <template v-for="row in parsed.rows" :key="row.label">
          <dt>{{ row.label }}</dt>
          <dd class="hy-code">{{ row.value }}</dd>
        </template>
      </dl>
    </section>
  </div>
</template>
