<script setup lang="ts">
import { computed, ref } from "vue";
import { useI18n } from "vue-i18n";
import {
  GARBAGE_CATEGORIES,
  GARBAGE_ITEMS,
  randomGarbage,
  searchGarbage,
  type GarbageCategory,
  type GarbageItem,
} from "@haoyang/life-tools";

const { t } = useI18n();

const query = ref("");
const category = ref<"all" | GarbageCategory>("all");
const picked = ref<GarbageItem | null>(null);

const list = computed(() => searchGarbage(query.value, category.value));

function countOf(cat: GarbageCategory): number {
  return GARBAGE_ITEMS.filter((item) => item.category === cat).length;
}

function drawRandom(): void {
  picked.value = randomGarbage();
}
</script>

<template>
  <div class="tool-stack">
    <section class="hy-panel">
      <div class="hy-panel__head">
        <h2>{{ t("common.tool.input") }}</h2>
        <span id="garbage-count" class="hy-note">{{ t("tools.garbage-sort.countLabel", { shown: list.length, total: GARBAGE_ITEMS.length }) }}</span>
      </div>
      <p class="hy-note">{{ t("tools.garbage-sort.hint") }}</p>
      <div class="hy-field hy-field--plain">
        <label for="garbage-search">{{ t("tools.garbage-sort.searchLabel") }}</label>
        <input
          id="garbage-search"
          v-model="query"
          class="hy-input"
          type="search"
          autocomplete="off"
          :placeholder="t('tools.garbage-sort.searchPlaceholder')"
        />
      </div>
      <div id="garbage-cats" class="hy-chips gs-cats">
        <button
          type="button"
          class="hy-chip hy-chip--btn"
          :class="{ 'hy-chip--active': category === 'all' }"
          data-category="all"
          @click="category = 'all'"
        >
          {{ t("tools.garbage-sort.all", { n: GARBAGE_ITEMS.length }) }}
        </button>
        <button
          v-for="cat in GARBAGE_CATEGORIES"
          :key="cat"
          type="button"
          class="hy-chip hy-chip--btn gs-cat"
          :class="[`gs-cat--${cat}`, { 'hy-chip--active': category === cat }]"
          :data-category="cat"
          @click="category = cat"
        >
          {{ t(`tools.garbage-sort.categories.${cat}`) }} {{ countOf(cat) }}
        </button>
      </div>
      <div class="gs-random-row">
        <button id="garbage-random" type="button" class="hy-btn hy-btn--ghost" @click="drawRandom">
          {{ t("tools.garbage-sort.random") }}
        </button>
        <template v-if="picked">
          <span id="garbage-picked" class="gs-picked">
            {{ picked.name }}
            <span class="hy-chip" :class="`gs-badge--${picked.category}`">{{ t(`tools.garbage-sort.categories.${picked.category}`) }}</span>
          </span>
        </template>
      </div>
    </section>

    <section class="hy-panel">
      <div class="hy-panel__head">
        <h2>{{ t("tools.garbage-sort.listTitle") }}</h2>
      </div>
      <p v-if="list.length === 0" id="garbage-empty" class="hy-note">{{ t("tools.garbage-sort.empty") }}</p>
      <div v-else id="garbage-list" class="gs-grid">
        <article v-for="item in list" :key="item.name" class="gs-card" :class="`gs-card--${item.category}`" :data-category="item.category">
          <header class="gs-card__head">
            <span class="gs-card__name">{{ item.name }}</span>
            <span class="gs-badge" :class="`gs-badge--${item.category}`">{{ t(`tools.garbage-sort.categories.${item.category}`) }}</span>
          </header>
          <p v-if="item.tip" class="hy-note gs-tip">{{ item.tip }}</p>
        </article>
      </div>
      <p class="hy-note">{{ t("tools.garbage-sort.note") }}</p>
    </section>
  </div>
</template>

<style scoped>
.gs-cats {
  margin-top: 8px;
}
.gs-random-row {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 10px;
  margin-top: 10px;
}
.gs-picked {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  font-weight: 600;
}
.gs-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(220px, 1fr));
  gap: 10px;
}
.gs-card {
  padding: 10px 12px;
  border: 1px solid var(--hy-border);
  border-left-width: 4px;
  border-radius: 10px;
  background: var(--hy-surface);
}
.gs-card__head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}
.gs-card__name {
  font-weight: 600;
}
.gs-badge {
  flex: none;
  padding: 2px 8px;
  border-radius: 999px;
  font-size: 12px;
  font-weight: 600;
  color: #1f2937;
  white-space: nowrap;
}
.gs-tip {
  margin: 6px 0 0;
  font-size: 12px;
}
.gs-card--recyclable { border-left-color: #2f74c0; }
.gs-badge--recyclable { background: #cfe3f7; }
.gs-card--hazardous { border-left-color: #c0392b; }
.gs-badge--hazardous { background: #ffd9c9; }
.gs-card--kitchen { border-left-color: #2e8b57; }
.gs-badge--kitchen { background: #d9f0cf; }
.gs-card--other { border-left-color: #6b7280; }
.gs-badge--other { background: #e5e7eb; }
</style>
