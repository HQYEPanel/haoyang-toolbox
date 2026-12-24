<script setup lang="ts">
import { computed, onBeforeUnmount, reactive, ref } from "vue";
import { useI18n } from "vue-i18n";
import {
  calcCps,
  createMoveTracker,
  doubleClickGap,
  mouseButtonName,
  type MouseButtonName,
} from "@haoyang/file-tools";

const { t } = useI18n();

const BUTTONS: MouseButtonName[] = ["left", "middle", "right", "back", "forward"];
const CPS_SECONDS = 5;

const pressed = ref<MouseButtonName[]>([]);
const pointer = reactive({ x: 0, y: 0 });
const wheel = reactive({ up: 0, down: 0, delta: 0 });
const lastGap = ref<number | null>(null);
let lastLeftAt: number | null = null;
let logId = 0;
const log = ref<{ id: number; name: MouseButtonName; action: "down" | "up"; gap: number | null }[]>([]);
const tracker = createMoveTracker();
const moveStats = reactive(tracker.snapshot());

const cpsPhase = ref<"idle" | "running" | "done">("idle");
const cpsClicks = ref(0);
const cpsRemaining = ref(CPS_SECONDS);
const cpsResult = ref<number | null>(null);
let cpsTimer = 0;
let cpsStartedAt = 0;

function pushLog(entry: { name: MouseButtonName; action: "down" | "up"; gap: number | null }): void {
  log.value.unshift({ id: (logId += 1), ...entry });
  if (log.value.length > 8) log.value = log.value.slice(0, 8);
}

function onMove(event: MouseEvent): void {
  const target = event.currentTarget as HTMLElement;
  const rect = target.getBoundingClientRect();
  const x = event.clientX - rect.left;
  const y = event.clientY - rect.top;
  pointer.x = Math.round(x);
  pointer.y = Math.round(y);
  const snapshot = tracker.add(x, y, event.timeStamp);
  moveStats.moves = snapshot.moves;
  moveStats.distance = snapshot.distance;
  moveStats.maxSpeed = snapshot.maxSpeed;
  moveStats.avgSpeed = snapshot.avgSpeed;
}

function onDown(event: MouseEvent): void {
  event.preventDefault();
  const name = mouseButtonName(event.button);
  if (name === "other") return;
  if (!pressed.value.includes(name)) pressed.value = [...pressed.value, name];
  let gap: number | null = null;
  if (name === "left") {
    gap = doubleClickGap(lastLeftAt, event.timeStamp);
    if (gap !== null) lastGap.value = gap;
    lastLeftAt = event.timeStamp;
  }
  pushLog({ name, action: "down", gap });
}

function onUp(event: MouseEvent): void {
  const name = mouseButtonName(event.button);
  if (name === "other") return;
  pressed.value = pressed.value.filter((item) => item !== name);
  pushLog({ name, action: "up", gap: null });
}

function onWheel(event: WheelEvent): void {
  event.preventDefault();
  wheel.delta = Math.round(event.deltaY);
  if (event.deltaY < 0) wheel.up += 1;
  else if (event.deltaY > 0) wheel.down += 1;
}

function onLeave(): void {
  pressed.value = [];
}

function stopCps(): void {
  window.clearInterval(cpsTimer);
  cpsTimer = 0;
}

function startCps(): void {
  stopCps();
  cpsClicks.value = 0;
  cpsResult.value = null;
  cpsRemaining.value = CPS_SECONDS;
  cpsPhase.value = "running";
  cpsStartedAt = performance.now();
  cpsTimer = window.setInterval(() => {
    const elapsed = performance.now() - cpsStartedAt;
    const left = Math.max(0, CPS_SECONDS * 1000 - elapsed);
    cpsRemaining.value = Math.ceil(left / 100) / 10;
    if (left <= 0) {
      stopCps();
      cpsPhase.value = "done";
      cpsRemaining.value = 0;
      cpsResult.value = calcCps(cpsClicks.value, elapsed);
    }
  }, 100);
}

function onCpsPad(): void {
  if (cpsPhase.value === "running") cpsClicks.value += 1;
}

