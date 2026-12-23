<script setup lang="ts">
import { computed, ref } from "vue";
import { useI18n } from "vue-i18n";
import { lunarToSolarIso, solarToLunarDetail, type LunarDetail } from "@haoyang/culture-tools";

const { t } = useI18n();

function pad2(n: number): string {
  return String(n).padStart(2, "0");
}

function todayIso(): string {
  const now = new Date();
  return `${now.getFullYear()}-${pad2(now.getMonth() + 1)}-${pad2(now.getDate())}`;
}

const solar = ref(todayIso());
const fromSolar = computed<{ ok: true; data: LunarDetail } | { ok: false; error: string }>(() => {
  if (solar.value === "") return { ok: false, error: t("tools.lunar-convert.invalid") };
  try {
    return { ok: true, data: solarToLunarDetail(solar.value) };
  } catch {
    return { ok: false, error: t("tools.lunar-convert.invalid") };
  }
});

const year = ref("2026");
const month = ref("1");
const day = ref("1");
const leap = ref(false);

const fromLunar = computed<{ ok: true; iso: string } | { ok: false; error: string }>(() => {
  try {
    return {
      ok: true,
      iso: lunarToSolarIso(Number(year.value), Number(month.value), Number(day.value), leap.value),
    };
  } catch {
    return { ok: false, error: t("tools.lunar-convert.missing") };
  }
});
</script>

<template>
  <div class="tool-stack">
    <p class="hy-note">{{ t("tools.lunar-convert.hint") }}</p>

    <section class="hy-panel">
      <div class="hy-panel__head">
        <h2>{{ t("tools.lunar-convert.solarToLunar") }}</h2>
      </div>
      <div class="hy-field hy-field--plain" style="max-width: 260px">
        <label for="lunar-solar">{{ t("tools.lunar-convert.solar") }}</label>
        <input id="lunar-solar" v-model="solar" class="hy-input" type="date" />
      </div>

      <template v-if="fromSolar.ok">
        <p class="hy-result-primary">
          {{ fromSolar.data.leap ? t("tools.lunar-convert.leap") : ""
          }}{{ fromSolar.data.monthName }}{{ fromSolar.data.dayName }}
        </p>
        <dl class="hy-kv">
          <dt>{{ t("tools.lunar-convert.ganzhi") }}</dt>
          <dd>
            {{ fromSolar.data.ganZhiYear }} / {{ fromSolar.data.ganZhiMonth }} /
            {{ fromSolar.data.ganZhiDay }}
          </dd>
          <dt>{{ t("tools.lunar-convert.shengXiao") }}</dt>
          <dd>{{ fromSolar.data.shengXiao }}</dd>
          <dt>{{ t("tools.lunar-convert.jieQi") }}</dt>
          <dd>{{ fromSolar.data.jieQi || "—" }}</dd>
          <dt>{{ t("tools.lunar-convert.full") }}</dt>
          <dd>{{ fromSolar.data.lunarText }}</dd>
        </dl>
      </template>
      <p v-else class="hy-error" role="alert">{{ fromSolar.error }}</p>
    </section>

    <section class="hy-panel">
      <div class="hy-panel__head">
        <h2>{{ t("tools.lunar-convert.lunarToSolar") }}</h2>
      </div>
      <div class="hy-form-row">
        <div class="hy-field">
          <label for="lunar-year">{{ t("tools.lunar-convert.year") }}</label>
          <input
            id="lunar-year"
            v-model="year"
            class="hy-input"
            type="text"
            inputmode="numeric"
            spellcheck="false"
          />
        </div>
        <div class="hy-field">
          <label for="lunar-month">{{ t("tools.lunar-convert.month") }}</label>
          <input
            id="lunar-month"
            v-model="month"
            class="hy-input"
            type="text"
            inputmode="numeric"
            spellcheck="false"
          />
        </div>
        <div class="hy-field">
          <label for="lunar-day">{{ t("tools.lunar-convert.day") }}</label>
          <input
            id="lunar-day"
            v-model="day"
            class="hy-input"
            type="text"
            inputmode="numeric"
            spellcheck="false"
          />
        </div>
        <div class="hy-field hy-field--plain">
          <span class="hy-note">{{ t("tools.lunar-convert.leapMonth") }}</span>
          <label class="hy-option">
            <input v-model="leap" type="checkbox" />
            {{ t("tools.lunar-convert.leap") }}
          </label>
        </div>
      </div>
      <p v-if="fromLunar.ok" class="hy-result-primary">{{ fromLunar.iso }}</p>
      <p v-else class="hy-error" role="alert">{{ fromLunar.error }}</p>
    </section>

    <p class="hy-note">{{ t("tools.lunar-convert.note") }}</p>
  </div>
</template>
