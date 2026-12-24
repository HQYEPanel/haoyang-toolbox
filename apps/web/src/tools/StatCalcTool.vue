<script setup lang="ts">
import { computed, ref } from "vue";
import { useI18n } from "vue-i18n";
import { computeStats, parseNumberList, type StatsResult } from "@haoyang/life-tools";

const { t } = useI18n();

const SAMPLE = "12, 15, 18, 22, 25, 30, 35, 40";

const input = ref(SAMPLE);

const parsed = computed(() => parseNumberList(input.value));

const stats = computed<StatsResult | null>(() => {
  if (parsed.value.values.length === 0) return null;
  try {
    return computeStats(parsed.value.values);
  } catch {
    return null;
  }
});

function fmt(value: number): string {
  const rounded = Math.round((value + Number.EPSILON) * 10000) / 10000;
  return String(Object.is(rounded, -0) ? 0 : rounded);
}

function loadSample(): void {
  input.value = SAMPLE;
}

function clearAll(): void {
  input.value = "";
}
</script>

<template>
  <div class="tool-grid">
    <section class="hy-panel">
      <div class="hy-panel__head">
        <h2>{{ t("common.tool.input") }}</h2>
        <div class="hy-panel__actions">
          <button id="stat-sample" type="button" class="hy-btn hy-btn--ghost" @click="loadSample">{{ t("common.tool.actions.sample") }}</button>
          <button type="button" class="hy-btn hy-btn--ghost" @click="clearAll">{{ t("common.tool.actions.clear") }}</button>
        </div>
      </div>
      <p class="hy-note">{{ t("tools.stat-calc.hint") }}</p>
      <div class="hy-field hy-field--plain">
        <label for="stat-input">{{ t("tools.stat-calc.inputLabel") }}</label>
        <textarea
          id="stat-input"
          v-model="input"
          class="hy-textarea hy-result--mono"
          rows="8"
          spellcheck="false"
          :placeholder="t('tools.stat-calc.inputPlaceholder')"
        />
      </div>
      <p v-if="parsed.invalid.length" id="stat-invalid" class="hy-note">
        {{ t("tools.stat-calc.invalidLabel", { tokens: parsed.invalid.join(", ") }) }}
      </p>
      <p class="hy-note">{{ t("tools.stat-calc.note") }}</p>
    </section>

    <section class="hy-panel">
      <div class="hy-panel__head">
        <h2>{{ t("tools.stat-calc.resultTitle") }}</h2>
      </div>
      <p v-if="!stats" id="stat-empty" class="hy-note">{{ t("tools.stat-calc.empty") }}</p>
      <dl v-else id="stat-result" class="hy-kv">
        <dt>{{ t("tools.stat-calc.countLabel") }}</dt>
        <dd id="stat-count" class="hy-code">{{ stats.count }}</dd>
        <dt>{{ t("tools.stat-calc.sumLabel") }}</dt>
        <dd id="stat-sum" class="hy-code">{{ fmt(stats.sum) }}</dd>
        <dt>{{ t("tools.stat-calc.meanLabel") }}</dt>
        <dd id="stat-mean" class="hy-code">{{ fmt(stats.mean) }}</dd>
        <dt>{{ t("tools.stat-calc.medianLabel") }}</dt>
        <dd id="stat-median" class="hy-code">{{ fmt(stats.median) }}</dd>
        <dt>{{ t("tools.stat-calc.minLabel") }}</dt>
        <dd id="stat-min" class="hy-code">{{ fmt(stats.min) }}</dd>
        <dt>{{ t("tools.stat-calc.maxLabel") }}</dt>
        <dd id="stat-max" class="hy-code">{{ fmt(stats.max) }}</dd>
        <dt>{{ t("tools.stat-calc.rangeLabel") }}</dt>
        <dd id="stat-range" class="hy-code">{{ fmt(stats.range) }}</dd>
        <dt>{{ t("tools.stat-calc.q1Label") }}</dt>
        <dd id="stat-q1" class="hy-code">{{ fmt(stats.q1) }}</dd>
        <dt>{{ t("tools.stat-calc.q3Label") }}</dt>
        <dd id="stat-q3" class="hy-code">{{ fmt(stats.q3) }}</dd>
        <dt>{{ t("tools.stat-calc.varianceLabel") }}</dt>
        <dd id="stat-var" class="hy-code">{{ fmt(stats.variance) }}</dd>
        <dt>{{ t("tools.stat-calc.stdLabel") }}</dt>
        <dd id="stat-std" class="hy-code">{{ fmt(stats.stdDev) }}</dd>
      </dl>
    </section>
  </div>
</template>
