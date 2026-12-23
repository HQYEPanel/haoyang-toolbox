<script setup lang="ts">
import { computed, ref } from "vue";
import { useI18n } from "vue-i18n";
import {
  calcShiyongqi,
  SHIYONGQI_BRACKETS,
  type ShiyongqiResult,
} from "@haoyang/life-tools";

const { t } = useI18n();

const term = ref("24");
const openEnded = ref(false);

const parsed = computed<{ result: ShiyongqiResult | null; error: string }>(() => {
  try {
    const raw = String(term.value ?? "").trim();
    return {
      result: calcShiyongqi({
        termMonths: openEnded.value ? undefined : raw === "" ? Number.NaN : Number(raw),
        openEnded: openEnded.value,
      }),
      error: "",
    };
  } catch {
    return { result: null, error: t("tools.shiyongqi.invalid") };
  }
});

function probationText(months: number): string {
  return months === 0 ? t("tools.shiyongqi.none") : t("tools.shiyongqi.months", { n: months });
}
</script>

<template>
  <div class="tool-grid">
    <section class="hy-panel">
      <div class="hy-panel__head">
        <h2>{{ t("common.tool.input") }}</h2>
      </div>
      <p class="hy-note">{{ t("tools.shiyongqi.hint") }}</p>
      <label class="hy-check">
        <input v-model="openEnded" type="checkbox" />
        <span>{{ t("tools.shiyongqi.openEnded") }}</span>
      </label>
      <div v-if="!openEnded" class="hy-field hy-field--plain">
        <label for="syq-term">{{ t("tools.shiyongqi.term") }}</label>
        <input id="syq-term" v-model="term" class="hy-input" type="number" min="0" max="600" step="1" inputmode="decimal" />
      </div>
      <table class="hy-table">
        <thead>
          <tr>
            <th>{{ t("tools.shiyongqi.contract") }}</th>
            <th>{{ t("tools.shiyongqi.max") }}</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="b in SHIYONGQI_BRACKETS" :key="b.id">
            <td>{{ t(`tools.shiyongqi.b.${b.id}`) }}</td>
            <td>{{ probationText(b.maxProbationMonths) }}</td>
          </tr>
        </tbody>
      </table>
      <p class="hy-note">{{ t("tools.shiyongqi.note") }}</p>
    </section>

    <section class="hy-panel">
      <div class="hy-panel__head">
        <h2>{{ t("common.tool.output") }}</h2>
      </div>
      <p v-if="parsed.error" class="hy-error" role="alert">{{ parsed.error }}</p>
      <dl v-else-if="parsed.result" class="hy-kv">
        <dt>{{ t("tools.shiyongqi.result") }}</dt>
        <dd class="hy-code">{{ probationText(parsed.result.maxProbationMonths) }}</dd>
      </dl>
      <p v-else class="hy-note">—</p>
    </section>
  </div>
</template>
