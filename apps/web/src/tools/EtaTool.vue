<script setup lang="ts">
import { computed, ref } from "vue";
import { useI18n } from "vue-i18n";
import { etaCalc, type EtaResult } from "@haoyang/life-tools";

const { t, locale } = useI18n();

const total = ref<string | number>("100");
const done = ref<string | number>("35");
const minutes = ref<string | number>("40");

function toNumber(value: string | number): number {
  const raw = String(value ?? "").trim();
  return raw === "" ? Number.NaN : Number(raw);
}

const parsed = computed<{ result: EtaResult | null; error: string }>(() => {
  try {
    return { result: etaCalc(toNumber(total.value), toNumber(done.value), toNumber(minutes.value)), error: "" };
  } catch {
    return { result: null, error: t("tools.eta.invalid") };
  }
});

const rows = computed(() => {
  const r = parsed.value.result;
  if (!r) return [];
  return [
    { label: t("tools.eta.remaining"), value: String(r.remaining) },
    { label: t("tools.eta.percent"), value: `${r.percent.toFixed(1)}%` },
    { label: t("tools.eta.rate"), value: t("tools.eta.perMinute", { n: r.rate.toFixed(2) }) },
    {
      label: t("tools.eta.leftTime"),
      value: r.etaMinutes == null ? t("tools.eta.needProgress") : t("tools.eta.minutesLeft", { n: Math.ceil(r.etaMinutes) }),
    },
    { label: t("tools.eta.finish"), value: r.finish ? r.finish.toLocaleString(locale.value) : "—" },
  ];
});
</script>

<template>
  <div class="tool-grid">
    <section class="hy-panel">
      <div class="hy-panel__head">
        <h2>{{ t("common.tool.input") }}</h2>
      </div>
      <div class="hy-form-row">
        <div class="hy-field hy-field--plain">
          <label for="eta-total">{{ t("tools.eta.total") }}</label>
          <input id="eta-total" v-model="total" class="hy-input" type="number" step="any" />
        </div>
        <div class="hy-field hy-field--plain">
          <label for="eta-done">{{ t("tools.eta.done") }}</label>
          <input id="eta-done" v-model="done" class="hy-input" type="number" step="any" />
        </div>
        <div class="hy-field hy-field--plain">
          <label for="eta-minutes">{{ t("tools.eta.minutes") }}</label>
          <input id="eta-minutes" v-model="minutes" class="hy-input" type="number" step="any" />
        </div>
      </div>
    </section>

    <section class="hy-panel">
      <div class="hy-panel__head">
        <h2>{{ t("common.tool.output") }}</h2>
      </div>
      <p v-if="parsed.error" class="hy-error" role="alert">{{ parsed.error }}</p>
      <dl v-else class="hy-kv">
        <template v-for="row in rows" :key="row.label">
          <dt>{{ row.label }}</dt>
          <dd class="hy-code">{{ row.value }}</dd>
        </template>
      </dl>
    </section>
  </div>
</template>