function resetAll(): void {
  pressed.value = [];
  wheel.up = 0;
  wheel.down = 0;
  wheel.delta = 0;
  lastGap.value = null;
  lastLeftAt = null;
  log.value = [];
  tracker.reset();
  const zero = tracker.snapshot();
  moveStats.moves = zero.moves;
  moveStats.distance = zero.distance;
  moveStats.maxSpeed = zero.maxSpeed;
  moveStats.avgSpeed = zero.avgSpeed;
  pointer.x = 0;
  pointer.y = 0;
  stopCps();
  cpsPhase.value = "idle";
  cpsClicks.value = 0;
  cpsRemaining.value = CPS_SECONDS;
  cpsResult.value = null;
}

const cpsPadDisabled = computed(() => cpsPhase.value !== "running");

onBeforeUnmount(stopCps);
</script>

<template>
  <div class="tool-stack">
    <section class="hy-panel">
      <div class="hy-panel__head">
        <h2>{{ t("tools.mouse-test.padTitle") }}</h2>
        <div class="hy-panel__actions">
          <button id="mouse-reset" type="button" class="hy-btn hy-btn--ghost" @click="resetAll">{{ t("tools.mouse-test.reset") }}</button>
        </div>
      </div>
      <p class="hy-note">{{ t("tools.mouse-test.hint") }}</p>
      <div class="ms-states">
        <span
          v-for="name in BUTTONS"
          :key="name"
          class="hy-chip ms-state"
          :class="{ 'ms-state--on': pressed.includes(name) }"
          :data-button="name"
        >
          {{ t(`tools.mouse-test.buttons.${name}`) }}
        </span>
      </div>
      <div
        id="mouse-pad"
        class="ms-pad"
        @mousedown="onDown"
        @mouseup="onUp"
        @mouseleave="onLeave"
        @contextmenu.prevent
        @auxclick.prevent
        @wheel.prevent="onWheel"
        @mousemove="onMove"
      >
        <span class="ms-pad__title">{{ t("tools.mouse-test.padHint") }}</span>
        <span class="ms-pad__pos hy-code">{{ pointer.x }}, {{ pointer.y }}</span>
      </div>
      <div class="ms-stats">
        <div class="ms-stat">
          <span class="hy-note">{{ t("tools.mouse-test.wheelLabel") }}</span>
          <span id="mouse-wheel-up" class="ms-val hy-code">{{ t("tools.mouse-test.wheelUp") }} {{ wheel.up }}</span>
          <span id="mouse-wheel-down" class="ms-val hy-code">{{ t("tools.mouse-test.wheelDown") }} {{ wheel.down }}</span>
          <span class="hy-note hy-code">deltaY {{ wheel.delta }}</span>
        </div>
        <div class="ms-stat">
          <span class="hy-note">{{ t("tools.mouse-test.doubleGap") }}</span>
          <span id="mouse-gap" class="ms-val hy-code">
            {{ lastGap === null ? t("tools.mouse-test.noGap") : `${Math.round(lastGap)} ${t("tools.mouse-test.unitMs")}` }}
          </span>
        </div>
      </div>
    </section>

    <section class="hy-panel">
      <div class="hy-panel__head">
        <h2>{{ t("tools.mouse-test.logTitle") }}</h2>
      </div>
      <p id="mouse-log-empty" class="hy-note">{{ log.length === 0 ? t("tools.mouse-test.logEmpty") : "" }}</p>
      <ul v-if="log.length" id="mouse-log" class="ms-log">
        <li v-for="item in log" :key="item.id" class="hy-code">
          <span class="ms-log__act" :class="`ms-log__act--${item.action}`">{{ t(`tools.mouse-test.actions.${item.action}`) }}</span>
          <span>{{ t(`tools.mouse-test.buttons.${item.name}`) }}</span>
          <span v-if="item.gap !== null" class="hy-note">+{{ Math.round(item.gap) }} {{ t("tools.mouse-test.unitMs") }}</span>
        </li>
      </ul>
    </section>

    <section class="hy-panel">
      <div class="hy-panel__head">
        <h2>{{ t("tools.mouse-test.moveTitle") }}</h2>
      </div>
      <dl class="hy-kv">
        <dt>{{ t("tools.mouse-test.movesLabel") }}</dt>
        <dd id="mouse-moves" class="hy-code">{{ moveStats.moves }}</dd>
        <dt>{{ t("tools.mouse-test.distanceLabel") }}</dt>
        <dd id="mouse-distance" class="hy-code">{{ moveStats.distance }} {{ t("tools.mouse-test.unitPx") }}</dd>
        <dt>{{ t("tools.mouse-test.maxSpeedLabel") }}</dt>
        <dd class="hy-code">{{ moveStats.maxSpeed }} {{ t("tools.mouse-test.unitPxS") }}</dd>
        <dt>{{ t("tools.mouse-test.avgSpeedLabel") }}</dt>
        <dd class="hy-code">{{ moveStats.avgSpeed }} {{ t("tools.mouse-test.unitPxS") }}</dd>
      </dl>
      <p class="hy-note">{{ t("tools.mouse-test.moveNote") }}</p>
    </section>

    <section class="hy-panel">
      <div class="hy-panel__head">
        <h2>{{ t("tools.mouse-test.cpsTitle") }}</h2>
        <div class="hy-panel__actions">
          <button id="mouse-cps-start" type="button" class="hy-btn hy-btn--primary" :disabled="cpsPhase === 'running'" @click="startCps">
            {{ cpsPhase === "running" ? t("tools.mouse-test.cpsRunning", { s: cpsRemaining }) : t("tools.mouse-test.cpsStart") }}
          </button>
        </div>
      </div>
      <p class="hy-note">{{ t("tools.mouse-test.cpsHint", { s: CPS_SECONDS }) }}</p>
      <button
        id="mouse-cps-pad"
        type="button"
        class="ms-cps"
        :disabled="cpsPadDisabled"
        @click="onCpsPad"
      >
        {{ cpsPhase === "running" ? t("tools.mouse-test.cpsPad") : t("tools.mouse-test.cpsIdle") }}
      </button>
      <div class="ms-cps-result">
        <span class="hy-note">{{ t("tools.mouse-test.cpsClicks") }}</span>
        <span id="mouse-cps-clicks" class="hy-code ms-val">{{ cpsClicks }}</span>
        <template v-if="cpsResult !== null">
          <span class="hy-note">{{ t("tools.mouse-test.cpsResultLabel") }}</span>
          <span id="mouse-cps-result" class="hy-code ms-val">{{ cpsResult }} {{ t("tools.mouse-test.unitCps") }}</span>
        </template>
      </div>
    </section>
  </div>
