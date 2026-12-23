<script setup lang="ts">
import { computed, ref, watch } from "vue";
import { useI18n } from "vue-i18n";
import { convertUnit, UNIT_CATEGORIES, unitsFor, type UnitCategory } from "@haoyang/life-tools";

const { t } = useI18n();

const category = ref<UnitCategory>("length");
const value = ref("1");
const from = ref("km");
const to = ref("m");

watch(category, (next) => {
  const list = unitsFor(next);
  from.value = list[0];
  to.value = list[1] ?? list[0];
});

const units = computed(() => unitsFor(category.value));

const result = computed(() => {
  try {
    const out = convertUnit(category.value, from.value, to.value, Number(value.value));
    return { ok: true as const, text: String(Number(out.toPrecision(10))) };
  } catch {
    return { ok: false as const, error: t("tools.unit.invalid") };
  }
});
</script>

<template>
  <div class="tool-grid">
    <section class="hy-panel">
      <div class="hy-panel__head">
        <h2>{{ t("common.tool.input") }}</h2>
      </div>
      <div class="hy-field hy-field--plain">
        <label for="unit-category">{{ t("tools.unit.category") }}</label>
        <select id="unit-category" v-model="category" class="hy-select">
          <option v-for="item in UNIT_CATEGORIES" :key="item" :value="item">{{ t(`tools.unit.cat.${item}`) }}</option>
        </select>
      </div>
      <div class="hy-form-row">
        <div class="hy-field hy-field--plain">
          <label for="unit-value">{{ t("tools.unit.value") }}</label>
          <input id="unit-value" v-model="value" class="hy-input" type="text" inputmode="decimal" spellcheck="false" />
        </div>
        <div class="hy-field hy-field--plain">
          <label for="unit-from">{{ t("tools.unit.from") }}</label>
          <select id="unit-from" v-model="from" class="hy-select">
            <option v-for="item in units" :key="item" :value="item">{{ t(`tools.unit.u.${item}`) }}</option>
          </select>
        </div>
        <div class="hy-field hy-field--plain">
          <label for="unit-to">{{ t("tools.unit.to") }}</label>
          <select id="unit-to" v-model="to" class="hy-select">
            <option v-for="item in units" :key="item" :value="item">{{ t(`tools.unit.u.${item}`) }}</option>
          </select>
        </div>
      </div>
      <p v-if="!result.ok" class="hy-error" role="alert">{{ result.error }}</p>
    </section>

    <section class="hy-panel">
      <div class="hy-panel__head">
        <h2>{{ t("common.tool.output") }}</h2>
      </div>
      <p v-if="result.ok" class="hy-result hy-result--mono">{{ result.text }} {{ t(`tools.unit.u.${to}`) }}</p>
      <p v-else class="hy-note">—</p>
    </section>
  </div>
</template>
