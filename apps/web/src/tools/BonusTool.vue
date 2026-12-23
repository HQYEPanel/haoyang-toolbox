<script setup lang="ts">
import { computed, ref } from "vue";
import { useI18n } from "vue-i18n";
import { bonusTax, type BonusTaxResult } from "@haoyang/life-tools";

const { t } = useI18n();

const amount = ref("36000");

const parsed = computed<{ result: BonusTaxResult | null; error: string }>(() => {
  try {
    const raw = String(amount.value ?? "").trim();
    return { result: bonusTax(raw === "" ? Number.NaN : Number(raw)), error: "" };
  } catch {
    return { result: null, error: t("tools.bonus.invalid") };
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
      <p class="hy-note">{{ t("tools.bonus.hint") }}</p>
      <div class="hy-field hy-field--plain">
        <label for="bonus-amount">{{ t("tools.bonus.amount") }}</label>
        <input id="bonus-amount" v-model="amount" class="hy-input" type="number" min="0" step="1000" inputmode="decimal" />
      </div>
    </section>

    <section class="hy-panel">
      <div class="hy-panel__head">
        <h2>{{ t("common.tool.output") }}</h2>
      </div>
      <p v-if="parsed.error" class="hy-error" role="alert">{{ parsed.error }}</p>
      <dl v-else-if="parsed.result" class="hy-kv">
        <dt>{{ t("tools.bonus.tax") }}</dt>
        <dd class="hy-code">{{ money(parsed.result.tax) }}</dd>
        <dt>{{ t("tools.bonus.after") }}</dt>
        <dd class="hy-code">{{ money(parsed.result.after) }}</dd>
        <dt>{{ t("tools.bonus.rate") }}</dt>
        <dd class="hy-code">{{ Math.round(parsed.result.rate * 100) }}%</dd>
      </dl>
      <p v-else class="hy-note">—</p>
    </section>
  </div>
</template>
