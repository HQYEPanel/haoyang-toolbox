<script setup lang="ts">
import { computed, ref } from "vue";
import { useI18n } from "vue-i18n";
import {
  calcQishui,
  QISHUI_BANDS,
  type QishuiHomeType,
  type QishuiResult,
} from "@haoyang/life-tools";

const { t } = useI18n();

const price = ref("1500000");
const area = ref("89");
const home = ref<QishuiHomeType>("first");

function num(input: string | number): number {
  const raw = String(input ?? "").trim();
  return raw === "" ? Number.NaN : Number(raw);
}

const parsed = computed<{ result: QishuiResult | null; error: string }>(() => {
  try {
    return { result: calcQishui(num(price.value), num(area.value), home.value), error: "" };
  } catch {
    return { result: null, error: t("tools.qishui.invalid") };
  }
});

const bands = computed(() => QISHUI_BANDS.filter((b) => b.home === home.value));

function bandKey(id: string): string {
  return id.replace(/^first_|^second_/, "");
}

const money = (n: number) => n.toFixed(2);
</script>

<template>
  <div class="tool-grid">
    <section class="hy-panel">
      <div class="hy-panel__head">
        <h2>{{ t("common.tool.input") }}</h2>
      </div>
      <p class="hy-note">{{ t("tools.qishui.hint") }}</p>
      <div class="hy-seg">
        <button type="button" class="hy-btn" :class="{ 'hy-btn--active': home === 'first' }" @click="home = 'first'">
          {{ t("tools.qishui.homeFirst") }}
        </button>
        <button type="button" class="hy-btn" :class="{ 'hy-btn--active': home === 'second' }" @click="home = 'second'">
          {{ t("tools.qishui.homeSecond") }}
        </button>
      </div>
      <div class="hy-form-row">
        <div class="hy-field hy-field--plain">
          <label for="qishui-price">{{ t("tools.qishui.price") }}</label>
          <input id="qishui-price" v-model="price" class="hy-input" type="number" min="0" step="10000" inputmode="decimal" />
        </div>
        <div class="hy-field hy-field--plain">
          <label for="qishui-area">{{ t("tools.qishui.area") }}</label>
          <input id="qishui-area" v-model="area" class="hy-input" type="number" min="1" step="1" inputmode="decimal" />
        </div>
      </div>
      <table class="hy-table">
        <thead>
          <tr>
            <th>{{ t("tools.qishui.band") }}</th>
            <th>{{ t("tools.qishui.rate") }}</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="b in bands" :key="b.id">
            <td>{{ t(`tools.qishui.b.${bandKey(b.id)}`) }}</td>
            <td>{{ b.ratePct }}%</td>
          </tr>
        </tbody>
      </table>
      <p class="hy-note">{{ t("tools.qishui.tableNote") }}</p>
      <p class="hy-note">{{ t("tools.qishui.note") }}</p>
    </section>

    <section class="hy-panel">
      <div class="hy-panel__head">
        <h2>{{ t("common.tool.output") }}</h2>
      </div>
      <p v-if="parsed.error" class="hy-error" role="alert">{{ parsed.error }}</p>
      <dl v-else-if="parsed.result" class="hy-kv">
        <dt>{{ t("tools.qishui.rateUsed") }}</dt>
        <dd class="hy-code">{{ parsed.result.ratePct }}%</dd>
        <dt>{{ t("tools.qishui.tax") }}</dt>
        <dd class="hy-code">{{ money(parsed.result.tax) }}</dd>
      </dl>
      <p v-else class="hy-note">—</p>
    </section>
  </div>
</template>
