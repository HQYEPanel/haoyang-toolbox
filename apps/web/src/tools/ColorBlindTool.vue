<script setup lang="ts">
import { computed, nextTick, ref, watch } from "vue";
import { useI18n } from "vue-i18n";
import {
  generatePlate,
  pickPlateRound,
  scorePlateTest,
  type ColorDot,
  type PlatePalette,
  type PlateScore,
} from "@haoyang/life-tools";

const { t } = useI18n();

const PLATE_SIZE = 240;
const SCALE = 2;

interface RoundPlate {
  number: string;
  palette: PlatePalette;
  seed: number;
}

const phase = ref<"intro" | "testing" | "done">("intro");
const plates = ref<RoundPlate[]>([]);
const index = ref(0);
const input = ref("");
const answers = ref<string[]>([]);
const score = ref<PlateScore | null>(null);
const canvasRef = ref<HTMLCanvasElement | null>(null);

const current = computed<RoundPlate | null>(() => plates.value[index.value] ?? null);
const dots = computed<ColorDot[]>(() =>
  current.value
    ? generatePlate(current.value.seed, current.value.number, current.value.palette, { size: PLATE_SIZE })
    : [],
);

const verdict = computed(() => {
  const result = score.value;
  if (!result || result.total === 0) return "";
  const ratio = result.correct / result.total;
  if (ratio >= 0.8) return t("tools.color-blind.resultGood");
  if (ratio >= 0.5) return t("tools.color-blind.resultMaybe");
  return t("tools.color-blind.resultBad");
});

function draw(): void {
  const canvas = canvasRef.value;
  if (!canvas || !current.value) return;
  const ctx = canvas.getContext("2d");
  if (!ctx) return;
  canvas.width = PLATE_SIZE * SCALE;
  canvas.height = PLATE_SIZE * SCALE;
  ctx.setTransform(SCALE, 0, 0, SCALE, 0, 0);
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, PLATE_SIZE, PLATE_SIZE);
  for (const dot of dots.value) {
    ctx.beginPath();
    ctx.arc(dot.x, dot.y, dot.r, 0, Math.PI * 2);
    ctx.fillStyle = dot.color;
    ctx.fill();
  }
}

watch(
  () => [phase.value, index.value] as const,
  async () => {
    if (phase.value !== "testing") return;
    await nextTick();
    draw();
  },
);

function start(): void {
  const seed = (Date.now() ^ Math.floor(Math.random() * 0x7fffffff)) >>> 0;
  plates.value = pickPlateRound(seed, 6);
  index.value = 0;
  input.value = "";
  answers.value = [];
  score.value = null;
  phase.value = "testing";
}

function answer(value: string | null): void {
  if (phase.value !== "testing" || !current.value) return;
  const next = [...answers.value, value === null ? "" : value];
  answers.value = next;
  if (index.value + 1 >= plates.value.length) {
    score.value = scorePlateTest(next, plates.value.map((item) => item.number));
    phase.value = "done";
    return;
  }
  index.value += 1;
  input.value = "";
}
</script>

