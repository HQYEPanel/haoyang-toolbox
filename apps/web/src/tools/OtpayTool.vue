<script setup lang="ts">
import { computed, ref } from "vue";
import { useI18n } from "vue-i18n";
import { calcOvertime, type OvertimeResult } from "@haoyang/life-tools";

const { t } = useI18n();

const monthly = ref("8000");
const weekday = ref("10");
const rest = ref("8");
const holiday = ref("0");

function num(value: string | number): number {
  const raw = String(value ?? "").trim();
  return raw === "" ? Number.NaN : Number(raw);
}

const parsed = computed<{ result: OvertimeResult | null; error: string }>(() => {
  try {
    return {
      result: calcOvertime({
        monthly: num(monthly.value),
        weekdayHours: num(weekday.value),
        restHours: num(rest.value),
        holidayHours: num(holiday.value),
      }),
      error: "",
    };
  } catch {
    return { result: null, error: t("tools.otpay.invalid") };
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
      <p class="hy-note">{{ t("tools.otpay.hint") }}</p>
      <div class="hy-form-row">
        <div class="hy-field hy-field--plain">
          <label for="otpay-monthly">{{ t("tools.otpay.monthly") }}</label>
          <input id="otpay-monthly" v-model="monthly" class="hy-input" type="number" min="0" step="100" inputmode="decimal" />
        </div>
        <div class="hy-field hy-field--plain">
          <label for="otpay-weekday">{{ t("tools.otpay.weekday") }}</label>
          <input id="otpay-weekday" v-model="weekday" class="hy-input" type="number" min="0" step="1" inputmode="decimal" />
        </div>
        <div class="hy-field hy-field--plain">
          <label for="otpay-rest">{{ t("tools.otpay.rest") }}</label>
          <input id="otpay-rest" v-model="rest" class="hy-input" type="number" min="0" step="1" inputmode="decimal" />
        </div>
        <div class="hy-field hy-field--plain">
          <label for="otpay-holiday">{{ t("tools.otpay.holiday") }}</label>
          <input id="otpay-holiday" v-model="holiday" class="hy-input" type="number" min="0" step="1" inputmode="decimal" />
        </div>
      </div>
    </section>

    <section class="hy-panel">
      <div class="hy-panel__head">
        <h2>{{ t("common.tool.output") }}</h2>
      </div>
      <p v-if="parsed.error" class="hy-error" role="alert">{{ parsed.error }}</p>
      <dl v-else-if="parsed.result" class="hy-kv">
        <dt>{{ t("tools.otpay.hourly") }}</dt>
        <dd class="hy-code">{{ money(parsed.result.hourly) }}</dd>
        <dt>{{ t("tools.otpay.weekdayPay") }}</dt>
        <dd class="hy-code">{{ money(parsed.result.weekdayPay) }}</dd>
        <dt>{{ t("tools.otpay.restPay") }}</dt>
        <dd class="hy-code">{{ money(parsed.result.restPay) }}</dd>
        <dt>{{ t("tools.otpay.holidayPay") }}</dt>
        <dd class="hy-code">{{ money(parsed.result.holidayPay) }}</dd>
        <dt>{{ t("tools.otpay.total") }}</dt>
        <dd class="hy-code">{{ money(parsed.result.total) }}</dd>
      </dl>
      <p v-else class="hy-note">—</p>
    </section>
  </div>
</template>
