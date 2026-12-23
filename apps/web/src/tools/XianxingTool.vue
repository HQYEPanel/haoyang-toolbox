<script setup lang="ts">
import { computed, ref } from "vue";
import { useI18n } from "vue-i18n";
import { getXianxing, XIANXING_CITIES, type XianxingCityId } from "@haoyang/culture-tools";

const { t } = useI18n();

const WEEKDAYS = [1, 2, 3, 4, 5] as const;

const city = ref<XianxingCityId>("beijing");
const rule = computed(() => getXianxing(city.value));
</script>

<template>
  <div class="tool-grid">
    <section class="hy-panel">
      <div class="hy-panel__head">
        <h2>{{ t("common.tool.input") }}</h2>
      </div>
      <p class="hy-notice">{{ t("tools.xianxing.disclaimer") }}</p>
      <p class="hy-note">{{ t("tools.xianxing.hint") }}</p>
      <div class="hy-field hy-field--plain">
        <label for="xianxing-city">{{ t("tools.xianxing.city") }}</label>
        <select id="xianxing-city" v-model="city" class="hy-select">
          <option v-for="c in XIANXING_CITIES" :key="c.id" :value="c.id">{{ t(`tools.xianxing.c.${c.id}`) }}</option>
        </select>
      </div>
      <p class="hy-note">{{ t("tools.xianxing.asOf", { d: rule.asOf }) }}</p>
      <p class="hy-note">{{ t("tools.xianxing.note") }}</p>
    </section>

    <section class="hy-panel">
      <div class="hy-panel__head">
        <h2>{{ t(`tools.xianxing.c.${rule.id}`) }}</h2>
      </div>
      <table class="hy-table">
        <thead>
          <tr>
            <th>{{ t("tools.xianxing.weekday") }}</th>
            <th>{{ t("tools.xianxing.tails") }}</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="w in WEEKDAYS" :key="w">
            <td>{{ t(`tools.xianxing.w.${w}`) }}</td>
            <td class="hy-code">{{ rule.weekdayTails[w].join(" / ") }}</td>
          </tr>
        </tbody>
      </table>
      <p class="hy-note">{{ t(`tools.xianxing.cityNote.${rule.noteKey}`) }}</p>
    </section>
  </div>
</template>
