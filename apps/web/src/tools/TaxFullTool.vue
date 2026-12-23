<script setup lang="ts">
import { computed, ref } from "vue";
import { useI18n } from "vue-i18n";
import { calcAnnualTax, type AnnualTaxResult, type HousingKind } from "@haoyang/life-tools";

const { t } = useI18n();

const income = ref("240000");
const insurance = ref("24000");
const childCount = ref("1");
const childShare = ref("1");
const childMonths = ref("12");
const infantCount = ref("0");
const infantShare = ref("1");
const infantMonths = ref("12");
const eduMonths = ref("0");
const certificates = ref("0");
const medical = ref("0");
const housing = ref<HousingKind>("loan");
const housingMonths = ref("12");
const elderMonthly = ref("3000");
const elderMonths = ref("12");

function num(value: string | number): number {
  const raw = String(value ?? "").trim();
  return raw === "" ? Number.NaN : Number(raw);
}

const parsed = computed<{ result: AnnualTaxResult | null; error: string }>(() => {
  try {
    return {
      result: calcAnnualTax({
        income: num(income.value),
        insurance: num(insurance.value),
        childCount: num(childCount.value),
        childShare: num(childShare.value),
        childMonths: num(childMonths.value),
        infantCount: num(infantCount.value),
        infantShare: num(infantShare.value),
        infantMonths: num(infantMonths.value),
        eduMonths: num(eduMonths.value),
        certificates: num(certificates.value),
        medical: num(medical.value),
        housing: housing.value,
        housingMonths: num(housingMonths.value),
        elderMonthly: num(elderMonthly.value),
        elderMonths: num(elderMonths.value),
      }),
      error: "",
    };
  } catch {
    return { result: null, error: t("tools.taxfull.invalid") };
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
      <p class="hy-note">{{ t("tools.taxfull.hint") }}</p>
      <ul class="hy-note" style="margin: 0 0 12px; padding-left: 18px; list-style: disc">
        <li>{{ t("tools.taxfull.ruleBasic") }}</li>
        <li>{{ t("tools.taxfull.ruleChild") }}</li>
        <li>{{ t("tools.taxfull.ruleEdu") }}</li>
        <li>{{ t("tools.taxfull.ruleMedical") }}</li>
        <li>{{ t("tools.taxfull.ruleHouse") }}</li>
        <li>{{ t("tools.taxfull.ruleElder") }}</li>
      </ul>
      <div class="hy-form-row">
        <div class="hy-field hy-field--plain">
          <label for="tf-income">{{ t("tools.taxfull.income") }}</label>
          <input id="tf-income" v-model="income" class="hy-input" type="number" min="0" step="1000" inputmode="decimal" />
        </div>
        <div class="hy-field hy-field--plain">
          <label for="tf-insurance">{{ t("tools.taxfull.insurance") }}</label>
          <input id="tf-insurance" v-model="insurance" class="hy-input" type="number" min="0" step="1000" inputmode="decimal" />
        </div>
      </div>
      <div class="hy-form-row">
        <div class="hy-field hy-field--plain">
          <label for="tf-child-count">{{ t("tools.taxfull.childCount") }}</label>
          <input id="tf-child-count" v-model="childCount" class="hy-input" type="number" min="0" max="8" step="1" />
        </div>
        <div class="hy-field hy-field--plain">
          <label for="tf-child-share">{{ t("tools.taxfull.childShare") }}</label>
          <select id="tf-child-share" v-model="childShare" class="hy-select">
            <option value="1">{{ t("tools.taxfull.shareFull") }}</option>
            <option value="0.5">{{ t("tools.taxfull.shareHalf") }}</option>
          </select>
        </div>
        <div class="hy-field hy-field--plain">
          <label for="tf-child-months">{{ t("tools.taxfull.childMonths") }}</label>
          <input id="tf-child-months" v-model="childMonths" class="hy-input" type="number" min="0" max="12" step="1" />
        </div>
      </div>
      <div class="hy-form-row">
        <div class="hy-field hy-field--plain">
          <label for="tf-infant-count">{{ t("tools.taxfull.infantCount") }}</label>
          <input id="tf-infant-count" v-model="infantCount" class="hy-input" type="number" min="0" max="6" step="1" />
        </div>
        <div class="hy-field hy-field--plain">
          <label for="tf-infant-share">{{ t("tools.taxfull.infantShare") }}</label>
          <select id="tf-infant-share" v-model="infantShare" class="hy-select">
            <option value="1">{{ t("tools.taxfull.shareFull") }}</option>
            <option value="0.5">{{ t("tools.taxfull.shareHalf") }}</option>
          </select>
        </div>
        <div class="hy-field hy-field--plain">
          <label for="tf-infant-months">{{ t("tools.taxfull.infantMonths") }}</label>
          <input id="tf-infant-months" v-model="infantMonths" class="hy-input" type="number" min="0" max="12" step="1" />
        </div>
      </div>
      <div class="hy-form-row">
        <div class="hy-field hy-field--plain">
          <label for="tf-edu-months">{{ t("tools.taxfull.eduMonths") }}</label>
          <input id="tf-edu-months" v-model="eduMonths" class="hy-input" type="number" min="0" max="12" step="1" />
        </div>
        <div class="hy-field hy-field--plain">
          <label for="tf-certificates">{{ t("tools.taxfull.certificates") }}</label>
          <input id="tf-certificates" v-model="certificates" class="hy-input" type="number" min="0" max="3" step="1" />
        </div>
        <div class="hy-field hy-field--plain">
          <label for="tf-medical">{{ t("tools.taxfull.medical") }}</label>
          <input id="tf-medical" v-model="medical" class="hy-input" type="number" min="0" step="1000" inputmode="decimal" />
        </div>
      </div>
      <div class="hy-form-row">
        <div class="hy-field hy-field--plain">
          <label for="tf-housing">{{ t("tools.taxfull.housing") }}</label>
          <select id="tf-housing" v-model="housing" class="hy-select">
            <option value="none">{{ t("tools.taxfull.houseNone") }}</option>
            <option value="loan">{{ t("tools.taxfull.houseLoan") }}</option>
            <option value="rent1500">{{ t("tools.taxfull.house1500") }}</option>
            <option value="rent1100">{{ t("tools.taxfull.house1100") }}</option>
            <option value="rent800">{{ t("tools.taxfull.house800") }}</option>
          </select>
        </div>
        <div class="hy-field hy-field--plain">
          <label for="tf-housing-months">{{ t("tools.taxfull.housingMonths") }}</label>
          <input id="tf-housing-months" v-model="housingMonths" class="hy-input" type="number" min="0" max="12" step="1" />
        </div>
      </div>
      <div class="hy-form-row">
        <div class="hy-field hy-field--plain">
          <label for="tf-elder-monthly">{{ t("tools.taxfull.elderMonthly") }}</label>
          <input id="tf-elder-monthly" v-model="elderMonthly" class="hy-input" type="number" min="0" max="3000" step="100" inputmode="decimal" />
        </div>
        <div class="hy-field hy-field--plain">
          <label for="tf-elder-months">{{ t("tools.taxfull.elderMonths") }}</label>
          <input id="tf-elder-months" v-model="elderMonths" class="hy-input" type="number" min="0" max="12" step="1" />
        </div>
      </div>
    </section>

    <section class="hy-panel">
      <div class="hy-panel__head">
        <h2>{{ t("common.tool.output") }}</h2>
      </div>
      <p v-if="parsed.error" class="hy-error" role="alert">{{ parsed.error }}</p>
      <dl v-else-if="parsed.result" class="hy-kv">
        <dt>{{ t("tools.taxfull.special") }}</dt>
        <dd class="hy-code">{{ money(parsed.result.special) }}</dd>
        <dt>{{ t("tools.taxfull.taxable") }}</dt>
        <dd class="hy-code">{{ money(parsed.result.taxable) }}</dd>
        <dt>{{ t("tools.taxfull.tax") }}</dt>
        <dd class="hy-code">{{ money(parsed.result.tax) }}</dd>
        <dt>{{ t("tools.taxfull.rate") }}</dt>
        <dd class="hy-code">{{ Math.round(parsed.result.rate * 100) }}%</dd>
        <dt>{{ t("tools.taxfull.takeHome") }}</dt>
        <dd class="hy-code">{{ money(parsed.result.takeHome) }}</dd>
      </dl>
      <p v-else class="hy-note">—</p>
    </section>
  </div>
</template>
