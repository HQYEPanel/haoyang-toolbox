<script setup lang="ts">
import { computed, ref } from "vue";
import { useI18n } from "vue-i18n";
import {
  MATH_MAX_OPTIONS,
  MATH_OPS,
  generateQuiz,
  multiplicationRow,
  scoreMathQuiz,
  type MathOp,
  type MathQuestion,
  type MathQuizScore,
} from "@haoyang/life-tools";

const { t } = useI18n();

const COUNT_OPTIONS = [10, 20, 30];

const mode = ref<"practice" | "table">("practice");
const phase = ref<"intro" | "testing" | "done">("intro");
const kinds = ref<MathOp[]>(["add", "sub"]);
const max = ref(10);
const count = ref(10);
const questions = ref<MathQuestion[]>([]);
const index = ref(0);
const input = ref("");
const answers = ref<string[]>([]);
const result = ref<MathQuizScore | null>(null);
const error = ref("");

const current = computed<MathQuestion | null>(() => questions.value[index.value] ?? null);
const tableRows = computed(() => {
  const rows: { a: number; facts: { a: number; b: number; product: number }[] }[] = [];
  for (let a = 1; a <= 9; a += 1) rows.push({ a, facts: multiplicationRow(a) });
  return rows;
});

function toggleKind(op: MathOp): void {
  if (phase.value === "testing") return;
  kinds.value = kinds.value.includes(op)
    ? kinds.value.filter((item) => item !== op)
    : MATH_OPS.filter((item) => item === op || kinds.value.includes(item));
  if (error.value) error.value = "";
}

function start(): void {
  if (kinds.value.length === 0) {
    error.value = t("tools.math-practice.errKinds");
    return;
  }
  error.value = "";
  questions.value = generateQuiz(kinds.value, Number(max.value), Number(count.value));
  answers.value = [];
  index.value = 0;
  input.value = "";
  result.value = null;
  phase.value = "testing";
}

function submit(): void {
  if (phase.value !== "testing" || !current.value) return;
  const next = [...answers.value, input.value];
  answers.value = next;
  if (index.value + 1 >= questions.value.length) {
    result.value = scoreMathQuiz(questions.value, next);
    phase.value = "done";
    return;
  }
  index.value += 1;
  input.value = "";
}

function reset(): void {
  phase.value = "intro";
  questions.value = [];
  answers.value = [];
  index.value = 0;
  input.value = "";
  result.value = null;
  error.value = "";
}
</script>