</template>

<style scoped>
.ms-states {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  margin-bottom: 10px;
}
.ms-state {
  min-width: 72px;
  justify-content: center;
  transition: background 0.1s ease, color 0.1s ease;
}
.ms-state--on {
  background: var(--hy-accent, #16baaa);
  color: #ffffff;
  border-color: transparent;
}
.ms-pad {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 8px;
  height: 180px;
  border: 1px dashed var(--hy-border);
  border-radius: 12px;
  background: rgba(127, 127, 127, 0.06);
  user-select: none;
  cursor: crosshair;
}
.ms-pad__pos {
  font-size: 18px;
  font-weight: 700;
}
.ms-stats {
  display: flex;
  flex-wrap: wrap;
  gap: 18px;
  margin-top: 12px;
}
.ms-stat {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 8px;
}
.ms-val {
  font-size: 16px;
  font-weight: 700;
}
.ms-log {
  list-style: none;
  margin: 0;
  padding: 0;
  display: flex;
  flex-direction: column;
  gap: 4px;
  font-size: 13px;
}
.ms-log li {
  display: flex;
  align-items: center;
  gap: 8px;
}
.ms-log__act {
  display: inline-block;
  min-width: 44px;
  padding: 1px 6px;
  border-radius: 5px;
  text-align: center;
  font-size: 11px;
  background: rgba(127, 127, 127, 0.16);
}
.ms-log__act--down {
  background: rgba(22, 186, 170, 0.22);
}
.ms-cps {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 100%;
  height: 110px;
  border: 1px solid var(--hy-border);
  border-radius: 12px;
  background: rgba(127, 127, 127, 0.06);
  color: inherit;
  font-size: 16px;
  font-weight: 700;
  cursor: pointer;
  user-select: none;
}
.ms-cps:disabled {
  cursor: not-allowed;
  opacity: 0.65;
}
.ms-cps:not(:disabled):active {
  background: rgba(22, 186, 170, 0.18);
}
.ms-cps-result {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 8px;
  margin-top: 10px;
}
</style>
