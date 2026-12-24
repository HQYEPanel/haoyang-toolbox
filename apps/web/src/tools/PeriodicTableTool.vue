<script setup lang="ts">
import { computed, ref } from "vue";
import { useI18n } from "vue-i18n";
import {
  ELEMENTS,
  ELEMENT_CATEGORIES,
  actinides,
  lanthanides,
  mainTableElements,
  searchElements,
  type ElementCategory,
  type ElementInfo,
} from "@haoyang/life-tools";

const { t } = useI18n();

const query = ref("");
const category = ref<"all" | ElementCategory>("all");
const selected = ref<ElementInfo | null>(ELEMENTS[7] ?? null);

const mainCells = mainTableElements();
const lanthanideCells = lanthanides();
const actinideCells = actinides();

const matchSet = computed(() => new Set(searchElements(query.value, category.value).map((item) => item.number)));

function selectCategory(next: "all" | ElementCategory): void {
  category.value = next;
}

const groupText = computed(() => {
  const item = selected.value;
  if (!item) return "—";
  return item.group > 0 ? t("tools.periodic-table.groupValue", { n: item.group }) : t("tools.periodic-table.groupFBlock");
});
</script>

<template>
  <div class="tool-stack">
    <section class="hy-panel">
      <div class="hy-panel__head">
        <h2>{{ t("common.tool.input") }}</h2>
        <span id="pt-count" class="hy-note">{{ t("tools.periodic-table.countLabel", { shown: matchSet.size, total: ELEMENTS.length }) }}</span>
      </div>
      <p class="hy-note">{{ t("tools.periodic-table.hint") }}</p>
      <div class="hy-field hy-field--plain">
        <label for="pt-search">{{ t("tools.periodic-table.searchLabel") }}</label>
        <input
          id="pt-search"
          v-model="query"
          class="hy-input"
          type="search"
          autocomplete="off"
          spellcheck="false"
          :placeholder="t('tools.periodic-table.searchPlaceholder')"
        />
      </div>
      <div id="pt-legend" class="pt-legend">
        <button
          type="button"
          class="hy-chip hy-chip--btn"
          :class="{ 'hy-chip--active': category === 'all' }"
          data-category="all"
          @click="selectCategory('all')"
        >
          {{ t("tools.periodic-table.allCategories") }}
        </button>
        <button
          v-for="cat in ELEMENT_CATEGORIES"
          :key="cat"
          type="button"
          class="hy-chip hy-chip--btn pt-legend-item"
          :class="{ 'hy-chip--active': category === cat }"
          :data-category="cat"
          @click="selectCategory(cat)"
        >
          <span class="pt-dot" :class="`cat-${cat}`"></span>
          {{ t(`tools.periodic-table.categories.${cat}`) }}
        </button>
      </div>
    </section>

    <section class="hy-panel">
      <div class="hy-panel__head">
        <h2>{{ t("tools.periodic-table.tableTitle") }}</h2>
      </div>
      <div class="pt-scroll">
        <div id="pt-table" class="pt-table">
          <div
            v-for="el in mainCells"
            :key="el.number"
            class="pt-slot"
            :style="{ gridColumn: String(el.group), gridRow: String(el.period) }"
          >
            <button
              type="button"
              class="pt-cell"
              :class="[`cat-${el.category}`, { 'pt-cell--dim': !matchSet.has(el.number), 'pt-cell--active': selected?.number === el.number }]"
              :data-symbol="el.symbol"
              :title="`${el.number} ${el.symbol} ${el.name} / ${el.nameEn}`"
              @click="selected = el"
            >
              <span class="pt-num">{{ el.number }}</span>
              <span class="pt-sym">{{ el.symbol }}</span>
              <span class="pt-name">{{ el.name }}</span>
            </button>
          </div>
          <div class="pt-fmark" :style="{ gridColumn: '3', gridRow: '6' }">{{ t("tools.periodic-table.lanthanideRange") }}</div>
          <div class="pt-fmark" :style="{ gridColumn: '3', gridRow: '7' }">{{ t("tools.periodic-table.actinideRange") }}</div>
        </div>

        <div class="pt-row">
          <button
            v-for="(el, index) in lanthanideCells"
            :key="el.number"
            type="button"
            class="pt-cell"
            :class="[`cat-${el.category}`, { 'pt-cell--dim': !matchSet.has(el.number), 'pt-cell--active': selected?.number === el.number }]"
            :style="{ gridColumn: String(index + 3), gridRow: '1' }"
            :data-symbol="el.symbol"
            :title="`${el.number} ${el.symbol} ${el.name} / ${el.nameEn}`"
            @click="selected = el"
          >
            <span class="pt-num">{{ el.number }}</span>
            <span class="pt-sym">{{ el.symbol }}</span>
            <span class="pt-name">{{ el.name }}</span>
          </button>
        </div>
        <div class="pt-row">
          <button
            v-for="(el, index) in actinideCells"
            :key="el.number"
            type="button"
            class="pt-cell"
            :class="[`cat-${el.category}`, { 'pt-cell--dim': !matchSet.has(el.number), 'pt-cell--active': selected?.number === el.number }]"
            :style="{ gridColumn: String(index + 3), gridRow: '1' }"
            :data-symbol="el.symbol"
            :title="`${el.number} ${el.symbol} ${el.name} / ${el.nameEn}`"
            @click="selected = el"
          >
            <span class="pt-num">{{ el.number }}</span>
            <span class="pt-sym">{{ el.symbol }}</span>
            <span class="pt-name">{{ el.name }}</span>
          </button>
        </div>
      </div>
      <p class="hy-note">{{ t("tools.periodic-table.tableNote") }}</p>
    </section>

    <section class="hy-panel">
      <div class="hy-panel__head">
        <h2>{{ t("tools.periodic-table.detailTitle") }}</h2>
      </div>
      <div v-if="selected" id="pt-detail" class="pt-detail">
        <div class="pt-badge" :class="`cat-${selected.category}`">
          <span class="pt-badge__num">{{ selected.number }}</span>
          <span class="pt-badge__sym">{{ selected.symbol }}</span>
          <span class="pt-badge__mass">{{ selected.mass }}</span>
        </div>
        <dl class="hy-kv pt-kv">
          <dt>{{ t("tools.periodic-table.numberLabel") }}</dt>
          <dd class="hy-code">{{ selected.number }}</dd>
          <dt>{{ t("tools.periodic-table.symbolLabel") }}</dt>
          <dd class="hy-code">{{ selected.symbol }}</dd>
          <dt>{{ t("tools.periodic-table.nameLabel") }}</dt>
          <dd>{{ selected.name }}</dd>
          <dt>{{ t("tools.periodic-table.englishNameLabel") }}</dt>
          <dd>{{ selected.nameEn }}</dd>
          <dt>{{ t("tools.periodic-table.massLabel") }}</dt>
          <dd class="hy-code">{{ selected.mass }}</dd>
          <dt>{{ t("tools.periodic-table.categoryLabel") }}</dt>
          <dd>{{ t(`tools.periodic-table.categories.${selected.category}`) }}</dd>
          <dt>{{ t("tools.periodic-table.periodLabel") }}</dt>
          <dd class="hy-code">{{ selected.period }}</dd>
          <dt>{{ t("tools.periodic-table.groupLabel") }}</dt>
          <dd class="hy-code">{{ groupText }}</dd>
        </dl>
      </div>
      <p v-else class="hy-note">{{ t("tools.periodic-table.detailEmpty") }}</p>
      <p class="hy-note">{{ t("tools.periodic-table.note") }}</p>
    </section>
  </div>
