<script setup lang="ts">
import { computed, ref } from "vue";
import { useI18n } from "vue-i18n";
import {
  searchYimiao,
  YIMIAO_AGE_COUNT,
  yimiaoAgeLabel,
  yimiaoVaccineName,
  yimiaoVaccineNote,
} from "@haoyang/culture-tools";

const { t, locale } = useI18n();

const query = ref("");
const rows = computed(() => searchYimiao(query.value));
</script>

<template>
  <div class="tool-stack">
    <section class="hy-panel">
      <p class="hy-note">{{ t("tools.yimiao.hint", { n: YIMIAO_AGE_COUNT }) }}</p>
      <div class="hy-field hy-field--plain">
        <label for="yimiao-q">{{ t("tools.yimiao.filter") }}</label>
        <input
          id="yimiao-q"
          v-model="query"
          class="hy-input"
          type="search"
          :placeholder="t('tools.yimiao.searchPh')"
          autocomplete="off"
        />
      </div>
    </section>

    <div v-if="rows.length" class="ym-list">
      <section v-for="age in rows" :key="age.id" class="hy-panel ym-age">
        <div class="ym-age-title">{{ yimiaoAgeLabel(age, locale) }}</div>
        <ul class="ym-vaccines">
          <li v-for="v in age.vaccines" :key="v.id">
            <span class="ym-vname">{{ yimiaoVaccineName(v, locale) }}</span>
            <span v-if="yimiaoVaccineNote(v, locale)" class="ym-vnote"> · {{ yimiaoVaccineNote(v, locale) }}</span>
          </li>
        </ul>
      </section>
    </div>
    <p v-else class="hy-error" role="alert">{{ t("tools.yimiao.empty") }}</p>

    <p class="hy-note">{{ t("tools.yimiao.note") }}</p>
  </div>
</template>

<style scoped>
.ym-list {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(260px, 1fr));
  gap: 12px;
}
.ym-age {
  gap: 6px;
  padding: 12px 14px;
}
.ym-age-title {
  font-size: 14px;
  font-weight: 700;
  color: var(--hy-accent-strong);
}
.ym-vaccines {
  display: flex;
  flex-direction: column;
  gap: 4px;
  margin: 0;
  padding: 0;
  list-style: none;
  font-size: 13px;
  color: var(--hy-muted);
}
.ym-vname {
  color: var(--hy-text);
}
.ym-vnote {
  font-size: 12px;
  color: var(--hy-muted);
}
</style>
