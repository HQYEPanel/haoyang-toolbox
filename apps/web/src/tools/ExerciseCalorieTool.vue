<script setup lang="ts">
import { computed, ref } from "vue";
import { useI18n } from "vue-i18n";
import {
  EXERCISES,
  EXERCISE_CATEGORIES,
  caloriesBurned,
  riceEquivalentGrams,
  searchExercises,
  type ExerciseCategory,
  type ExerciseItem,
} from "@haoyang/life-tools";

const { t } = useI18n();

const query = ref("");
const category = ref<"all" | ExerciseCategory>("all");
const selected = ref<ExerciseItem | null>(EXERCISES[0] ?? null);
const weight = ref<string | number>(60);
const minutes = ref<string | number>(30);

const list = computed(() => searchExercises(query.value, category.value));

const result = computed<{ kcal: number | null; rice: number; error: string }>(() => {
  const item = selected.value;
  if (!item) return { kcal: null, rice: 0, error: "" };
  const w = Number(String(weight.value ?? "").trim());
  const m = Number(String(minutes.value ?? "").trim());
  try {
    const kcal = caloriesBurned(item.met, w, m);
    return { kcal, rice: riceEquivalentGrams(kcal), error: "" };
  } catch {
    return { kcal: null, rice: 0, error: t("tools.exercise-calorie.errInput") };
  }
});

function selectExercise(item: ExerciseItem): void {
  selected.value = item;
}
</script>

<template>
  <div class="tool-grid">
    <section class="hy-panel">
      <div class="hy-panel__head">
        <h2>{{ t("common.tool.input") }}</h2>
        <span id="exercise-count" class="hy-note">{{ t("tools.exercise-calorie.countLabel", { shown: list.length, total: EXERCISES.length }) }}</span>
      </div>
      <p class="hy-note">{{ t("tools.exercise-calorie.hint") }}</p>
      <div class="hy-field hy-field--plain">
        <label for="exercise-search">{{ t("tools.exercise-calorie.searchLabel") }}</label>
        <input
          id="exercise-search"
          v-model="query"
          class="hy-input"
          type="search"
          autocomplete="off"
          :placeholder="t('tools.exercise-calorie.searchPlaceholder')"
        />
      </div>
      <div id="exercise-cats" class="hy-chips ec-cats">
        <button
          type="button"
          class="hy-chip hy-chip--btn"
          :class="{ 'hy-chip--active': category === 'all' }"
          data-category="all"
          @click="category = 'all'"
        >
          {{ t("tools.exercise-calorie.all") }}
        </button>
        <button
          v-for="cat in EXERCISE_CATEGORIES"
          :key="cat"
          type="button"
          class="hy-chip hy-chip--btn"
          :class="{ 'hy-chip--active': category === cat }"
          :data-category="cat"
          @click="category = cat"
        >
          {{ t(`tools.exercise-calorie.categories.${cat}`) }}
        </button>
      </div>
      <p v-if="list.length === 0" id="exercise-empty" class="hy-note">{{ t("tools.exercise-calorie.empty") }}</p>
      <div v-else id="exercise-list" class="ec-list">
        <button
          v-for="item in list"
          :key="item.name"
          type="button"
          class="ec-item"
          :class="{ 'ec-item--active': selected?.name === item.name }"
          :data-name="item.name"
          @click="selectExercise(item)"
        >
          <span class="ec-item__name">{{ item.name }}</span>
          <span class="ec-item__met hy-code">{{ item.met }} MET</span>
        </button>
      </div>
    </section>

    <section class="hy-panel">
      <div class="hy-panel__head">
        <h2>{{ t("tools.exercise-calorie.resultTitle") }}</h2>
      </div>
      <p v-if="!selected" class="hy-note">{{ t("tools.exercise-calorie.detailEmpty") }}</p>
      <template v-else>
        <div id="exercise-detail">
          <h3 class="ec-name">{{ selected.name }}</h3>
          <p class="hy-note ec-en">
            {{ selected.nameEn }} · {{ t(`tools.exercise-calorie.categories.${selected.category}`) }} ·
            {{ t("tools.exercise-calorie.metLabel") }} {{ selected.met }} MET
          </p>
          <div class="hy-form-row">
            <div class="hy-field hy-field--plain">
              <label for="exercise-weight">{{ t("tools.exercise-calorie.weightLabel") }}</label>
              <input
                id="exercise-weight"
                v-model="weight"
                class="hy-input"
                type="number"
                min="10"
                max="400"
                step="0.5"
                inputmode="decimal"
              />
            </div>
            <div class="hy-field hy-field--plain">
              <label for="exercise-minutes">{{ t("tools.exercise-calorie.minutesLabel") }}</label>
              <input
                id="exercise-minutes"
                v-model="minutes"
                class="hy-input"
                type="number"
                min="1"
                max="1440"
                step="1"
                inputmode="numeric"
              />
            </div>
          </div>
          <p v-if="result.error" id="exercise-error" class="hy-error" role="alert">{{ result.error }}</p>
          <template v-else-if="result.kcal !== null">
            <dl class="hy-kv ec-result">
              <dt>{{ t("tools.exercise-calorie.kcalLabel") }}</dt>
              <dd><span id="exercise-kcal" class="ec-num">{{ result.kcal }}</span> kcal</dd>
              <dt>{{ t("tools.exercise-calorie.riceLabel") }}</dt>
              <dd id="exercise-rice">{{ t("tools.exercise-calorie.riceEquiv", { g: result.rice }) }}</dd>
            </dl>
          </template>
        </div>
      </template>
      <p class="hy-note">{{ t("tools.exercise-calorie.note") }}</p>
    </section>
  </div>
</template>

<style scoped>
.ec-cats {
  margin-top: 8px;
}
.ec-list {
  display: flex;
  flex-direction: column;
  gap: 4px;
  margin-top: 10px;
  max-height: 420px;
  overflow: auto;
  padding-right: 4px;
}
.ec-item {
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
.ec-item:hover {
  border-color: var(--hy-border);
}
.ec-item--active {
  border-color: var(--hy-accent, #16baaa);
  background: rgba(22, 186, 170, 0.12);
}
.ec-item__met {
  font-size: 12px;
  white-space: nowrap;
  opacity: 0.8;
}
.ec-name {
  margin: 0;
  font-size: 18px;
}
.ec-en {
  margin: 4px 0 10px;
}
.ec-result {
  margin-top: 6px;
}
.ec-num {
  font-family: var(--hy-mono);
  font-size: 24px;
  font-weight: 800;
}
</style>
