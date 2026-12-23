<script setup lang="ts">
import { computed, ref } from "vue";
import { useI18n } from "vue-i18n";
import { calcInsure, type InsureResult } from "@haoyang/life-tools";

const { t } = useI18n();

const wage = ref("12000");
const pensionSelf = ref("8");
const pensionCo = ref("16");
const medicalSelf = ref("2");
const medicalCo = ref("8");
const unempSelf = ref("0.5");
const unempCo = ref("0.5");
const injuryCo = ref("0.4");
const fundSelf = ref("5");
const fundCo = ref("5");

function num(input: string | number): number {
  const raw = String(input ?? "").trim();
  return raw === "" ? Number.NaN : Number(raw);
}

const parsed = computed<{ result: InsureResult | null; error: string }>(() => {
  try {
    return {
      result: calcInsure({
        wage: num(wage.value),
        pensionSelf: num(pensionSelf.value),
        pensionCo: num(pensionCo.value),
        medicalSelf: num(medicalSelf.value),
        medicalCo: num(medicalCo.value),
        unempSelf: num(unempSelf.value),
        unempCo: num(unempCo.value),
        injuryCo: num(injuryCo.value),
        fundSelf: num(fundSelf.value),
        fundCo: num(fundCo.value),
      }),
      error: "",
    };
  } catch {
    return { result: null, error: t("tools.insure.invalid") };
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
      <p class="hy-note">{{ t("tools.insure.hint") }}</p>
      <div class="hy-field hy-field--plain">
        <label for="insure-wage">{{ t("tools.insure.wage") }}</label>
        <input id="insure-wage" v-model="wage" class="hy-input" type="number" min="0" step="100" inputmode="decimal" />
      </div>
      <table class="hy-table">
        <thead>
          <tr>
            <th>{{ t("tools.insure.wage") }}</th>
            <th>{{ t("tools.insure.self") }}</th>
            <th>{{ t("tools.insure.company") }}</th>
          </tr>
        </thead>
        <tbody>
          <tr>
            <td>{{ t("tools.insure.pension") }}</td>
            <td>
              <input id="insure-pension-self" v-model="pensionSelf" class="hy-input" type="number" min="0" max="40" step="0.1" :aria-label="`${t('tools.insure.pension')} ${t('tools.insure.self')}`" />
            </td>
            <td>
              <input id="insure-pension-co" v-model="pensionCo" class="hy-input" type="number" min="0" max="40" step="0.1" :aria-label="`${t('tools.insure.pension')} ${t('tools.insure.company')}`" />
            </td>
          </tr>
          <tr>
            <td>{{ t("tools.insure.medical") }}</td>
            <td>
              <input id="insure-medical-self" v-model="medicalSelf" class="hy-input" type="number" min="0" max="40" step="0.1" :aria-label="`${t('tools.insure.medical')} ${t('tools.insure.self')}`" />
            </td>
            <td>
              <input id="insure-medical-co" v-model="medicalCo" class="hy-input" type="number" min="0" max="40" step="0.1" :aria-label="`${t('tools.insure.medical')} ${t('tools.insure.company')}`" />
            </td>
          </tr>
          <tr>
            <td>{{ t("tools.insure.unemp") }}</td>
            <td>
              <input id="insure-unemp-self" v-model="unempSelf" class="hy-input" type="number" min="0" max="40" step="0.1" :aria-label="`${t('tools.insure.unemp')} ${t('tools.insure.self')}`" />
            </td>
            <td>
              <input id="insure-unemp-co" v-model="unempCo" class="hy-input" type="number" min="0" max="40" step="0.1" :aria-label="`${t('tools.insure.unemp')} ${t('tools.insure.company')}`" />
            </td>
          </tr>
          <tr>
            <td>{{ t("tools.insure.injury") }}</td>
            <td>—</td>
            <td>
              <input id="insure-injury-co" v-model="injuryCo" class="hy-input" type="number" min="0" max="40" step="0.1" :aria-label="`${t('tools.insure.injury')} ${t('tools.insure.company')}`" />
            </td>
          </tr>
          <tr>
            <td>{{ t("tools.insure.fund") }}</td>
            <td>
              <input id="insure-fund-self" v-model="fundSelf" class="hy-input" type="number" min="0" max="40" step="0.5" :aria-label="`${t('tools.insure.fund')} ${t('tools.insure.self')}`" />
            </td>
            <td>
              <input id="insure-fund-co" v-model="fundCo" class="hy-input" type="number" min="0" max="40" step="0.5" :aria-label="`${t('tools.insure.fund')} ${t('tools.insure.company')}`" />
            </td>
          </tr>
        </tbody>
      </table>
    </section>

    <section class="hy-panel">
      <div class="hy-panel__head">
        <h2>{{ t("common.tool.output") }}</h2>
      </div>
      <p v-if="parsed.error" class="hy-error" role="alert">{{ parsed.error }}</p>
      <dl v-else-if="parsed.result" class="hy-kv">
        <dt>{{ t("tools.insure.personal") }}</dt>
        <dd class="hy-code">{{ money(parsed.result.personal) }}</dd>
        <dt>{{ t("tools.insure.companyTotal") }}</dt>
        <dd class="hy-code">{{ money(parsed.result.company) }}</dd>
        <dt>{{ t("tools.insure.net") }}</dt>
        <dd class="hy-code">{{ money(parsed.result.net) }}</dd>
      </dl>
      <p v-else class="hy-note">—</p>
    </section>
  </div>
</template>