<template>
  <div class="tool-grid">
    <section class="hy-panel">
      <div class="hy-panel__head">
        <h2>{{ t("tools.color-blind.testTitle") }}</h2>
        <span v-if="phase === 'testing'" id="cb-progress" class="hy-note">
          {{ t("tools.color-blind.progress", { current: index + 1, total: plates.length }) }}
        </span>
      </div>
      <p class="hy-note">{{ t("tools.color-blind.hint") }}</p>

      <template v-if="phase === 'intro'">
        <p class="hy-note">{{ t("tools.color-blind.introNote") }}</p>
        <button id="cb-start" type="button" class="hy-btn hy-btn--primary" @click="start">
          {{ t("tools.color-blind.start") }}
        </button>
      </template>

      <template v-else-if="phase === 'testing'">
        <div class="cb-stage">
          <canvas
            id="cb-canvas"
            ref="canvasRef"
            class="cb-canvas"
            :width="PLATE_SIZE * SCALE"
            :height="PLATE_SIZE * SCALE"
            role="img"
            :aria-label="t('tools.color-blind.canvasAlt', { n: index + 1 })"
          ></canvas>
        </div>
        <div class="cb-form">
          <div class="hy-field hy-field--plain cb-field">
            <label for="cb-input">{{ t("tools.color-blind.inputLabel") }}</label>
            <input
              id="cb-input"
              v-model="input"
              class="hy-input cb-input"
              type="text"
              inputmode="numeric"
              maxlength="2"
              autocomplete="off"
              spellcheck="false"
              :placeholder="t('tools.color-blind.inputPlaceholder')"
              @keyup.enter="answer(input)"
            />
          </div>
          <button id="cb-submit" type="button" class="hy-btn hy-btn--primary" @click="answer(input)">
            {{ t("tools.color-blind.submit") }}
          </button>
          <button id="cb-skip" type="button" class="hy-btn hy-btn--ghost" @click="answer(null)">
            {{ t("tools.color-blind.skip") }}
          </button>
        </div>
        <p class="hy-note">{{ t("tools.color-blind.cannotTellHint") }}</p>
      </template>

      <template v-else>
        <p id="cb-score" class="cb-score">{{ score?.correct ?? 0 }} / {{ score?.total ?? 0 }}</p>
        <p id="cb-verdict" class="cb-verdict">{{ verdict }}</p>
        <button id="cb-restart" type="button" class="hy-btn hy-btn--primary" @click="start">
          {{ t("tools.color-blind.restart") }}
        </button>
      </template>
    </section>

    <section class="hy-panel">
      <div class="hy-panel__head">
        <h2>{{ t("tools.color-blind.resultTitle") }}</h2>
      </div>
      <template v-if="phase === 'done' && score">
        <h3 class="cb-sub">{{ t("tools.color-blind.detailsTitle") }}</h3>
        <ol id="cb-details" class="cb-details">
          <li v-for="(item, i) in score.details" :key="i" :class="item.ok ? 'cb-ok' : 'cb-bad'">
            <span class="cb-q">{{ t("tools.color-blind.question", { n: i + 1 }) }}</span>
            <span class="hy-code">{{ item.expected }}</span>
            <span class="cb-given">
              {{ t("tools.color-blind.yourAnswer") }}: {{ item.given || t("tools.color-blind.unanswered") }}
            </span>
            <span class="cb-mark">{{ item.ok ? t("tools.color-blind.markOk") : t("tools.color-blind.markBad") }}</span>
          </li>
        </ol>
      </template>
      <p v-else class="hy-note">{{ t("tools.color-blind.resultEmpty") }}</p>
      <p id="cb-note" class="hy-note">{{ t("tools.color-blind.note") }}</p>
    </section>
  </div>
</template>

<style scoped>
.cb-stage {
  display: flex;
  justify-content: center;
  margin: 8px 0 14px;
}
.cb-canvas {
  width: 300px;
  height: 300px;
  max-width: 100%;
  border-radius: 12px;
  border: 1px solid var(--hy-border);
  background: #ffffff;
}
.cb-form {
  display: flex;
  align-items: flex-end;
  flex-wrap: wrap;
  gap: 10px;
}
.cb-field {
  flex: 0 0 auto;
}
.cb-input {
  width: 132px;
  text-align: center;
  font-size: 20px;
  font-weight: 700;
}
.cb-score {
  margin: 6px 0 4px;
  font-size: 34px;
  font-weight: 800;
  letter-spacing: 0.02em;
}
.cb-verdict {
  margin: 0 0 12px;
  font-size: 15px;
  font-weight: 600;
}
.cb-sub {
  margin: 4px 0 8px;
  font-size: 15px;
}
.cb-details {
  list-style: none;
  margin: 0 0 8px;
  padding: 0;
  display: flex;
  flex-direction: column;
  gap: 6px;
}
.cb-details li {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 10px;
  padding: 8px 10px;
  border: 1px solid var(--hy-border);
  border-radius: 8px;
  font-size: 13px;
}
.cb-ok {
  border-left: 3px solid #1a7f37;
}
.cb-bad {
  border-left: 3px solid #b42318;
}
.cb-q {
  font-weight: 600;
}
.cb-given {
  opacity: 0.85;
}
.cb-mark {
  margin-left: auto;
  font-weight: 700;
}
.cb-ok .cb-mark {
  color: #1a7f37;
}
.cb-bad .cb-mark {
  color: #b42318;
}
</style>
