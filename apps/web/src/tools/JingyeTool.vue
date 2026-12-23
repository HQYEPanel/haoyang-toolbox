<script setup lang="ts">
import { computed, ref } from "vue";
import { useI18n } from "vue-i18n";
import { calcJingye, JINGYE_DEFAULT_RATIO_PCT, type JingyeResult } from "@haoyang/life-tools";

const { t } = useI18n();

const wage = ref("15000");
const months = ref("24");
const ratio = ref(String(JINGYE_DEFAULT_RATIO_PCT));

function num(input: string | number): number {
  const raw = String(input ?? "").trim();
  return raw === "" ? Number.NaN : Number(raw);
}

const parsed = computed<{ result: JingyeResult | null; error: string }>(() => {
  try {
    return { result: calcJingye(num(wage.value), num(months.value), num(ratio.value)), error: "" };
  } catch {
    return { result: null, error: t("tools.jingye.invalid") };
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
      <p class="hy-note">{{ t("tools.jingye.hint") }}</p>
      <div class="hy-form-row">
        <div class="hy-field hy-field--plain">
          <label for="jy-wage">{{ t("tools.jingye.wage") }}</label>
          <input id="jy-wage" v-model="wage" class="hy-input" type="number" min="0" step="500" inputmode="decimal" />
        </div>
        <div class="hy-field hy-field--plain">
          <label for="jy-months">{{ t("tools.jingye.months") }}</label>
          <input id="jy-months" v-model="months" class="hy-input" type="number" min="0" max="120" step="1" inputmode="decimal" />
        </div>
        <div class="hy-field hy-field--plain">
          <label for="jy-ratio">{{ t("tools.jingye.ratio") }}</label>
          <input id="jy-ratio" v-model="ratio" class="hy-input" type="number" min="0" max="100" step="1" inputmode="decimal" />
        </div>
      </div>
      <p class="hy-note">{{ t("tools.jingye.ratioNote") }}</p>
      <p class="hy-note">{{ t("tools.jingye.note") }}</p>
    </section>

    <section class="hy-panel">
      <div class="hy-panel__head">
        <h2>{{ t("common.tool.output") }}</h2>
      </div>
      <p v-if="parsed.error" class="hy-error" role="alert">{{ parsed.error }}</p>
      <dl v-else-if="parsed.result" class="hy-kv">
        <dt>{{ t("tools.jingye.monthly") }}</dt>
        <dd class="hy-code">{{ money(parsed.result.monthlyComp) }}</dd>
        <dt>{{ t("tools.jingye.total") }}</dt>
        <dd class="hy-code">{{ money(parsed.result.totalComp) }}</dd>
      </dl>
      <p v-else class="hy-note">—</p>
    </section>
  </div>
</template>
