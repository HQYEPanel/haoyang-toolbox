<script setup lang="ts">
import { computed, ref } from "vue";
import { useI18n } from "vue-i18n";
import { calcCourtFee, COURT_FEE_BRACKETS, type CourtFeeResult } from "@haoyang/life-tools";

const { t } = useI18n();

const claim = ref("100000");

const parsed = computed<{ result: CourtFeeResult | null; error: string }>(() => {
  try {
    const raw = String(claim.value ?? "").trim();
    return { result: calcCourtFee(raw === "" ? Number.NaN : Number(raw)), error: "" };
  } catch {
    return { result: null, error: t("tools.courtfee.invalid") };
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
      <p class="hy-note">{{ t("tools.courtfee.hint") }}</p>
      <div class="hy-field hy-field--plain">
        <label for="court-claim">{{ t("tools.courtfee.claim") }}</label>
        <input id="court-claim" v-model="claim" class="hy-input" type="number" min="0" step="10000" inputmode="decimal" />
      </div>
      <div class="hy-note">
        <div style="margin-bottom: 6px; font-weight: 600">{{ t("tools.courtfee.brackets") }}</div>
        <ul style="margin: 0; padding-left: 18px; list-style: disc">
          <li v-for="b in COURT_FEE_BRACKETS" :key="b.id">{{ t(`tools.courtfee.b.${b.id}`) }}</li>
        </ul>
      </div>
      <p class="hy-note">{{ t("tools.courtfee.note") }}</p>
    </section>

    <section class="hy-panel">
      <div class="hy-panel__head">
        <h2>{{ t("common.tool.output") }}</h2>
      </div>
      <p v-if="parsed.error" class="hy-error" role="alert">{{ parsed.error }}</p>
      <dl v-else-if="parsed.result" class="hy-kv">
        <dt>{{ t("tools.courtfee.claim") }}</dt>
        <dd class="hy-code">{{ money(parsed.result.claim) }}</dd>
        <dt>{{ t("tools.courtfee.fee") }}</dt>
        <dd class="hy-code">{{ money(parsed.result.fee) }}</dd>
        <dt>{{ t("tools.courtfee.bracket") }}</dt>
        <dd class="hy-code">{{ t(`tools.courtfee.b.${parsed.result.bracketId}`) }}</dd>
      </dl>
      <p v-else class="hy-note">—</p>
    </section>
  </div>
</template>
