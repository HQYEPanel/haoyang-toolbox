<script setup lang="ts">
import { computed, ref } from "vue";
import { useI18n } from "vue-i18n";
import { splitByParts, type SplitPartRow } from "@haoyang/life-tools";

const { t } = useI18n();

const amount = ref("3000");
const parts = ref("3:2:1");

function num(value: string | number): number {
  const raw = String(value ?? "").trim();
  return raw === "" ? Number.NaN : Number(raw);
}

const parsed = computed<{ result: SplitPartRow[] | null; error: string }>(() => {
  try {
    return { result: splitByParts(num(amount.value), parts.value), error: "" };
  } catch {
    return { result: null, error: t("tools.splitpct.invalid") };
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
      <p class="hy-note">{{ t("tools.splitpct.hint") }}</p>
      <div class="hy-form-row">
        <div class="hy-field hy-field--plain">
          <label for="splitpct-amount">{{ t("tools.splitpct.amount") }}</label>
          <input id="splitpct-amount" v-model="amount" class="hy-input" type="number" min="0" step="100" inputmode="decimal" />
        </div>
        <div class="hy-field hy-field--plain">
          <label for="splitpct-parts">{{ t("tools.splitpct.parts") }}</label>
          <input id="splitpct-parts" v-model="parts" class="hy-input" type="text" />
        </div>
      </div>
    </section>

    <section class="hy-panel">
      <div class="hy-panel__head">
        <h2>{{ t("common.tool.output") }}</h2>
      </div>
      <p v-if="parsed.error" class="hy-error" role="alert">{{ parsed.error }}</p>
      <dl v-else-if="parsed.result" class="hy-kv">
        <template v-for="row in parsed.result" :key="row.index">
          <dt>{{ t("tools.splitpct.share") }} {{ row.index }} ({{ row.part }})</dt>
          <dd class="hy-code">{{ money(row.share) }}</dd>
        </template>
      </dl>
      <p v-else class="hy-note">—</p>
    </section>
  </div>
</template>
