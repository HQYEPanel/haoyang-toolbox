<script setup lang="ts">
import { computed, ref } from "vue";
import { useI18n } from "vue-i18n";
import {
  SHORTCUT_CATEGORIES,
  WIN_SHORTCUTS,
  searchShortcuts,
  shortcutKeyTokens,
  type ShortcutCategory,
} from "@haoyang/file-tools";

const { t, locale } = useI18n();

const query = ref("");
const category = ref<"all" | ShortcutCategory>("all");
const preferEn = computed(() => !String(locale.value).toLowerCase().startsWith("zh"));

const list = computed(() => searchShortcuts(query.value, category.value));

function countOf(cat: ShortcutCategory): number {
  return WIN_SHORTCUTS.filter((item) => item.category === cat).length;
}

function primaryText(item: { zh: string; en: string }): string {
  return preferEn.value ? item.en : item.zh;
}

function secondaryText(item: { zh: string; en: string }): string {
  return preferEn.value ? item.zh : item.en;
}
</script>

<template>
  <div class="tool-stack">
    <section class="hy-panel">
      <div class="hy-panel__head">
        <h2>{{ t("common.tool.input") }}</h2>
        <span id="sc-count" class="hy-note">{{ t("tools.win-shortcuts.countLabel", { shown: list.length, total: WIN_SHORTCUTS.length }) }}</span>
      </div>
      <p class="hy-note">{{ t("tools.win-shortcuts.hint") }}</p>
      <div class="hy-field hy-field--plain">
        <label for="sc-search">{{ t("tools.win-shortcuts.searchLabel") }}</label>
        <input
          id="sc-search"
          v-model="query"
          class="hy-input"
          type="search"
          autocomplete="off"
          spellcheck="false"
          :placeholder="t('tools.win-shortcuts.searchPlaceholder')"
        />
      </div>
      <div id="sc-legend" class="hy-chips sc-chips">
        <button
          type="button"
          class="hy-chip hy-chip--btn"
          :class="{ 'hy-chip--active': category === 'all' }"
          data-category="all"
          @click="category = 'all'"
        >
          {{ t("tools.win-shortcuts.all", { n: WIN_SHORTCUTS.length }) }}
        </button>
        <button
          v-for="cat in SHORTCUT_CATEGORIES"
          :key="cat"
          type="button"
          class="hy-chip hy-chip--btn"
          :class="{ 'hy-chip--active': category === cat }"
          :data-category="cat"
          @click="category = cat"
        >
          {{ t(`tools.win-shortcuts.categories.${cat}`) }} {{ countOf(cat) }}
        </button>
      </div>
    </section>

    <section class="hy-panel">
      <div class="hy-panel__head">
        <h2>{{ t("tools.win-shortcuts.listTitle") }}</h2>
      </div>
      <p v-if="list.length === 0" id="sc-empty" class="hy-note">{{ t("tools.win-shortcuts.empty") }}</p>
      <div v-else class="sc-table-wrap">
        <table id="sc-list" class="hy-table">
          <thead>
            <tr>
              <th scope="col">{{ t("tools.win-shortcuts.keysLabel") }}</th>
              <th scope="col">{{ t("tools.win-shortcuts.actionLabel") }}</th>
              <th scope="col">{{ t("tools.win-shortcuts.categoryLabel") }}</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="item in list" :key="item.id" :data-id="item.id">
              <td class="sc-keys">
                <template v-for="(token, index) in shortcutKeyTokens(item.keys)" :key="index">
                  <span v-if="index > 0" class="sc-plus">+</span>
                  <kbd class="sc-kbd">{{ token }}</kbd>
                </template>
              </td>
              <td>
                <span class="sc-main">{{ primaryText(item) }}</span>
                <span class="sc-sub hy-note">{{ secondaryText(item) }}</span>
              </td>
              <td class="sc-cat">{{ t(`tools.win-shortcuts.categories.${item.category}`) }}</td>
            </tr>
          </tbody>
        </table>
      </div>
      <p class="hy-note">{{ t("tools.win-shortcuts.note") }}</p>
    </section>
  </div>
</template>

<style scoped>
.sc-chips {
  margin-top: 10px;
}
.sc-table-wrap {
  max-height: 660px;
  overflow: auto;
}
.sc-keys {
  white-space: nowrap;
}
.sc-kbd {
  display: inline-block;
  min-width: 24px;
  padding: 2px 7px;
  border: 1px solid var(--hy-border);
  border-bottom-width: 2px;
  border-radius: 6px;
  background: rgba(127, 127, 127, 0.08);
  font-family: var(--hy-mono);
  font-size: 12px;
  font-weight: 700;
  text-align: center;
}
.sc-plus {
  margin: 0 4px;
  opacity: 0.55;
  font-size: 12px;
}
.sc-main {
  display: block;
  font-weight: 600;
}
.sc-sub {
  display: block;
  font-size: 12px;
  margin-top: 2px;
}
.sc-cat {
  white-space: nowrap;
  font-size: 13px;
}
</style>
