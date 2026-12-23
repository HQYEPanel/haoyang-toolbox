<script setup lang="ts">
import { computed, ref } from "vue";
import { useI18n } from "vue-i18n";
import { BYTE_UNITS, convertBytes, type ByteUnit } from "@haoyang/file-tools";

const { t } = useI18n();

// type="number" 的 v-model 会被 Vue 自动转成数字，因此这里同时接受 number 与 string
const amount = ref<string | number>(1);
const unit = ref<ByteUnit>("MB");

const result = computed(() => {
  const raw = String(amount.value ?? "").trim();
  if (raw === "") return null;
  return convertBytes(Number(raw), unit.value);
});

function format(value: number): string {
  return value.toLocaleString(undefined, { maximumFractionDigits: 6 });
}
</script>

<template>
  <div class="tool-grid">
    <section class="hy-panel">
      <div class="hy-panel__head">
        <h2>{{ t("common.tool.input") }}</h2>
      </div>
      <div class="hy-form-row">
        <div class="hy-field">
          <label for="bytes-amount">{{ t("tools.bytes.amount") }}</label>
          <input
            id="bytes-amount"
            v-model="amount"
            class="hy-input"
            type="number"
            min="0"
            step="any"
            inputmode="decimal"
          />
        </div>
        <div class="hy-field hy-field--plain">
          <label for="bytes-unit">{{ t("tools.bytes.unit") }}</label>
          <select id="bytes-unit" v-model="unit" class="hy-select">
            <option v-for="item in BYTE_UNITS" :key="item" :value="item">{{ item }}</option>
          </select>
        </div>
      </div>
      <p class="hy-note">{{ t("tools.bytes.description") }}</p>
    </section>

    <section class="hy-panel">
      <div class="hy-panel__head">
        <h2>{{ t("common.tool.output") }}</h2>
      </div>
      <div class="hy-stats">
        <div v-for="item in BYTE_UNITS" :key="item" class="hy-stat">
          <span class="hy-stat__value">{{ result ? format(result[item]) : "—" }}</span>
          <span class="hy-stat__label">{{ item }}</span>
        </div>
      </div>
    </section>
  </div>
</template>
