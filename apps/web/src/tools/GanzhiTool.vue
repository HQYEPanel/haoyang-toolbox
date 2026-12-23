<script setup lang="ts">
import { computed, ref } from "vue";
import { useI18n } from "vue-i18n";
import { ALL_GANZHI, ganzhiOfYear, yearsOfGanzhi } from "@haoyang/culture-tools";

const { t } = useI18n();

const thisYear = new Date().getFullYear();
const mode = ref<"year" | "pair">("year");
const year = ref(String(thisYear));
const pair = ref("甲辰");

const fromYear = computed(() => {
  const n = Number(year.value);
  if (!Number.isInteger(n)) return null;
  try {
    return ganzhiOfYear(n);
  } catch {
    return null;
  }
});

const years = computed(() => {
  try {
    return yearsOfGanzhi(pair.value, thisYear, 10);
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
      <p class="hy-note">{{ t("tools.ganzhi.hint") }}</p>
      <div class="hy-file-row">
        <button type="button" class="hy-btn" :class="mode === 'year' ? 'hy-btn--primary' : 'hy-btn--ghost'" @click="mode = 'year'">
          {{ t("tools.ganzhi.modeYear") }}
        </button>
        <button type="button" class="hy-btn" :class="mode === 'pair' ? 'hy-btn--primary' : 'hy-btn--ghost'" @click="mode = 'pair'">
          {{ t("tools.ganzhi.modePair") }}
        </button>
      </div>
      <div v-if="mode === 'year'" class="hy-field hy-field--plain">
        <label for="ganzhi-year">{{ t("tools.ganzhi.year") }}</label>
        <input id="ganzhi-year" v-model="year" class="hy-input" type="number" min="1" max="9999" step="1" />
      </div>
      <div v-else class="hy-field hy-field--plain">
        <label for="ganzhi-pair">{{ t("tools.ganzhi.pair") }}</label>
        <select id="ganzhi-pair" v-model="pair" class="hy-select">
          <option v-for="item in ALL_GANZHI" :key="item" :value="item">{{ item }}</option>
        </select>
      </div>
      <p class="hy-note">{{ t("tools.ganzhi.note") }}</p>
    </section>

    <section class="hy-panel">
      <div class="hy-panel__head">
        <h2>{{ t("common.tool.output") }}</h2>
      </div>
      <template v-if="mode === 'year'">
        <dl v-if="fromYear" class="hy-kv">
          <dt>{{ t("tools.ganzhi.year") }}</dt>
          <dd class="hy-code">{{ fromYear.year }}</dd>
          <dt>{{ t("tools.ganzhi.pair") }}</dt>
          <dd class="hy-code">{{ fromYear.ganZhi }}</dd>
          <dt>{{ t("tools.ganzhi.gan") }}</dt>
          <dd>{{ fromYear.gan }}</dd>
          <dt>{{ t("tools.ganzhi.zhi") }}</dt>
          <dd>{{ fromYear.zhi }}</dd>
          <dt>{{ t("tools.ganzhi.zodiac") }}</dt>
          <dd>{{ t(`tools.shengxiao.a.${fromYear.zodiacId}`) }}</dd>
        </dl>
        <p v-else class="hy-error" role="alert">{{ t("tools.ganzhi.invalid") }}</p>
      </template>
      <dl v-else class="hy-kv">
        <dt>{{ t("tools.ganzhi.pair") }}</dt>
        <dd class="hy-code">{{ pair }}</dd>
        <dt>{{ t("tools.ganzhi.years") }}</dt>
        <dd class="hy-code">{{ years.join("、") }}</dd>
      </dl>
    </section>
  </div>
</template>
