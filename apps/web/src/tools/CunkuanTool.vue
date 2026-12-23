<script setup lang="ts">
import { computed, ref } from "vue";
import { useI18n } from "vue-i18n";
import {
  calcCunkuan,
  CUNKUAN_EXAMPLE_RATE_PCT,
  type CunkuanMode,
  type CunkuanResult,
} from "@haoyang/life-tools";

const { t } = useI18n();

const principal = ref("100000");
const rate = ref(String(CUNKUAN_EXAMPLE_RATE_PCT));
const years = ref("1");
const mode = ref<CunkuanMode>("simple");

function num(input: string | number): number {
  const raw = String(input ?? "").trim();
  return raw === "" ? Number.NaN : Number(raw);
}

const parsed = computed<{ result: CunkuanResult | null; error: string }>(() => {
  try {
    return {
      result: calcCunkuan(num(principal.value), num(rate.value), num(years.value), mode.value),
      error: "",
    };
  } catch {
    return { result: null, error: t("tools.cunkuan.invalid") };
  }
});

const money = (n: number) => n.toFixed(2);
</script>

<template>
  <div class="tool-grid">
    <section class="hy-panel">
      <div class="hy-panel__head">
        <h2>{{ t("common.tool.input") }}</h2>
      </div>
      <p class="hy-note">{{ t("tools.cunkuan.hint") }}</p>
      <div class="hy-seg">
        <button type="button" class="hy-btn" :class="{ 'hy-btn--active': mode === 'simple' }" @click="mode = 'simple'">
          {{ t("tools.cunkuan.modeSimple") }}
        </button>
        <button type="button" class="hy-btn" :class="{ 'hy-btn--active': mode === 'monthly' }" @click="mode = 'monthly'">
          {{ t("tools.cunkuan.modeMonthly") }}
        </button>
      </div>
      <div class="hy-form-row">
        <div class="hy-field hy-field--plain">
          <label for="ck-principal">{{ t("tools.cunkuan.principal") }}</label>
          <input id="ck-principal" v-model="principal" class="hy-input" type="number" min="0" step="1000" inputmode="decimal" />
        </div>
        <div class="hy-field hy-field--plain">
          <label for="ck-rate">{{ t("tools.cunkuan.rate") }}</label>
          <input id="ck-rate" v-model="rate" class="hy-input" type="number" min="0" max="100" step="0.05" inputmode="decimal" />
        </div>
        <div class="hy-field hy-field--plain">
          <label for="ck-years">{{ t("tools.cunkuan.years") }}</label>
          <input id="ck-years" v-model="years" class="hy-input" type="number" min="0" max="100" step="1" inputmode="decimal" />
        </div>
      </div>
      <p class="hy-note">{{ t("tools.cunkuan.rateNote") }}</p>
      <p class="hy-note">{{ t("tools.cunkuan.note") }}</p>
    </section>

    <section class="hy-panel">
      <div class="hy-panel__head">
        <h2>{{ t("common.tool.output") }}</h2>
      </div>
      <p v-if="parsed.error" class="hy-error" role="alert">{{ parsed.error }}</p>
      <dl v-else-if="parsed.result" class="hy-kv">
        <dt>{{ t("tools.cunkuan.interest") }}</dt>
        <dd class="hy-code">{{ money(parsed.result.interest) }}</dd>
        <dt>{{ t("tools.cunkuan.total") }}</dt>
        <dd class="hy-code">{{ money(parsed.result.total) }}</dd>
      </dl>
      <p v-else class="hy-note">—</p>
    </section>
  </div>
</template>
