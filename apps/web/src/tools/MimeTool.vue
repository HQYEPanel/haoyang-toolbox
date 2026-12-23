<script setup lang="ts">
import { computed, ref } from "vue";
import { useI18n } from "vue-i18n";
import { lookupMime } from "@haoyang/file-tools";

const { t } = useI18n();

const query = ref("json");
const rows = computed(() => lookupMime(query.value));
</script>

<template>
  <div class="tool-grid">
    <section class="hy-panel">
      <div class="hy-panel__head">
        <h2>{{ t("common.tool.input") }}</h2>
      </div>
      <div class="hy-field hy-field--plain">
        <label for="mime-query">{{ t("tools.mime.placeholder") }}</label>
        <input
          id="mime-query"
          v-model="query"
          class="hy-input"
          type="search"
          :placeholder="t('tools.mime.placeholder')"
          spellcheck="false"
          autocomplete="off"
        />
      </div>
    </section>

    <section class="hy-panel">
      <div class="hy-panel__head">
        <h2>{{ t("common.tool.output") }}</h2>
        <span class="hy-chip">{{ rows.length }}</span>
      </div>
      <div v-if="rows.length" class="mime-table-wrap">
        <table class="hy-table">
          <thead>
            <tr>
              <th>{{ t("tools.mime.ext") }}</th>
              <th>{{ t("tools.mime.type") }}</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="row in rows" :key="row.ext + row.type">
              <td class="hy-code">{{ row.ext }}</td>
              <td class="hy-code">{{ row.type }}</td>
            </tr>
          </tbody>
        </table>
      </div>
      <p v-else class="hy-note">{{ t("tools.mime.empty") }}</p>
    </section>
  </div>
</template>

<style scoped>
.mime-table-wrap {
  overflow-x: auto;
}
.mime-table-wrap td {
  word-break: break-all;
}
</style>
