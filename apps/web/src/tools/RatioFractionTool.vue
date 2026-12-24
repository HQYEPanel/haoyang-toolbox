<script setup lang="ts">
import { computed, ref } from "vue";
import { useI18n } from "vue-i18n";
import {
  decimalToFraction,
  fractionToDecimal,
  parseRatio,
  simplifyFraction,
  splitByRatio,
  type RatioShare,
} from "@haoyang/life-tools";

const { t } = useI18n();

const TAB = ref<"ratio" | "fraction">("ratio");

const total = ref<string | number>(1000);
const ratioInput = ref("2:3:5");

const ratioResult = computed<{ shares: RatioShare[]; error: string }>(() => {
  const rawTotal = String(total.value ?? "").trim();
  const totalValue = Number(rawTotal);
  if (!rawTotal || !Number.isFinite(totalValue) || totalValue < 0) {
    return { shares: [], error: t("tools.ratio-fraction.totalError") };
  }
  try {
    const parts = parseRatio(ratioInput.value);
    return { shares: splitByRatio(totalValue, parts), error: "" };
  } catch {
    return { shares: [], error: t("tools.ratio-fraction.ratioError") };
  }
});

const numerator = ref<string | number>(6);
const denominator = ref<string | number>(8);

const fractionResult = computed<{ simplified: string; decimal: string; error: string }>(() => {
  const nText = String(numerator.value ?? "").trim();
  const dText = String(denominator.value ?? "").trim();
  const n = Number(nText);
  const d = Number(dText);
  if (!nText || !dText || !Number.isSafeInteger(n) || !Number.isSafeInteger(d) || d === 0) {
    return { simplified: "", decimal: "", error: t("tools.ratio-fraction.fracError") };
  }
  try {
    const reduced = simplifyFraction(n, d);
    return {
      simplified: `${reduced.numerator}/${reduced.denominator}`,
      decimal: fractionToDecimal(reduced.numerator, reduced.denominator),
      error: "",
    };
  } catch {
    return { simplified: "", decimal: "", error: t("tools.ratio-fraction.fracError") };
  }
});

const decimalInput = ref("0.125");

const decimalResult = computed<{ fraction: string; error: string }>(() => {
  try {
    const value = decimalToFraction(decimalInput.value);
    return { fraction: `${value.numerator}/${value.denominator}`, error: "" };
  } catch {
    return { fraction: "", error: t("tools.ratio-fraction.decError") };
  }
});
</script>

