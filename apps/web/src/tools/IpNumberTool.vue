<script setup lang="ts">
import { ref } from "vue";
import { useI18n } from "vue-i18n";
import { formatIpv4, parseIpv4 } from "@haoyang/net-tools";

const { t } = useI18n();

const ip = ref("8.8.8.8");
const num = ref("134744072");
const error = ref("");

function toNumber(): void {
  try {
    num.value = String(parseIpv4(ip.value));
    error.value = "";
  } catch {
    error.value = t("tools.ipnum.invalid");
  }
}

function toIp(): void {
  const raw = num.value.trim();
  const value = Number(raw);
  if (raw === "" || !Number.isInteger(value) || value < 0 || value > 4294967295) {
    error.value = t("tools.ipnum.invalid");
    return;
  }
  ip.value = formatIpv4(value >>> 0);
  error.value = "";
}
</script>

<template>
  <div class="tool-stack">
    <section class="hy-panel">
      <div class="hy-panel__head">
        <h2>{{ t("common.tool.input") }}</h2>
      </div>
      <div class="hy-form-row">
        <div class="hy-field">
          <label for="ipnum-ip">{{ t("tools.ipnum.ip") }}</label>
          <input
            id="ipnum-ip"
            v-model="ip"
            class="hy-input"
            style="font-family: var(--hy-mono)"
            type="text"
            autocomplete="off"
            spellcheck="false"
          />
        </div>
        <div class="hy-field">
          <label for="ipnum-num">{{ t("tools.ipnum.number") }}</label>
          <input
            id="ipnum-num"
            v-model="num"
            class="hy-input"
            style="font-family: var(--hy-mono)"
            type="text"
            inputmode="numeric"
            autocomplete="off"
            spellcheck="false"
          />
        </div>
      </div>
      <div class="hy-seg">
        <button type="button" class="hy-btn hy-btn--primary" @click="toNumber">
          {{ t("tools.ipnum.toNum") }}
        </button>
        <button type="button" class="hy-btn" @click="toIp">
          {{ t("tools.ipnum.toIp") }}
        </button>
      </div>
      <p v-if="error" class="hy-error" role="alert">{{ error }}</p>
    </section>
  </div>
</template>
