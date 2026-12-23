<script setup lang="ts">
import { computed, ref } from "vue";
import { useI18n } from "vue-i18n";
import { unitPrice } from "@haoyang/life-tools";

const { t } = useI18n();

const priceA = ref("10");
const gramsA = ref("500");
const priceB = ref("15");
const gramsB = ref("600");

const result = computed(() => {
  try {
    const value = unitPrice({
      priceA: Number(priceA.value),
      gramsA: Number(gramsA.value),
      priceB: Number(priceB.value),
      gramsB: Number(gramsB.value),
    });
    return {
      ok: true as const,
      perA: value.per100A.toFixed(2),
      perB: value.per100B.toFixed(2),
      winner: value.winner === "a" ? t("tools.unitprice.pickA") : value.winner === "b" ? t("tools.unitprice.pickB") : t("tools.unitprice.same"),
    };
  } catch {
    return { ok: false as const };
  }
});
</script>

<template>
  <div class="tool-grid">
    <section class="hy-panel">
      <div class="hy-panel__head">
        <h2>{{ t("common.tool.input") }}</h2>
      </div>
      <p class="hy-note">{{ t("tools.unitprice.hint") }}</p>
      <div class="hy-form-row">
        <div class="hy-field hy-field--plain">
          <label for="unitprice-pa">{{ t("tools.unitprice.priceA") }}</label>
          <input id="unitprice-pa" v-model="priceA" class="hy-input" type="number" min="0.01" step="0.01" inputmode="decimal" />
        </div>
        <div class="hy-field hy-field--plain">
          <label for="unitprice-ga">{{ t("tools.unitprice.gramsA") }}</label>
          <input id="unitprice-ga" v-model="gramsA" class="hy-input" type="number" min="1" step="1" inputmode="decimal" />
        </div>
      </div>
      <div class="hy-form-row">
        <div class="hy-field hy-field--plain">
          <label for="unitprice-pb">{{ t("tools.unitprice.priceB") }}</label>
          <input id="unitprice-pb" v-model="priceB" class="hy-input" type="number" min="0.01" step="0.01" inputmode="decimal" />
        </div>
        <div class="hy-field hy-field--plain">
          <label for="unitprice-gb">{{ t("tools.unitprice.gramsB") }}</label>
          <input id="unitprice-gb" v-model="gramsB" class="hy-input" type="number" min="1" step="1" inputmode="decimal" />
        </div>
      </div>
      <p v-if="!result.ok" class="hy-error" role="alert">{{ t("tools.unitprice.invalid") }}</p>
    </section>

    <section class="hy-panel">
      <div class="hy-panel__head">
        <h2>{{ t("common.tool.output") }}</h2>
      </div>
      <dl v-if="result.ok" class="hy-kv">
        <dt>{{ t("tools.unitprice.perA") }}</dt>
        <dd class="hy-code">{{ result.perA }}</dd>
        <dt>{{ t("tools.unitprice.perB") }}</dt>
        <dd class="hy-code">{{ result.perB }}</dd>
        <dt>{{ t("tools.unitprice.winner") }}</dt>
        <dd>{{ result.winner }}</dd>
      </dl>
      <p v-else class="hy-note">—</p>
    </section>
  </div>
</template>
