<script setup lang="ts">
import { computed, ref } from "vue";
import { useI18n } from "vue-i18n";
import { CONTINENT_KEYS, COUNTRIES, searchCountries, type Continent } from "@haoyang/life-tools";

const { t } = useI18n();

const query = ref("");
const continent = ref<"all" | Continent>("all");

const list = computed(() => searchCountries(query.value, continent.value));
</script>

<template>
  <div class="tool-stack">
    <section class="hy-panel">
      <div class="hy-panel__head">
        <h2>{{ t("common.tool.input") }}</h2>
        <span id="cap-count" class="hy-note">{{ t("tools.world-capitals.countLabel", { shown: list.length, total: COUNTRIES.length }) }}</span>
      </div>
      <p class="hy-note">{{ t("tools.world-capitals.hint") }}</p>
      <div class="hy-field hy-field--plain">
        <label for="cap-search">{{ t("tools.world-capitals.searchLabel") }}</label>
        <input
          id="cap-search"
          v-model="query"
          class="hy-input"
          type="search"
          autocomplete="off"
          spellcheck="false"
          :placeholder="t('tools.world-capitals.searchPlaceholder')"
        />
      </div>
      <div id="cap-continents" class="hy-chips cap-chips">
        <button
          type="button"
          class="hy-chip hy-chip--btn"
          :class="{ 'hy-chip--active': continent === 'all' }"
          data-continent="all"
          @click="continent = 'all'"
        >
          {{ t("tools.world-capitals.allContinents") }}
        </button>
        <button
          v-for="key in CONTINENT_KEYS"
          :key="key"
          type="button"
          class="hy-chip hy-chip--btn"
          :class="{ 'hy-chip--active': continent === key }"
          :data-continent="key"
          @click="continent = key"
        >
          {{ t(`tools.world-capitals.continents.${key}`) }}
        </button>
      </div>
    </section>

    <section class="hy-panel">
      <div class="hy-panel__head">
        <h2>{{ t("tools.world-capitals.tableTitle") }}</h2>
      </div>
      <p v-if="list.length === 0" id="cap-empty" class="hy-note">{{ t("tools.world-capitals.empty") }}</p>
      <div v-else class="cap-table-wrap">
        <table id="cap-table" class="hy-table">
          <thead>
            <tr>
              <th scope="col">{{ t("tools.world-capitals.countryLabel") }}</th>
              <th scope="col">{{ t("tools.world-capitals.capitalLabel") }}</th>
              <th scope="col">{{ t("tools.world-capitals.englishLabel") }}</th>
              <th scope="col">{{ t("tools.world-capitals.continentLabel") }}</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="item in list" :key="item.code" :data-code="item.code">
              <td>
                <span class="cap-code" aria-hidden="true">{{ item.code }}</span>
                {{ item.name }}
              </td>
              <td class="cap-capital">{{ item.capital }}</td>
              <td class="hy-code cap-en">{{ item.nameEn }} · {{ item.capitalEn }}</td>
              <td>{{ t(`tools.world-capitals.continents.${item.continent}`) }}</td>
            </tr>
          </tbody>
        </table>
      </div>
      <p class="hy-note">{{ t("tools.world-capitals.note") }}</p>
    </section>
  </div>
</template>

<style scoped>
.cap-chips {
  margin-top: 10px;
}
.cap-table-wrap {
  max-height: 640px;
  overflow: auto;
}
.cap-code {
  display: inline-block;
  min-width: 2.2em;
  margin-right: 6px;
  padding: 1px 5px;
  border-radius: 5px;
  background: rgba(127, 127, 127, 0.14);
  font-family: var(--hy-mono);
  font-size: 11px;
  font-weight: 700;
  letter-spacing: 0.04em;
  text-align: center;
  vertical-align: 1px;
}
.cap-capital {
  font-weight: 600;
}
.cap-en {
  font-size: 12px;
  color: var(--hy-muted, #64748b);
}
</style>
