<script setup lang="ts">
import { computed, ref } from "vue";
import { useI18n } from "vue-i18n";
import {
  calcYanglao,
  YANGLAO_PAYOUT_MONTHS,
  type YanglaoResult,
} from "@haoyang/life-tools";

const { t } = useI18n();

const years = ref("30");
const indexed = ref("8000");
const avg = ref("10000");
const balance = ref("120000");
const age = ref("60");
const customMonths = ref("");

function num(input: string | number): number {
  const raw = String(input ?? "").trim();
  return raw === "" ? Number.NaN : Number(raw);
}

function optional(input: string | number): number | undefined {
  const raw = String(input ?? "").trim();
  return raw === "" ? undefined : Number(raw);
}

const parsed = computed<{ result: YanglaoResult | null; error: string }>(() => {
  try {
    return {
      result: calcYanglao({
        years: num(years.value),
        indexedWage: num(indexed.value),
        avgWage: optional(avg.value),
        accountBalance: num(balance.value),
        retireAge: num(age.value),
        payoutMonths: optional(customMonths.value),
      }),
      error: "",
    };
  } catch {
    return { result: null, error: t("tools.yanglao.invalid") };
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
      <p class="hy-note"><strong>{{ t("tools.yanglao.disclaimer") }}</strong></p>
      <p class="hy-note">{{ t("tools.yanglao.hint") }}</p>
      <div class="hy-form-row">
        <div class="hy-field hy-field--plain">
          <label for="yl-years">{{ t("tools.yanglao.years") }}</label>
          <input id="yl-years" v-model="years" class="hy-input" type="number" min="0" max="60" step="1" inputmode="decimal" />
        </div>
        <div class="hy-field hy-field--plain">
          <label for="yl-indexed">{{ t("tools.yanglao.indexed") }}</label>
          <input id="yl-indexed" v-model="indexed" class="hy-input" type="number" min="0" step="500" inputmode="decimal" />
        </div>
        <div class="hy-field hy-field--plain">
          <label for="yl-avg">{{ t("tools.yanglao.avg") }}</label>
          <input id="yl-avg" v-model="avg" class="hy-input" type="number" min="0" step="500" inputmode="decimal" />
        </div>
        <div class="hy-field hy-field--plain">
          <label for="yl-balance">{{ t("tools.yanglao.balance") }}</label>
          <input id="yl-balance" v-model="balance" class="hy-input" type="number" min="0" step="5000" inputmode="decimal" />
        </div>
        <div class="hy-field hy-field--plain">
          <label for="yl-age">{{ t("tools.yanglao.age") }}</label>
          <select id="yl-age" v-model="age" class="hy-select">
            <option v-for="row in YANGLAO_PAYOUT_MONTHS" :key="row.age" :value="String(row.age)">
              {{ t("tools.yanglao.ageOpt", { age: row.age, n: row.months }) }}
            </option>
          </select>
        </div>
        <div class="hy-field hy-field--plain">
          <label for="yl-custom-months">{{ t("tools.yanglao.customMonths") }}</label>
          <input
            id="yl-custom-months"
            v-model="customMonths"
            class="hy-input"
            type="number"
            min="1"
            max="400"
            step="1"
            :placeholder="t('tools.yanglao.customMonthsPh')"
          />
        </div>
      </div>
      <p class="hy-note">{{ t("tools.yanglao.formula") }}</p>
      <p class="hy-note">{{ t("tools.yanglao.note") }}</p>
    </section>

    <section class="hy-panel">
      <div class="hy-panel__head">
        <h2>{{ t("common.tool.output") }}</h2>
      </div>
      <p v-if="parsed.error" class="hy-error" role="alert">{{ parsed.error }}</p>
      <dl v-else-if="parsed.result" class="hy-kv">
        <dt>{{ t("tools.yanglao.payoutMonths") }}</dt>
        <dd class="hy-code">{{ parsed.result.payoutMonths }}</dd>
        <dt>{{ t("tools.yanglao.basic") }}</dt>
        <dd class="hy-code">{{ money(parsed.result.basicMonthly) }}</dd>
        <dt>{{ t("tools.yanglao.account") }}</dt>
        <dd class="hy-code">{{ money(parsed.result.accountMonthly) }}</dd>
        <dt>{{ t("tools.yanglao.total") }}</dt>
        <dd class="hy-code">{{ money(parsed.result.totalMonthly) }}</dd>
      </dl>
      <p v-else class="hy-note">—</p>
    </section>
  </div>
</template>
