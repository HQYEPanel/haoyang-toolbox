<script setup lang="ts">
import { computed, ref } from "vue";
import { useI18n } from "vue-i18n";
import { MINORITY_GROUPS, searchMinorities } from "@haoyang/culture-tools";

const { t } = useI18n();

const query = ref("");
const list = computed(() => searchMinorities(query.value));
</script>

<template>
  <div class="tool-stack">
    <section class="hy-panel">
      <div class="hy-panel__head">
        <h2>{{ t("common.tool.input") }}</h2>
        <span id="eth-count" class="hy-note">{{ t("tools.ethnic-groups.countLabel", { shown: list.length, total: MINORITY_GROUPS.length }) }}</span>
      </div>
      <p class="hy-note">{{ t("tools.ethnic-groups.hint") }}</p>
      <div class="hy-field hy-field--plain">
        <label for="eth-search">{{ t("tools.ethnic-groups.searchLabel") }}</label>
        <input
          id="eth-search"
          v-model="query"
          class="hy-input"
          type="search"
          autocomplete="off"
          :placeholder="t('tools.ethnic-groups.searchPlaceholder')"
        />
      </div>
    </section>

    <section class="hy-panel">
      <div class="hy-panel__head">
        <h2>{{ t("tools.ethnic-groups.tableTitle") }}</h2>
      </div>
      <p v-if="list.length === 0" id="eth-empty" class="hy-note">{{ t("tools.ethnic-groups.empty") }}</p>
      <div v-else class="eth-wrap">
        <table id="eth-table" class="hy-table">
          <thead>
            <tr>
              <th scope="col">{{ t("tools.ethnic-groups.nameCol") }}</th>
              <th scope="col">{{ t("tools.ethnic-groups.regionCol") }}</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="item in list" :key="item.name">
              <td class="eth-name">{{ item.name }}</td>
              <td>{{ item.regions.join("、") }}</td>
            </tr>
          </tbody>
        </table>
      </div>
      <p class="hy-note">{{ t("tools.ethnic-groups.note") }}</p>
    </section>
  </div>
</template>

<style scoped>
.eth-wrap {
  max-height: 640px;
  overflow: auto;
}
.eth-name {
  font-weight: 700;
  white-space: nowrap;
}
</style>
