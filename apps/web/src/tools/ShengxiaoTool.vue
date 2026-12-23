<script setup lang="ts">
import { computed, ref } from "vue";
import { useI18n } from "vue-i18n";
import { SHENGXIAO, shengxiaoOfYear, yearsOfShengxiao, type ShengxiaoId } from "@haoyang/culture-tools";

const { t } = useI18n();

const thisYear = new Date().getFullYear();
const mode = ref<"year" | "animal">("year");
const year = ref(String(thisYear));
const animal = ref<ShengxiaoId>("dragon");

const zodiac = computed(() => {
  const n = Number(year.value);
  if (!Number.isInteger(n)) return null;
  try {
    return shengxiaoOfYear(n);
  } catch {
    return null;
  }
});

const years = computed(() => {
  try {
    return yearsOfShengxiao(animal.value, thisYear, 10);
  } catch {
    return [];
  }
});
</script>

<template>
  <div class="tool-grid">
    <section class="hy-panel">
      <div class="hy-panel__head">
        <h2>{{ t("common.tool.input") }}</h2>
      </div>
      <p class="hy-note">{{ t("tools.shengxiao.hint") }}</p>
      <div class="hy-file-row">
        <button type="button" class="hy-btn" :class="mode === 'year' ? 'hy-btn--primary' : 'hy-btn--ghost'" @click="mode = 'year'">
          {{ t("tools.shengxiao.modeYear") }}
        </button>
        <button type="button" class="hy-btn" :class="mode === 'animal' ? 'hy-btn--primary' : 'hy-btn--ghost'" @click="mode = 'animal'">
          {{ t("tools.shengxiao.modeAnimal") }}
        </button>
      </div>
      <div v-if="mode === 'year'" class="hy-field hy-field--plain">
        <label for="shengxiao-year">{{ t("tools.shengxiao.year") }}</label>
        <input id="shengxiao-year" v-model="year" class="hy-input" type="number" min="1" max="9999" step="1" />
      </div>
      <div v-else class="hy-field hy-field--plain">
        <label for="shengxiao-animal">{{ t("tools.shengxiao.animal") }}</label>
        <select id="shengxiao-animal" v-model="animal" class="hy-select">
          <option v-for="item in SHENGXIAO" :key="item" :value="item">{{ t(`tools.shengxiao.a.${item}`) }}</option>
        </select>
      </div>
      <p class="hy-note">{{ t("tools.shengxiao.note") }}</p>
    </section>

    <section class="hy-panel">
      <div class="hy-panel__head">
        <h2>{{ t("common.tool.output") }}</h2>
      </div>
      <template v-if="mode === 'year'">
        <dl v-if="zodiac" class="hy-kv">
          <dt>{{ t("tools.shengxiao.year") }}</dt>
          <dd class="hy-code">{{ Number(year) }}</dd>
          <dt>{{ t("tools.shengxiao.result") }}</dt>
          <dd>{{ t(`tools.shengxiao.a.${zodiac}`) }}</dd>
        </dl>
        <p v-else class="hy-error" role="alert">{{ t("tools.shengxiao.invalid") }}</p>
      </template>
      <dl v-else class="hy-kv">
        <dt>{{ t("tools.shengxiao.animal") }}</dt>
        <dd>{{ t(`tools.shengxiao.a.${animal}`) }}</dd>
        <dt>{{ t("tools.shengxiao.years") }}</dt>
        <dd class="hy-code">{{ years.join("、") }}</dd>
      </dl>
    </section>
  </div>
</template>
