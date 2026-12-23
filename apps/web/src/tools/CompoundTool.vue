<script setup lang="ts">
import { computed, ref } from "vue";
import { useI18n } from "vue-i18n";
import { calcCompound } from "@haoyang/life-tools";

const { t } = useI18n();

const principal = ref("100000");
const rate = ref("5");
const years = ref("10");
const times = ref("1");
const contribution = ref("0");

const result = computed(() => {
  try {
    const value = calcCompound({
      principal: Number(principal.value),
      rate: Number(rate.value),
      years: Number(years.value),
      times: Number(times.value),
      contribution: Number(contribution.value),
    });
    return {
      ok: true as const,
      future: value.future.toFixed(2),
      paid: value.paid.toFixed(2),
      gain: value.gain.toFixed(2),
      periods: value.periods,
    };
  } catch {
    return { ok: false as const, error: t("tools.compound.invalid") };
  }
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
          <label for="compound-principal">{{ t("tools.compound.principal") }}</label>
          <input id="compound-principal" v-model="principal" class="hy-input" type="number" min="0" step="1000" inputmode="decimal" />
        </div>
        <div class="hy-field hy-field--plain">
          <label for="compound-rate">{{ t("tools.compound.rate") }}</label>
          <input id="compound-rate" v-model="rate" class="hy-input" type="number" min="0" max="100" step="0.1" inputmode="decimal" />
        </div>
        <div class="hy-field hy-field--plain">
          <label for="compound-years">{{ t("tools.compound.years") }}</label>
          <input id="compound-years" v-model="years" class="hy-input" type="number" min="0.1" max="80" step="1" inputmode="decimal" />
        </div>
      </div>
      <div class="hy-form-row">
        <div class="hy-field hy-field--plain">
          <label for="compound-times">{{ t("tools.compound.times") }}</label>
          <select id="compound-times" v-model="times" class="hy-select">
            <option value="1">{{ t("tools.compound.yearly") }}</option>
            <option value="4">{{ t("tools.compound.quarterly") }}</option>
            <option value="12">{{ t("tools.compound.monthly") }}</option>
          </select>
        </div>
        <div class="hy-field hy-field--plain">
          <label for="compound-contribution">{{ t("tools.compound.contribution") }}</label>
          <input id="compound-contribution" v-model="contribution" class="hy-input" type="number" min="0" step="100" inputmode="decimal" />
        </div>
      </div>
      <p v-if="!result.ok" class="hy-error" role="alert">{{ result.error }}</p>
    </section>

    <section class="hy-panel">
      <div class="hy-panel__head">
        <h2>{{ t("common.tool.output") }}</h2>
      </div>
      <dl v-if="result.ok" class="hy-kv">
        <dt>{{ t("tools.compound.future") }}</dt>
        <dd class="hy-code">{{ result.future }}</dd>
        <dt>{{ t("tools.compound.paid") }}</dt>
        <dd class="hy-code">{{ result.paid }}</dd>
        <dt>{{ t("tools.compound.gain") }}</dt>
        <dd class="hy-code">{{ result.gain }}</dd>
        <dt>{{ t("tools.loan.months") }}</dt>
        <dd class="hy-code">{{ result.periods }}</dd>
      </dl>
      <p v-else class="hy-note">—</p>
    </section>
  </div>
</template>
