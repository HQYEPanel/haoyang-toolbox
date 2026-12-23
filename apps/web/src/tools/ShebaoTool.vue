<script setup lang="ts">
import { computed, reactive, ref } from "vue";
import { useI18n } from "vue-i18n";
import { calcShebao, SHEBAO_DEFAULT_RATES, type ShebaoItemId } from "@haoyang/life-tools";

const { t } = useI18n();

const base = ref("10000");
const rates = reactive(
  SHEBAO_DEFAULT_RATES.map((item) => ({ id: item.id as ShebaoItemId, unitPct: item.unitPct, personalPct: item.personalPct })),
);

const result = computed(() => {
  try {
    const value = calcShebao(
      Number(base.value),
      rates.map((item) => ({ id: item.id, unitPct: Number(item.unitPct), personalPct: Number(item.personalPct) })),
    );
    return { ok: true as const, ...value };
  } catch {
    return { ok: false as const, error: t("tools.shebao.invalid") };
  }
});
</script>

<template>
  <div class="tool-grid">
    <section class="hy-panel">
      <div class="hy-panel__head">
        <h2>{{ t("common.tool.input") }}</h2>
      </div>
      <p class="hy-note">{{ t("tools.shebao.hint") }}</p>
      <div class="hy-field hy-field--plain">
        <label for="shebao-base">{{ t("tools.shebao.base") }}</label>
        <input id="shebao-base" v-model="base" class="hy-input" type="number" min="0" step="100" inputmode="decimal" />
      </div>
      <p class="hy-note">{{ t("tools.shebao.defaultsNote") }}</p>
      <table class="hy-table">
        <thead>
          <tr>
            <th>{{ t("tools.shebao.item") }}</th>
            <th>{{ t("tools.shebao.unitRate") }}</th>
            <th>{{ t("tools.shebao.personalRate") }}</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="item in rates" :key="item.id">
            <td>{{ t(`tools.shebao.i.${item.id}`) }}</td>
            <td>
              <input v-model.number="item.unitPct" class="hy-input" type="number" min="0" max="40" step="0.1" :aria-label="`${t(`tools.shebao.i.${item.id}`)} ${t('tools.shebao.unitRate')}`" />
            </td>
            <td>
              <input v-model.number="item.personalPct" class="hy-input" type="number" min="0" max="40" step="0.1" :aria-label="`${t(`tools.shebao.i.${item.id}`)} ${t('tools.shebao.personalRate')}`" />
            </td>
          </tr>
        </tbody>
      </table>
      <p class="hy-note">{{ t("tools.shebao.note") }}</p>
      <p v-if="!result.ok" class="hy-error" role="alert">{{ result.error }}</p>
    </section>

    <section class="hy-panel">
      <div class="hy-panel__head">
        <h2>{{ t("common.tool.output") }}</h2>
      </div>
      <template v-if="result.ok">
        <table class="hy-table">
          <thead>
            <tr>
              <th>{{ t("tools.shebao.item") }}</th>
              <th>{{ t("tools.shebao.unitAmt") }}</th>
              <th>{{ t("tools.shebao.personalAmt") }}</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="line in result.lines" :key="line.id">
              <td>{{ t(`tools.shebao.i.${line.id}`) }}</td>
              <td class="hy-code">{{ line.unitAmount.toFixed(2) }}</td>
              <td class="hy-code">{{ line.personalAmount.toFixed(2) }}</td>
            </tr>
          </tbody>
        </table>
        <dl class="hy-kv">
          <dt>{{ t("tools.shebao.personalTotal") }}</dt>
          <dd class="hy-code">{{ result.personalTotal.toFixed(2) }}</dd>
          <dt>{{ t("tools.shebao.unitTotal") }}</dt>
          <dd class="hy-code">{{ result.unitTotal.toFixed(2) }}</dd>
          <dt>{{ t("tools.shebao.grandTotal") }}</dt>
          <dd class="hy-code">{{ result.grandTotal.toFixed(2) }}</dd>
        </dl>
      </template>
      <p v-else class="hy-note">—</p>
    </section>
  </div>
</template>