<template>
  <div class="tool-stack">
    <section class="hy-panel">
      <div class="hy-panel__head">
        <h2>{{ t("tools.math-practice.title") }}</h2>
        <div class="hy-chips">
          <button
            id="mp-tab-practice"
            type="button"
            class="hy-chip hy-chip--btn"
            :class="{ 'hy-chip--active': mode === 'practice' }"
            @click="mode = 'practice'"
          >
            {{ t("tools.math-practice.tabs.practice") }}
          </button>
          <button
            id="mp-tab-table"
            type="button"
            class="hy-chip hy-chip--btn"
            :class="{ 'hy-chip--active': mode === 'table' }"
            @click="mode = 'table'"
          >
            {{ t("tools.math-practice.tabs.table") }}
          </button>
        </div>
      </div>

      <template v-if="mode === 'practice'">
        <p class="hy-note">{{ t("tools.math-practice.hint") }}</p>

        <template v-if="phase === 'intro'">
          <div class="hy-field hy-field--plain">
            <label>{{ t("tools.math-practice.opsLabel") }}</label>
            <div id="mp-kinds" class="hy-chips">
              <button
                v-for="op in MATH_OPS"
                :key="op"
                type="button"
                class="hy-chip hy-chip--btn"
                :class="{ 'hy-chip--active': kinds.includes(op) }"
                :data-op="op"
                @click="toggleKind(op)"
              >
                {{ t(`tools.math-practice.ops.${op}`) }}
              </button>
            </div>
          </div>
          <div class="hy-form-row">
            <div class="hy-field hy-field--plain">
              <label for="mp-max">{{ t("tools.math-practice.maxLabel") }}</label>
              <select id="mp-max" v-model="max" class="hy-select">
                <option v-for="n in MATH_MAX_OPTIONS" :key="n" :value="n">{{ t("tools.math-practice.maxOption", { n }) }}</option>
              </select>
            </div>
            <div class="hy-field hy-field--plain">
              <label for="mp-count">{{ t("tools.math-practice.countLabel") }}</label>
              <select id="mp-count" v-model="count" class="hy-select">
                <option v-for="n in COUNT_OPTIONS" :key="n" :value="n">{{ t("tools.math-practice.countOption", { n }) }}</option>
              </select>
            </div>
          </div>
          <p v-if="error" id="mp-error" class="hy-error" role="alert">{{ error }}</p>
          <button id="mp-start" type="button" class="hy-btn hy-btn--primary" @click="start">
            {{ t("tools.math-practice.start") }}
          </button>
          <p class="hy-note">{{ t("tools.math-practice.note") }}</p>
        </template>

        <template v-else-if="phase === 'testing' && current">
          <p id="mp-progress" class="hy-note">{{ t("tools.math-practice.progress", { current: index + 1, total: questions.length }) }}</p>
          <div id="mp-question" class="mp-question hy-code">{{ current.text }}</div>
          <div class="mp-answer-row">
            <div class="hy-field hy-field--plain mp-input-field">
              <label for="mp-input">{{ t("tools.math-practice.inputLabel") }}</label>
              <input
                id="mp-input"
                v-model="input"
                class="hy-input mp-input"
                type="text"
                inputmode="numeric"
                maxlength="4"
                autocomplete="off"
                :placeholder="t('tools.math-practice.inputPlaceholder')"
                @keyup.enter="submit"
              />
            </div>
            <button id="mp-submit" type="button" class="hy-btn hy-btn--primary" @click="submit">
              {{ t("tools.math-practice.submit") }}
            </button>
          </div>
        </template>

        <template v-else-if="phase === 'done' && result">
          <p id="mp-score" class="mp-score">{{ result.correct }} / {{ result.total }}</p>
          <p id="mp-verdict" class="mp-verdict">
            {{ result.wrong.length === 0 ? t("tools.math-practice.allRight") : t("tools.math-practice.someWrong") }}
          </p>
          <div v-if="result.wrong.length > 0" id="mp-wrong" class="mp-wrong">
            <h3 class="mp-wrong__title">{{ t("tools.math-practice.wrongTitle") }}</h3>
            <table class="hy-table">
              <thead>
                <tr>
                  <th scope="col">{{ t("tools.math-practice.questionCol") }}</th>
                  <th scope="col">{{ t("tools.math-practice.givenCol") }}</th>
                  <th scope="col">{{ t("tools.math-practice.answerCol") }}</th>
                </tr>
              </thead>
              <tbody>
                <tr v-for="item in result.wrong" :key="item.index">
                  <td class="hy-code">{{ item.question.text }}</td>
                  <td class="hy-code">{{ item.given || t("tools.math-practice.unanswered") }}</td>
                  <td class="hy-code">{{ item.question.answer }}</td>
                </tr>
              </tbody>
            </table>
          </div>
          <button id="mp-restart" type="button" class="hy-btn hy-btn--primary" @click="reset">
            {{ t("tools.math-practice.restart") }}
          </button>
        </template>
      </template>

      <template v-else>
        <p class="hy-note">{{ t("tools.math-practice.tableHint") }}</p>
        <div id="mp-table" class="mt-table">
          <div v-for="row in tableRows" :key="row.a" class="mt-row">
            <span class="mt-head">{{ row.a }}</span>
            <span v-for="fact in row.facts" :key="fact.b" class="mt-cell hy-code">{{ fact.b }}×{{ fact.a }}={{ fact.product }}</span>
          </div>
        </div>
        <p class="hy-note">{{ t("tools.math-practice.tableNote") }}</p>
      </template>
    </section>
  </div>
</template>

<style scoped>
.mp-question {
  margin: 14px 0;
  font-size: 34px;
  font-weight: 800;
  letter-spacing: 0.04em;
}
.mp-answer-row {
  display: flex;
  align-items: flex-end;
  flex-wrap: wrap;
  gap: 12px;
}
.mp-input-field {
  flex: 0 0 auto;
}
.mp-input {
  width: 120px;
  text-align: center;
  font-size: 22px;
  font-weight: 700;
}
.mp-score {
  margin: 8px 0 4px;
  font-size: 34px;
  font-weight: 800;
}
.mp-verdict {
  margin: 0 0 10px;
  font-weight: 600;
}
.mp-wrong {
  margin-bottom: 12px;
}
.mp-wrong__title {
  margin: 0 0 6px;
  font-size: 15px;
}
.mt-table {
  display: flex;
  flex-direction: column;
  gap: 6px;
  margin: 10px 0;
  overflow-x: auto;
}
.mt-row {
  display: flex;
  align-items: center;
  gap: 6px;
  white-space: nowrap;
}
.mt-head {
  flex: none;
  width: 26px;
  font-weight: 700;
  text-align: center;
  opacity: 0.7;
}
.mt-cell {
  display: inline-block;
  padding: 5px 8px;
  border: 1px solid var(--hy-border);
  border-radius: 7px;
  background: var(--hy-surface);
  font-size: 13px;
}
</style>
