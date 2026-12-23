<script setup lang="ts">
import { computed, ref } from "vue";
import { useI18n } from "vue-i18n";
import { calcTip } from "@haoyang/life-tools";

const { t } = useI18n();

const bill = ref("100");
const percent = ref("10");
const people = ref("1");

const result = computed(() => {
  try {
    const value = calcTip({ bill: Number(bill.value), percent: Number(percent.value), people: Number(people.value) });
    return {
      ok: true as const,
      tip: value.tip.toFixed(2),
      total: value.total.toFixed(2),
      each: value.each.toFixed(2),
    };
  } catch {
    return { ok: false as const, error: t("tools.tip.invalid") };
  }
});
</script>

<template>
  <div class="tool-grid">
    <section class="hy-panel">
      <div class="hy-panel__head">
        <h2>{{ t("common.tool.input") }}</h2>
      </div>
      <p class="hy-note">{{ t("tools.tip.hint") }}</p>
      <div class="hy-form-row">
        <div class="hy-field hy-field--plain">
          <label for="tip-bill">{{ t("tools.tip.bill") }}</label>
          <input id="tip-bill" v-model="bill" class="hy-input" type="number" min="0.01" step="0.01" inputmode="decimal" />
        </div>
        <div class="hy-field hy-field--plain">
          <label for="tip-percent">{{ t("tools.tip.percent") }}</label>
          <input id="tip-percent" v-model="percent" class="hy-input" type="number" min="0" max="100" step="1" inputmode="decimal" />
        </div>
        <div class="hy-field hy-field--plain">
          <label for="tip-people">{{ t("tools.tip.people") }}</label>
          <input id="tip-people" v-model="people" class="hy-input" type="number" min="1" max="50" step="1" />
        </div>
      </div>
      <p v-if="!result.ok" class="hy-error" role="alert">{{ result.error }}</p>
    </section>

    <section class="hy-panel">
      <div class="hy-panel__head">
        <h2>{{ t("common.tool.output") }}</h2>
      </div>
      <dl v-if="result.ok" class="hy-kv">
        <dt>{{ t("tools.tip.tip") }}</dt>
        <dd class="hy-code">{{ result.tip }}</dd>
        <dt>{{ t("tools.tip.total") }}</dt>
        <dd class="hy-code">{{ result.total }}</dd>
        <dt>{{ t("tools.tip.each") }}</dt>
        <dd class="hy-code">{{ result.each }}</dd>
      </dl>
      <p v-else class="hy-note">—</p>
    </section>
  </div>
</template>