<template>
  <div class="tool-stack">
    <section class="hy-panel">
      <div class="hy-panel__head">
        <h2>{{ t("tools.ratio-fraction.title") }}</h2>
        <div class="hy-chips">
          <button
            id="rf-tab-ratio"
            type="button"
            class="hy-chip hy-chip--btn"
            :class="{ 'hy-chip--active': TAB === 'ratio' }"
            @click="TAB = 'ratio'"
          >
            {{ t("tools.ratio-fraction.tabs.ratio") }}
          </button>
          <button
            id="rf-tab-fraction"
            type="button"
            class="hy-chip hy-chip--btn"
            :class="{ 'hy-chip--active': TAB === 'fraction' }"
            @click="TAB = 'fraction'"
          >
            {{ t("tools.ratio-fraction.tabs.fraction") }}
          </button>
        </div>
      </div>
      <p class="hy-note">{{ t("tools.ratio-fraction.hint") }}</p>

      <template v-if="TAB === 'ratio'">
        <div class="hy-form-row">
          <div class="hy-field hy-field--plain">
            <label for="ratio-total">{{ t("tools.ratio-fraction.totalLabel") }}</label>
            <input
              id="ratio-total"
              v-model="total"
              class="hy-input"
              type="number"
              min="0"
              step="0.01"
              inputmode="decimal"
              :placeholder="t('tools.ratio-fraction.totalPlaceholder')"
            />
          </div>
          <div class="hy-field hy-field--plain">
            <label for="ratio-ratio">{{ t("tools.ratio-fraction.ratioLabel") }}</label>
            <input
              id="ratio-ratio"
              v-model="ratioInput"
              class="hy-input hy-result--mono"
              type="text"
              autocomplete="off"
              spellcheck="false"
              :placeholder="t('tools.ratio-fraction.ratioPlaceholder')"
            />
          </div>
        </div>
        <p class="hy-note">{{ t("tools.ratio-fraction.ratioHint") }}</p>
        <p v-if="ratioResult.error" id="ratio-error" class="hy-error" role="alert">{{ ratioResult.error }}</p>
        <div v-else id="ratio-result" class="rf-result">
          <table class="hy-table">
            <thead>
              <tr>
                <th scope="col">{{ t("tools.ratio-fraction.partCol") }}</th>
                <th scope="col">{{ t("tools.ratio-fraction.percentCol") }}</th>
                <th scope="col">{{ t("tools.ratio-fraction.shareCol") }}</th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="(item, index) in ratioResult.shares" :key="index">
                <td class="hy-code">{{ item.part }}</td>
                <td class="hy-code">{{ item.percent }}%</td>
                <td class="hy-code rf-share">{{ item.share }}</td>
              </tr>
            </tbody>
          </table>
        </div>
      </template>

      <template v-else>
        <div class="rf-section">
          <h3 class="rf-title">{{ t("tools.ratio-fraction.fracSectionTitle") }}</h3>
          <div class="hy-form-row">
            <div class="hy-field hy-field--plain">
              <label for="frac-num">{{ t("tools.ratio-fraction.numeratorLabel") }}</label>
              <input id="frac-num" v-model="numerator" class="hy-input" type="number" step="1" inputmode="numeric" />
            </div>
            <div class="hy-field hy-field--plain">
              <label for="frac-den">{{ t("tools.ratio-fraction.denominatorLabel") }}</label>
              <input id="frac-den" v-model="denominator" class="hy-input" type="number" step="1" inputmode="numeric" />
            </div>
          </div>
          <p v-if="fractionResult.error" id="frac-error" class="hy-error" role="alert">{{ fractionResult.error }}</p>
          <dl v-else class="hy-kv">
            <dt>{{ t("tools.ratio-fraction.simplifiedLabel") }}</dt>
            <dd id="frac-simplified" class="hy-code rf-value">{{ fractionResult.simplified }}</dd>
            <dt>{{ t("tools.ratio-fraction.decimalLabel") }}</dt>
            <dd id="frac-decimal" class="hy-code">{{ fractionResult.decimal }}</dd>
          </dl>
        </div>

        <div class="rf-section">
          <h3 class="rf-title">{{ t("tools.ratio-fraction.decimalSectionTitle") }}</h3>
          <div class="hy-field hy-field--plain">
            <label for="dec-input">{{ t("tools.ratio-fraction.decimalInputLabel") }}</label>
            <input
              id="dec-input"
              v-model="decimalInput"
              class="hy-input hy-result--mono"
              type="text"
              inputmode="decimal"
              autocomplete="off"
              :placeholder="t('tools.ratio-fraction.decimalPlaceholder')"
            />
          </div>
          <p v-if="decimalResult.error" id="dec-error" class="hy-error" role="alert">{{ decimalResult.error }}</p>
          <dl v-else class="hy-kv">
            <dt>{{ t("tools.ratio-fraction.fractionLabel") }}</dt>
            <dd id="dec-fraction" class="hy-code rf-value">{{ decimalResult.fraction }}</dd>
          </dl>
        </div>
      </template>
      <p class="hy-note">{{ t("tools.ratio-fraction.note") }}</p>
    </section>
  </div>
</template>

<style scoped>
.rf-result {
  margin-top: 8px;
  max-width: 520px;
}
.rf-share {
  font-weight: 700;
}
.rf-section {
  margin-top: 14px;
}
.rf-title {
  margin: 0 0 6px;
  font-size: 15px;
}
.rf-value {
  font-size: 18px;
  font-weight: 700;
}
</style>
