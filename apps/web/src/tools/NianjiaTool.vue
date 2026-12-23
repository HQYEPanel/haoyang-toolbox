<script setup lang="ts">
import { computed, ref } from "vue";
import { useI18n } from "vue-i18n";
import { calcNianjia, NIANJIA_BRACKETS, type NianjiaResult } from "@haoyang/life-tools";

const { t } = useI18n();

const mode = ref<"years" | "hire">("years");
const years = ref("5");
const hireDate = ref("2018-03-01");
const used = ref("0");

const parsed = computed<{ result: NianjiaResult | null; error: string }>(() => {
  try {
    const usedNum = Number(String(used.value ?? "").trim() || 0);
    if (mode.value === "hire") {
      return { result: calcNianjia({ hireDate: hireDate.value, used: usedNum }), error: "" };
    }
    const raw = String(years.value ?? "").trim();
    return { result: calcNianjia({ years: raw === "" ? Number.NaN : Number(raw), used: usedNum }), error: "" };
  } catch (err) {
    const key =
      err instanceof Error && err.message === "future"
        ? "future"
        : err instanceof Error && err.message === "invalid-date"
          ? "badDate"
          : "invalid";
    return { result: null, error: t(`tools.nianjia.${key}`) };
  }
});
</script>

<template>
  <div class="tool-grid">
    <section class="hy-panel">
      <div class="hy-panel__head">
        <h2>{{ t("common.tool.input") }}</h2>
      </div>
      <p class="hy-note">{{ t("tools.nianjia.hint") }}</p>
      <div class="hy-seg">
        <button type="button" class="hy-btn" :class="{ 'hy-btn--active': mode === 'years' }" @click="mode = 'years'">
          {{ t("tools.nianjia.modeYears") }}
        </button>
        <button type="button" class="hy-btn" :class="{ 'hy-btn--active': mode === 'hire' }" @click="mode = 'hire'">
          {{ t("tools.nianjia.modeHire") }}
        </button>
      </div>
      <div class="hy-form-row">
        <div v-if="mode === 'years'" class="hy-field hy-field--plain">
          <label for="nj-years">{{ t("tools.nianjia.years") }}</label>
          <input id="nj-years" v-model="years" class="hy-input" type="number" min="0" step="0.5" inputmode="decimal" />
        </div>
        <div v-else class="hy-field hy-field--plain">
          <label for="nj-hire">{{ t("tools.nianjia.hireDate") }}</label>
          <input id="nj-hire" v-model="hireDate" class="hy-input" type="text" placeholder="YYYY-MM-DD" />
        </div>
        <div class="hy-field hy-field--plain">
          <label for="nj-used">{{ t("tools.nianjia.used") }}</label>
          <input id="nj-used" v-model="used" class="hy-input" type="number" min="0" step="1" inputmode="decimal" />
        </div>
      </div>
      <div class="hy-note">
        <div style="margin-bottom: 6px; font-weight: 600">{{ t("tools.nianjia.brackets") }}</div>
        <ul style="margin: 0; padding-left: 18px; list-style: disc">
          <li v-for="b in NIANJIA_BRACKETS" :key="b.id">
            {{ t(`tools.nianjia.b.${b.id}`) }} → {{ b.days }} {{ t("tools.nianjia.daysUnit") }}
          </li>
        </ul>
      </div>
    </section>

    <section class="hy-panel">
      <div class="hy-panel__head">
        <h2>{{ t("common.tool.output") }}</h2>
      </div>
      <p v-if="parsed.error" class="hy-error" role="alert">{{ parsed.error }}</p>
      <dl v-else-if="parsed.result" class="hy-kv">
        <dt>{{ t("tools.nianjia.serviceYears") }}</dt>
        <dd class="hy-code">{{ parsed.result.years }}</dd>
        <dt>{{ t("tools.nianjia.entitled") }}</dt>
        <dd class="hy-code">{{ parsed.result.entitled }}</dd>
        <dt>{{ t("tools.nianjia.remain") }}</dt>
        <dd class="hy-code">{{ parsed.result.remain }}</dd>
        <dt>{{ t("tools.nianjia.bracket") }}</dt>
        <dd class="hy-code">{{ t(`tools.nianjia.b.${parsed.result.bracketId}`) }}</dd>
      </dl>
      <p v-else class="hy-note">—</p>
      <p class="hy-note">{{ t("tools.nianjia.note") }}</p>
    </section>
  </div>
</template>
