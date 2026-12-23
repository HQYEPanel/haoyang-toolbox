<script setup lang="ts">
import { computed, ref } from "vue";
import { useI18n } from "vue-i18n";
import {
  calcGouzhishui,
  PURCHASE_TAX_PCT,
  VEHICLE_VAT_PCT,
  type GouzhishuiMode,
  type GouzhishuiResult,
} from "@haoyang/life-tools";

const { t } = useI18n();

const mode = ref<GouzhishuiMode>("incVat");
const price = ref("100000");

const parsed = computed<{ result: GouzhishuiResult | null; error: string }>(() => {
  try {
    const raw = String(price.value ?? "").trim();
    return { result: calcGouzhishui(raw === "" ? Number.NaN : Number(raw), mode.value), error: "" };
  } catch {
    return { result: null, error: t("tools.gouzhishui.invalid") };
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
      <p class="hy-note">{{ t("tools.gouzhishui.hint") }}</p>
      <div class="hy-seg">
        <button type="button" class="hy-btn" :class="{ 'hy-btn--active': mode === 'incVat' }" @click="mode = 'incVat'">
          {{ t("tools.gouzhishui.modeInc") }}
        </button>
        <button type="button" class="hy-btn" :class="{ 'hy-btn--active': mode === 'exVat' }" @click="mode = 'exVat'">
          {{ t("tools.gouzhishui.modeEx") }}
        </button>
      </div>
      <div class="hy-field hy-field--plain">
        <label for="gzs-price">{{ mode === "incVat" ? t("tools.gouzhishui.incPrice") : t("tools.gouzhishui.exPrice") }}</label>
        <input id="gzs-price" v-model="price" class="hy-input" type="number" min="0" step="1000" inputmode="decimal" />
      </div>
      <p class="hy-note">{{ t("tools.gouzhishui.note") }}</p>
    </section>

    <section class="hy-panel">
      <div class="hy-panel__head">
        <h2>{{ t("common.tool.output") }}</h2>
      </div>
      <p v-if="parsed.error" class="hy-error" role="alert">{{ parsed.error }}</p>
      <dl v-else-if="parsed.result" class="hy-kv">
        <dt>{{ t("tools.gouzhishui.taxable") }}</dt>
        <dd class="hy-code">{{ money(parsed.result.taxablePrice) }}</dd>
        <dt>{{ t("tools.gouzhishui.rate") }}</dt>
        <dd class="hy-code">{{ PURCHASE_TAX_PCT }}%</dd>
        <dt>{{ t("tools.gouzhishui.tax") }}</dt>
        <dd class="hy-code">{{ money(parsed.result.tax) }}</dd>
        <dt>{{ t("tools.gouzhishui.vatNote") }}</dt>
        <dd class="hy-code">{{ VEHICLE_VAT_PCT }}%</dd>
      </dl>
      <p v-else class="hy-note">—</p>
    </section>
  </div>
</template>
