<script setup lang="ts">
import { computed, ref } from "vue";
import { useI18n } from "vue-i18n";
import {
  FOODS,
  FOOD_CATEGORIES,
  nutritionFor,
  searchFoods,
  type FoodCategory,
  type FoodItem,
} from "@haoyang/life-tools";

const { t } = useI18n();

const query = ref("");
const category = ref<"all" | FoodCategory>("all");
const selected = ref<FoodItem | null>(FOODS[0] ?? null);
const grams = ref<string | number>(selected.value?.serving ?? 100);

const list = computed(() => searchFoods(query.value, category.value));

const nutrition = computed<{ data: ReturnType<typeof nutritionFor> | null; error: string }>(() => {
  const food = selected.value;
  if (!food) return { data: null, error: "" };
  const raw = String(grams.value ?? "").trim();
  const value = Number(raw);
  if (!raw || !Number.isFinite(value) || value <= 0 || value > 10000) {
    return { data: null, error: t("tools.food-calorie.errGrams") };
  }
  try {
    return { data: nutritionFor(food, value), error: "" };
  } catch {
    return { data: null, error: t("tools.food-calorie.errGrams") };
  }
});

function selectFood(item: FoodItem): void {
  selected.value = item;
  grams.value = item.serving;
}

function useServing(): void {
  if (selected.value) grams.value = selected.value.serving;
}
</script>

<template>
  <div class="tool-grid">
    <section class="hy-panel">
      <div class="hy-panel__head">
        <h2>{{ t("common.tool.input") }}</h2>
        <span id="food-count" class="hy-note">{{ t("tools.food-calorie.countLabel", { shown: list.length, total: FOODS.length }) }}</span>
      </div>
      <p class="hy-note">{{ t("tools.food-calorie.hint") }}</p>
      <div class="hy-field hy-field--plain">
        <label for="food-search">{{ t("tools.food-calorie.searchLabel") }}</label>
        <input
          id="food-search"
          v-model="query"
          class="hy-input"
          type="search"
          autocomplete="off"
          :placeholder="t('tools.food-calorie.searchPlaceholder')"
        />
      </div>
      <div id="food-cats" class="hy-chips fc-cats">
        <button
          type="button"
          class="hy-chip hy-chip--btn"
          :class="{ 'hy-chip--active': category === 'all' }"
          data-category="all"
          @click="category = 'all'"
        >
          {{ t("tools.food-calorie.allCategories") }}
        </button>
        <button
          v-for="cat in FOOD_CATEGORIES"
          :key="cat"
          type="button"
          class="hy-chip hy-chip--btn"
          :class="{ 'hy-chip--active': category === cat }"
          :data-category="cat"
          @click="category = cat"
        >
          {{ t(`tools.food-calorie.categories.${cat}`) }}
        </button>
      </div>
      <p v-if="list.length === 0" id="food-empty" class="hy-note">{{ t("tools.food-calorie.empty") }}</p>
      <div v-else id="food-list" class="fc-list">
        <button
          v-for="item in list"
          :key="item.name"
          type="button"
          class="fc-item"
          :class="{ 'fc-item--active': selected?.name === item.name }"
          :data-name="item.name"
          @click="selectFood(item)"
        >
          <span class="fc-item__name">{{ item.name }}</span>
          <span class="fc-item__kcal hy-code">{{ item.kcal }} kcal</span>
        </button>
      </div>
    </section>

    <section class="hy-panel">
      <div class="hy-panel__head">
        <h2>{{ t("tools.food-calorie.resultTitle") }}</h2>
      </div>
      <p v-if="!selected" id="food-detail-empty" class="hy-note">{{ t("tools.food-calorie.detailEmpty") }}</p>
      <template v-else>
        <div id="food-detail" class="fc-detail">
          <h3 class="fc-detail__name">{{ selected.name }}</h3>
          <p class="hy-note fc-detail__en">{{ selected.nameEn }} · {{ t(`tools.food-calorie.categories.${selected.category}`) }}</p>
          <dl class="hy-kv">
            <dt>{{ t("tools.food-calorie.per100") }}</dt>
            <dd class="hy-code">
              {{ selected.kcal }} kcal · {{ t("tools.food-calorie.proteinLabel") }} {{ selected.protein }} g ·
              {{ t("tools.food-calorie.fatLabel") }} {{ selected.fat }} g · {{ t("tools.food-calorie.carbsLabel") }} {{ selected.carbs }} g
            </dd>
          </dl>
          <div class="fc-grams">
            <div class="hy-field hy-field--plain fc-grams__field">
              <label for="food-grams">{{ t("tools.food-calorie.gramsLabel") }}</label>
              <input
                id="food-grams"
                v-model="grams"
                class="hy-input"
                type="number"
                min="1"
                max="10000"
                step="1"
                inputmode="numeric"
              />
            </div>
            <button id="food-serving" type="button" class="hy-btn hy-btn--ghost" @click="useServing">
              {{ t("tools.food-calorie.useServing", { g: selected.serving }) }}
            </button>
          </div>
          <p v-if="nutrition.error" id="food-error" class="hy-error" role="alert">{{ nutrition.error }}</p>
          <dl v-else-if="nutrition.data" class="hy-kv fc-result">
            <dt>{{ t("tools.food-calorie.kcalLabel") }}</dt>
            <dd><span id="food-kcal" class="fc-num">{{ nutrition.data.kcal }}</span> kcal</dd>
            <dt>{{ t("tools.food-calorie.proteinLabel") }}</dt>
            <dd><span id="food-protein" class="hy-code">{{ nutrition.data.protein }}</span> g</dd>
            <dt>{{ t("tools.food-calorie.fatLabel") }}</dt>
            <dd><span id="food-fat" class="hy-code">{{ nutrition.data.fat }}</span> g</dd>
            <dt>{{ t("tools.food-calorie.carbsLabel") }}</dt>
            <dd><span id="food-carbs" class="hy-code">{{ nutrition.data.carbs }}</span> g</dd>
          </dl>
        </div>
      </template>
      <p class="hy-note">{{ t("tools.food-calorie.note") }}</p>
    </section>
  </div>
</template>

<style scoped>
.fc-cats {
  margin-top: 8px;
}
.fc-list {
  display: flex;
  flex-direction: column;
  gap: 4px;
  margin-top: 10px;
  max-height: 430px;
  overflow: auto;
  padding-right: 4px;
}
.fc-item {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  padding: 8px 10px;
  border: 1px solid transparent;
  border-radius: 8px;
  background: rgba(127, 127, 127, 0.06);
  color: inherit;
  cursor: pointer;
  text-align: left;
}
.fc-item:hover {
  border-color: var(--hy-border);
}
.fc-item--active {
  border-color: var(--hy-accent, #16baaa);
  background: rgba(22, 186, 170, 0.12);
}
.fc-item__kcal {
  font-size: 12px;
  white-space: nowrap;
  opacity: 0.8;
}
.fc-detail__name {
  margin: 0;
  font-size: 18px;
}
.fc-detail__en {
  margin: 4px 0 10px;
}
.fc-grams {
  display: flex;
  align-items: flex-end;
  flex-wrap: wrap;
  gap: 10px;
  margin: 10px 0;
}
.fc-grams__field {
  flex: 0 0 auto;
}
.fc-result {
  margin-top: 6px;
}
.fc-num {
  font-family: var(--hy-mono);
  font-size: 22px;
  font-weight: 800;
}
</style>
