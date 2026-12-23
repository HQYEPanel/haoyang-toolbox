<script setup lang="ts">
import { computed, ref } from "vue";
import { useI18n } from "vue-i18n";
import { CopyButton } from "@haoyang/ui";
import { HOTLINE_ITEMS, hotlineDisplayName, searchHotlines, type HotlineCat } from "@haoyang/life-tools";

const { t, locale } = useI18n();

const CATS: (HotlineCat | "all")[] = ["all", "gov", "telecom", "bank", "utility"];

const query = ref("");
const cat = ref<HotlineCat | "all">("all");

const items = computed(() => searchHotlines(query.value, cat.value));

function onCat(event: Event): void {
  cat.value = (event.target as HTMLSelectElement).value as HotlineCat | "all";
}
</script>

<template>
  <div class="tool-stack">
    <section class="hy-panel">
      <div class="hy-panel__head">
        <h2>{{ t("common.tool.input") }}</h2>
      </div>
      <p class="hy-note">{{ t("tools.hotline.hint") }}</p>
      <div class="hot-filters">
        <input
          id="hotline-search"
          v-model="query"
          class="hy-input"
          type="search"
          :placeholder="t('tools.hotline.placeholder')"
          autocomplete="off"
        />
        <select id="hotline-cat" class="hy-select hot-cat" :value="cat" @change="onCat">
          <option v-for="item in CATS" :key="item" :value="item">{{ t(`tools.hotline.cat.${item}`) }}</option>
        </select>
      </div>
    </section>

    <section class="hy-panel">
      <div class="hy-panel__head">
        <h2>{{ t("tools.hotline.name") }}</h2>
        <span class="hy-note">{{ items.length }} {{ t("tools.hotline.count") }}</span>
      </div>
      <p v-if="!items.length" class="hy-note">{{ t("tools.hotline.empty") }}</p>
      <div v-else class="hot-table-wrap">
        <table class="hy-table">
          <thead>
            <tr>
              <th>{{ t("tools.hotline.name") }}</th>
              <th>{{ t("tools.hotline.number") }}</th>
              <th />
            </tr>
          </thead>
          <tbody>
            <tr v-for="item in items" :key="item.id">
              <td>
                <div class="hot-name">{{ hotlineDisplayName(item, locale) }}</div>
                <div class="hot-cat-label">{{ t(`tools.hotline.cat.${item.cat}`) }}</div>
              </td>
              <td class="hy-code">{{ item.number }}</td>
              <td class="hot-copy">
                <CopyButton
                  :text="item.number"
                  :label="t('common.tool.actions.copy')"
                  :copied-label="t('common.tool.actions.copied')"
                  :failed-label="t('common.tool.actions.copyFailed')"
                />
              </td>
            </tr>
          </tbody>
        </table>
      </div>
      <p class="hy-note">{{ t("tools.hotline.note") }} · {{ HOTLINE_ITEMS.length }} {{ t("tools.hotline.count") }}</p>
    </section>
  </div>
</template>

<style scoped>
.hot-filters {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}
.hot-filters .hy-input {
  flex: 1 1 220px;
}
.hot-cat {
  flex: 0 0 160px;
}
.hot-table-wrap {
  overflow-x: auto;
}
.hot-name {
  font-weight: 600;
}
.hot-cat-label {
  font-size: 12px;
  color: var(--hy-muted);
}
.hot-copy {
  white-space: nowrap;
  text-align: right;
}
</style>
