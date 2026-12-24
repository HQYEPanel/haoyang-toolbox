<script setup lang="ts">
import { computed, ref } from "vue";
import { useI18n } from "vue-i18n";
import { searchKeycodes } from "@haoyang/dev-tools";

const { t } = useI18n();

const query = ref("");
const rows = computed(() => searchKeycodes(query.value));

function fillSample(): void {
  query.value = t("tools.android-keycode.sample");
}

function clearAll(): void {
  query.value = "";
}
</script>

<template>
  <div class="tool-grid">
    <section class="hy-panel">
      <div class="hy-panel__head">
        <h2>{{ t("tools.android-keycode.search") }}</h2>
        <div class="hy-panel__actions">
          <button type="button" class="hy-btn hy-btn--ghost" @click="fillSample">{{ t("common.tool.actions.sample") }}</button>
          <button type="button" class="hy-btn hy-btn--ghost" @click="clearAll">{{ t("common.tool.actions.clear") }}</button>
        </div>
      </div>
      <p class="hy-note">{{ t("tools.android-keycode.hint") }}</p>
      <div class="hy-field hy-field--plain">
        <label for="akey-search">{{ t("tools.android-keycode.searchLabel") }}</label>
        <input
          id="akey-search"
          v-model="query"
          class="hy-input hy-result--mono"
          type="text"
          spellcheck="false"
          :placeholder="t('tools.android-keycode.placeholder')"
        />
      </div>
      <p id="akey-count" class="hy-note">{{ t("tools.android-keycode.count", { n: rows.length }) }}</p>
      <p v-if="!rows.length" id="akey-empty" class="hy-note">{{ t("tools.android-keycode.empty") }}</p>
    </section>

    <section class="hy-panel">
      <div class="hy-panel__head">
        <h2>{{ t("tools.android-keycode.table") }}</h2>
      </div>
      <div v-if="rows.length" class="ak-table-wrap">
        <table id="akey-table" class="hy-table">
          <thead>
            <tr>
              <th>{{ t("tools.android-keycode.colCode") }}</th>
              <th>{{ t("tools.android-keycode.colName") }}</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="row in rows" :key="row.code" :data-code="row.code">
              <td class="hy-code">{{ row.code }}</td>
              <td class="hy-code">{{ row.name }}</td>
            </tr>
          </tbody>
        </table>
      </div>
    </section>
  </div>
</template>

<style scoped>
.ak-table-wrap {
  max-height: 560px;
  overflow: auto;
}
</style>
