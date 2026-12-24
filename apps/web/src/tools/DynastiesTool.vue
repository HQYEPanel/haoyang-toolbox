<script setup lang="ts">
import { computed, ref } from "vue";
import { useI18n } from "vue-i18n";
import { DYNASTIES, formatDynastyPeriod, searchDynasties } from "@haoyang/culture-tools";

const { t } = useI18n();

const query = ref("");
const list = computed(() => searchDynasties(query.value));
</script>

<template>
  <div class="tool-stack">
    <section class="hy-panel">
      <div class="hy-panel__head">
        <h2>{{ t("common.tool.input") }}</h2>
        <span id="dyn-count" class="hy-note">{{ t("tools.dynasties.countLabel", { shown: list.length, total: DYNASTIES.length }) }}</span>
      </div>
      <p class="hy-note">{{ t("tools.dynasties.hint") }}</p>
      <div class="hy-field hy-field--plain">
        <label for="dyn-search">{{ t("tools.dynasties.searchLabel") }}</label>
        <input
          id="dyn-search"
          v-model="query"
          class="hy-input"
          type="search"
          autocomplete="off"
          :placeholder="t('tools.dynasties.searchPlaceholder')"
        />
      </div>
    </section>

    <section class="hy-panel">
      <div class="hy-panel__head">
        <h2>{{ t("tools.dynasties.tableTitle") }}</h2>
      </div>
      <p v-if="list.length === 0" id="dyn-empty" class="hy-note">{{ t("tools.dynasties.empty") }}</p>
      <div v-else class="dyn-wrap">
        <table id="dyn-table" class="hy-table">
          <thead>
            <tr>
              <th scope="col">{{ t("tools.dynasties.colName") }}</th>
              <th scope="col">{{ t("tools.dynasties.colPeriod") }}</th>
              <th scope="col">{{ t("tools.dynasties.colCapital") }}</th>
              <th scope="col">{{ t("tools.dynasties.colPresent") }}</th>
              <th scope="col">{{ t("tools.dynasties.colFounder") }}</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="item in list" :key="item.id" :data-id="item.id">
              <td class="dyn-name">{{ item.name }}</td>
              <td class="hy-code dyn-period">{{ formatDynastyPeriod(item) }}</td>
              <td>{{ item.capital }}</td>
              <td>{{ item.present }}</td>
              <td>{{ item.founder }}</td>
            </tr>
          </tbody>
        </table>
      </div>
      <p class="hy-note">{{ t("tools.dynasties.note") }}</p>
    </section>
  </div>
</template>

<style scoped>
.dyn-wrap {
  max-height: 640px;
  overflow: auto;
}
.dyn-name {
  font-weight: 700;
  white-space: nowrap;
}
.dyn-period {
  white-space: nowrap;
}
</style>
