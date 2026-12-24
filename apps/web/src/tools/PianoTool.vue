<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref } from "vue";
import { useI18n } from "vue-i18n";
import { midiToFreq, PIANO_KEYS } from "@haoyang/life-tools";

const { t } = useI18n();

const WHITE_W = 42;
const BLACK_W = 26;

const held = ref<number[]>([]);
let ctxRef: AudioContext | null = null;
const voices = new Map<number, { osc: OscillatorNode; gain: GainNode }>();

const whites = PIANO_KEYS.filter((key) => !key.black);
const blacks = PIANO_KEYS.filter((key) => key.black).map((key) => ({
  ...key,
  before: PIANO_KEYS.filter((item) => !item.black && item.midi < key.midi).length,
}));

const boardWidth = computed(() => whites.length * WHITE_W);

function isHeld(midi: number): boolean {
  return held.value.includes(midi);
}

function ensureContext(): AudioContext {
  const existing = ctxRef;
  const ctx = existing && existing.state !== "closed" ? existing : new AudioContext();
  ctxRef = ctx;
  if (ctx.state === "suspended") void ctx.resume();
  return ctx;
}

function start(midi: number): void {
  if (voices.has(midi)) return;
  try {
    const ctx = ensureContext();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = "triangle";
    osc.frequency.value = midiToFreq(midi);
    osc.connect(gain);
    gain.connect(ctx.destination);
    const now = ctx.currentTime;
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(0.16, now + 0.02);
    osc.start(now);
    voices.set(midi, { osc, gain });
    held.value = [...held.value, midi];
  } catch {
    /* audio unavailable */
  }
}

function stop(midi: number): void {
  const voice = voices.get(midi);
  if (!voice || !ctxRef) return;
  const now = ctxRef.currentTime;
  try {
    voice.gain.gain.cancelScheduledValues(now);
    voice.gain.gain.setValueAtTime(Math.max(voice.gain.gain.value, 0.0001), now);
    voice.gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.16);
    voice.osc.stop(now + 0.18);
  } catch {
    /* already stopped */
  }
  voices.delete(midi);
  held.value = held.value.filter((item) => item !== midi);
}

function stopAll(): void {
  for (const midi of [...voices.keys()]) stop(midi);
}

function down(midi: number, event: PointerEvent): void {
  (event.currentTarget as HTMLElement | null)?.setPointerCapture?.(event.pointerId);
  start(midi);
}

function keyFromEvent(event: KeyboardEvent) {
  const target = event.target as HTMLElement | null;
  if (target && (target.tagName === "INPUT" || target.tagName === "TEXTAREA" || target.tagName === "SELECT" || target.isContentEditable)) {
    return undefined;
  }
  return PIANO_KEYS.find((item) => item.kbd === event.key.toLowerCase());
}

function onKeyDown(event: KeyboardEvent): void {
  if (event.repeat) return;
  const key = keyFromEvent(event);
  if (!key) return;
  event.preventDefault();
  start(key.midi);
}

function onKeyUp(event: KeyboardEvent): void {
  const key = keyFromEvent(event);
  if (!key) return;
  stop(key.midi);
}

function onBlur(): void {
  stopAll();
}

onMounted(() => {
  window.addEventListener("keydown", onKeyDown);
  window.addEventListener("keyup", onKeyUp);
  window.addEventListener("blur", onBlur);
});

onUnmounted(() => {
  window.removeEventListener("keydown", onKeyDown);
  window.removeEventListener("keyup", onKeyUp);
  window.removeEventListener("blur", onBlur);
  stopAll();
  void ctxRef?.close();
  ctxRef = null;
});
</script>

<template>
  <div class="tool-stack">
    <section class="hy-panel">
      <div class="hy-panel__head">
        <h2>{{ t("common.tool.input") }}</h2>
      </div>
      <p class="hy-note">{{ t("tools.piano.hint") }}</p>
      <div class="piano-wrap">
        <div class="piano-board" :style="{ width: `${boardWidth}px` }" role="group" :aria-label="t('tools.piano.name')">
          <div class="piano-whites">
            <button
              v-for="key in whites"
              :id="`piano-key-${key.midi}`"
              :key="key.midi"
              type="button"
              class="piano-white"
              :class="{ 'is-on': isHeld(key.midi) }"
              :aria-label="key.name"
              :aria-pressed="isHeld(key.midi)"
              @pointerdown.prevent="down(key.midi, $event)"
              @pointerup="stop(key.midi)"
              @pointercancel="stop(key.midi)"
            >
              <span>{{ key.name }}</span>
              <span class="piano-kbd">{{ key.kbd.toUpperCase() }}</span>
            </button>
          </div>
          <button
            v-for="key in blacks"
            :id="`piano-key-${key.midi}`"
            :key="key.midi"
            type="button"
            class="piano-black"
            :class="{ 'is-on': isHeld(key.midi) }"
            :style="{ left: `${key.before * WHITE_W - BLACK_W / 2}px`, width: `${BLACK_W}px` }"
            :aria-label="key.name"
            :aria-pressed="isHeld(key.midi)"
            @pointerdown.prevent.stop="down(key.midi, $event)"
            @pointerup.stop="stop(key.midi)"
            @pointercancel.stop="stop(key.midi)"
          >
            {{ key.kbd.toUpperCase() }}
          </button>
        </div>
      </div>
    </section>
  </div>
</template>

<style scoped>
.piano-wrap {
  overflow-x: auto;
  padding-bottom: 4px;
}
.piano-board {
  position: relative;
  height: 200px;
  margin: 0 auto;
}
.piano-whites {
  position: absolute;
  inset: 0;
  display: flex;
}
.piano-white {
  display: flex;
  flex-direction: column;
  justify-content: flex-end;
  align-items: center;
  gap: 2px;
  width: 42px;
  height: 100%;
  padding: 0 0 8px;
  border: 1px solid var(--hy-border);
  border-radius: 0 0 6px 6px;
  background: var(--hy-surface);
  color: var(--hy-muted);
  font-size: 10px;
  line-height: 1.2;
  cursor: pointer;
  touch-action: none;
  user-select: none;
}
.piano-white.is-on {
  background: var(--hy-accent-soft);
  color: var(--hy-accent-strong);
}
.piano-kbd {
  font-family: var(--hy-mono);
  font-size: 9px;
  opacity: 0.8;
}
.piano-black {
  position: absolute;
  top: 0;
  z-index: 10;
  height: 118px;
  border: 0;
  border-radius: 0 0 5px 5px;
  background: #16262b;
  color: #ffffff;
  font-size: 10px;
  font-family: var(--hy-mono);
  cursor: pointer;
  touch-action: none;
  user-select: none;
}
.piano-black.is-on {
  background: var(--hy-accent);
  color: var(--hy-on-accent);
}
</style>