</template>

<style scoped>
.pt-legend {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  margin-top: 10px;
}
.pt-legend-item {
  display: inline-flex;
  align-items: center;
  gap: 6px;
}
.pt-dot {
  width: 10px;
  height: 10px;
  border-radius: 3px;
  display: inline-block;
}
.pt-scroll {
  overflow-x: auto;
  padding-bottom: 6px;
}
.pt-table,
.pt-row {
  display: grid;
  grid-template-columns: repeat(18, minmax(40px, 1fr));
  grid-template-rows: repeat(7, 52px);
  gap: 3px;
  min-width: 800px;
}
.pt-row {
  margin-top: 4px;
  grid-template-rows: 52px;
}
.pt-slot {
  display: flex;
}
.pt-cell {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 1px;
  width: 100%;
  height: 100%;
  padding: 2px 1px;
  border: 1px solid rgba(0, 0, 0, 0.12);
  border-radius: 6px;
  color: #1f2937;
  cursor: pointer;
  transition: transform 0.12s ease, opacity 0.12s ease, box-shadow 0.12s ease;
  overflow: hidden;
}
.pt-cell:hover {
  transform: translateY(-1px);
  box-shadow: 0 2px 8px rgba(0, 0, 0, 0.18);
  z-index: 2;
}
.pt-cell--active {
  outline: 2px solid #0f766e;
  outline-offset: 1px;
}
.pt-cell--dim {
  opacity: 0.2;
}
.pt-num {
  font-size: 9px;
  line-height: 1;
  opacity: 0.75;
}
.pt-sym {
  font-size: 15px;
  font-weight: 700;
  line-height: 1.1;
}
.pt-name {
  font-size: 10px;
  line-height: 1.1;
  white-space: nowrap;
}
.pt-fmark {
  display: flex;
  align-items: center;
  justify-content: center;
  border: 1px dashed var(--hy-border);
  border-radius: 6px;
  font-size: 10px;
  color: var(--hy-muted, #64748b);
}
.cat-alkali { background: #ffd9c9; }
.cat-alkaline { background: #ffe8bf; }
.cat-transition { background: #cfe3f7; }
.cat-post { background: #d7ece8; }
.cat-metalloid { background: #d9f0cf; }
.cat-nonmetal { background: #e6f7c8; }
.cat-halogen { background: #f7e3a8; }
.cat-noble { background: #e3d6f7; }
.cat-lanthanide { background: #f6d6ea; }
.cat-actinide { background: #f3d2d2; }
.pt-detail {
  display: flex;
  align-items: flex-start;
  flex-wrap: wrap;
  gap: 18px;
}
.pt-badge {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  width: 116px;
  height: 116px;
  border-radius: 14px;
  color: #1f2937;
  border: 1px solid rgba(0, 0, 0, 0.12);
  flex: none;
}
.pt-badge__num {
  font-size: 12px;
  opacity: 0.8;
}
.pt-badge__sym {
  font-size: 40px;
  font-weight: 800;
  line-height: 1.1;
}
.pt-badge__mass {
  font-size: 12px;
  opacity: 0.8;
}
.pt-kv {
  flex: 1;
  min-width: 240px;
}
</style>
