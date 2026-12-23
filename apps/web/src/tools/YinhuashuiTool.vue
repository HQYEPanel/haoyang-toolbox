<script setup lang="ts">
import { computed, ref } from "vue";
import { useI18n } from "vue-i18n";
import {
  calcYinhuashui,
  YINHUASHUI_ITEMS,
  type YinhuashuiItemId,
  type YinhuashuiResult,
} from "@haoyang/life-tools";

const { t } = useI18n();

const itemId = ref<YinhuashuiItemId>("sale");
const amount = ref("100000");

const parsed = computed<{ result: YinhuashuiResult | null; error: string }>(() => {
  try {
    const raw = String(amount.value ?? "").trim();
    return { result: calcYinhuashui(raw === "" ? Number.NaN : Number(raw), itemId.value), error: "" };
  } catch {
    return { result: null, error: t("tools.yinhuashui.invalid") };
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
      <p class="hy-note">{{ t("tools.yinhuashui.hint") }}</p>
      <div class="hy-form-row">
        <div class="hy-field hy-field--plain">
          <label for="yhs-item">{{ t("tools.yinhuashui.item") }}</label>
          <select id="yhs-item" v-model="itemId" class="hy-select">
            <option v-for="item in YINHUASHUI_ITEMS" :key="item.id" :value="item.id">
              {{ t(`tools.yinhuashui.i.${item.id}`) }}（{{ item.ratePct }}%）
            </option>
          </select>
        </div>
        <div class="hy-field hy-field--plain">
          <label for="yhs-amount">{{ t("tools.yinhuashui.amount") }}</label>
          <input id="yhs-amount" v-model="amount" class="hy-input" type="number" min="0" step="10000" inputmode="decimal" />
        </div>
      </div>
      <div class="hy-note">
        <div style="margin-bottom: 6px; font-weight: 600">{{ t("tools.yinhuashui.rates") }}</div>
        <ul style="margin: 0; padding-left: 18px; list-style: disc">
          <li v-for="item in YINHUASHUI_ITEMS" :key="item.id">
            {{ t(`tools.yinhuashui.i.${item.id}`) }} → {{ item.ratePct }}%
          </li>
        </ul>
      </div>
      <p class="hy-note">{{ t("tools.yinhuashui.note") }}</p>
    </section>

    <section class="hy-panel">
      <div class="hy-panel__head">
        <h2>{{ t("common.tool.output") }}</h2>
      </div>
      <p v-if="parsed.error" class="hy-error" role="alert">{{ parsed.error }}</p>
      <dl v-else-if="parsed.result" class="hy-kv">
        <dt>{{ t("tools.yinhuashui.amount") }}</dt>
        <dd class="hy-code">{{ money(parsed.result.amount) }}</dd>
        <dt>{{ t("tools.yinhuashui.rate") }}</dt>
        <dd class="hy-code">{{ parsed.result.ratePct }}%</dd>
        <dt>{{ t("tools.yinhuashui.tax") }}</dt>
        <dd class="hy-code">{{ money(parsed.result.tax) }}</dd>
      </dl>
      <p v-else class="hy-note">—</p>
    </section>
  </div>
</template>
