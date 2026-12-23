<script setup lang="ts">
import { computed, ref } from "vue";
import { useI18n } from "vue-i18n";
import { calcBuqi, type BuqiMode, type BuqiResult } from "@haoyang/life-tools";

const { t } = useI18n();

const years = ref<string | number>("5.5");
const wage = ref<string | number>("12000");
const mode = ref<BuqiMode>("n");
const cap = ref(false);
const socialAvg = ref<string | number>("10000");

function toNumber(value: string | number): number {
  const raw = String(value ?? "").trim();
  return raw === "" ? Number.NaN : Number(raw);
}

const parsed = computed<{ result: BuqiResult | null; error: string }>(() => {
  try {
    return {
      result: calcBuqi({
        years: toNumber(years.value),
        monthlyWage: toNumber(wage.value),
        mode: mode.value,
        highIncomeCap: cap.value,
        socialAverage: cap.value ? toNumber(socialAvg.value) : undefined,
      }),
      error: "",
    };
  } catch {
    return { result: null, error: t("tools.buqi.invalid") };
  }
});

const rows = computed(() => {
  const r = parsed.value.result;
  if (!r) return [];
  const money = (n: number) => `¥${n.toFixed(2)}`;
  return [
    { label: t("tools.buqi.nMonths"), value: String(r.nMonths) },
    { label: t("tools.buqi.multiplier"), value: String(r.multiplier) },
    { label: t("tools.buqi.wageUsed"), value: money(r.monthlyWageUsed) },
    { label: t("tools.buqi.compensation"), value: money(r.compensation) },
    {
      label: t("tools.buqi.capsApplied"),
      value:
        r.cappedYears || r.cappedWage
          ? [r.cappedYears ? t("tools.buqi.cappedYears") : "", r.cappedWage ? t("tools.buqi.cappedWage") : ""]
              .filter(Boolean)
              .join(" · ")
          : t("tools.buqi.noCap"),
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
      <p class="hy-note">{{ t("tools.buqi.hint") }}</p>
      <div class="hy-file-row">
        <button type="button" class="hy-btn" :class="mode === 'n' ? 'hy-btn--primary' : 'hy-btn--ghost'" @click="mode = 'n'">
          {{ t("tools.buqi.modeN") }}
        </button>
        <button type="button" class="hy-btn" :class="mode === 'n1' ? 'hy-btn--primary' : 'hy-btn--ghost'" @click="mode = 'n1'">
          {{ t("tools.buqi.modeN1") }}
        </button>
      </div>
      <div class="hy-form-row">
        <div class="hy-field hy-field--plain">
          <label for="buqi-years">{{ t("tools.buqi.years") }}</label>
          <input id="buqi-years" v-model="years" class="hy-input" type="number" min="0" max="60" step="0.1" />
        </div>
        <div class="hy-field hy-field--plain">
          <label for="buqi-wage">{{ t("tools.buqi.wage") }}</label>
          <input id="buqi-wage" v-model="wage" class="hy-input" type="number" min="0" step="100" />
        </div>
      </div>
      <label class="hy-check">
        <input v-model="cap" type="checkbox" />
        <span>{{ t("tools.buqi.capToggle") }}</span>
      </label>
      <div v-if="cap" class="hy-field hy-field--plain">
        <label for="buqi-avg">{{ t("tools.buqi.socialAvg") }}</label>
        <input id="buqi-avg" v-model="socialAvg" class="hy-input" type="number" min="0" step="100" />
      </div>
      <p class="hy-note">{{ t("tools.buqi.capNote") }}</p>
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
      <p class="hy-note">{{ t("tools.buqi.note") }}</p>
    </section>
  </div>
</template>
