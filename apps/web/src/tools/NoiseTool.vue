<script setup lang="ts">
import { onUnmounted, ref, watch } from "vue";
import { useI18n } from "vue-i18n";
import { fillBrown, fillPink, fillWhite, NOISE_KINDS, type NoiseKind } from "@haoyang/life-tools";

const { t } = useI18n();

const kind = ref<NoiseKind>("white");
const volume = ref<string | number>(40);
const running = ref(false);

let ctxRef: AudioContext | null = null;
let srcRef: AudioBufferSourceNode | null = null;
let gainRef: GainNode | null = null;
let generation = 0;

function volumeLevel(): number {
  const n = Number(String(volume.value ?? "").trim());
  const v = Number.isFinite(n) ? Math.min(100, Math.max(0, n)) : 40;
  return (v / 100) * 0.28;
}

function stop(): void {
  generation += 1;
  try {
    srcRef?.stop();
  } catch {
    /* already stopped */
  }
  srcRef?.disconnect();
  gainRef?.disconnect();
  srcRef = null;
  gainRef = null;
  running.value = false;
}

async function start(nextKind: NoiseKind = kind.value): Promise<void> {
  stop();
  const token = generation;
  try {
    const existing = ctxRef;
    const ctx = existing && existing.state !== "closed" ? existing : new AudioContext();
    if (generation !== token) return;
    ctxRef = ctx;
    if (ctx.state === "suspended") void ctx.resume();
    const buffer = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    if (nextKind === "pink" || nextKind === "rain") fillPink(data);
    else if (nextKind === "brown" || nextKind === "fan") fillBrown(data);
    else fillWhite(data);
    const src = ctx.createBufferSource();
    src.buffer = buffer;
    src.loop = true;
    const filter = ctx.createBiquadFilter();
    if (nextKind === "rain") {
      filter.type = "bandpass";
      filter.frequency.value = 1800;
      filter.Q.value = 0.6;
    } else if (nextKind === "fan") {
      filter.type = "lowpass";
      filter.frequency.value = 380;
    } else {
      filter.type = "allpass";
    }
    const gain = ctx.createGain();
    gain.gain.value = volumeLevel();
    src.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    src.start();
    srcRef = src;
    gainRef = gain;
    running.value = true;
  } catch {
    running.value = false;
  }
}

watch(volume, () => {
  if (gainRef) gainRef.gain.value = volumeLevel();
});

function onKind(event: Event): void {
  kind.value = (event.target as HTMLSelectElement).value as NoiseKind;
  if (running.value) void start(kind.value);
}

function toggle(): void {
  if (running.value) stop();
  else void start();
}

onUnmounted(() => {
  stop();
  void ctxRef?.close();
});
</script>

<template>
  <div class="tool-stack">
    <section class="hy-panel">
      <div class="hy-panel__head">
        <h2>{{ t("common.tool.input") }}</h2>
      </div>
      <p class="hy-note">{{ t("tools.noise.hint") }}</p>
      <div class="hy-field hy-field--plain">
        <label for="noise-kind">{{ t("tools.noise.kind") }}</label>
        <select id="noise-kind" class="hy-select" :value="kind" @change="onKind">
          <option v-for="item in NOISE_KINDS" :key="item" :value="item">{{ t(`tools.noise.${item}`) }}</option>
        </select>
      </div>
      <div class="hy-field hy-field--plain">
        <label for="noise-volume">{{ t("tools.noise.volume") }}</label>
        <div class="noise-vol">
          <input id="noise-volume" v-model="volume" class="hy-range" type="range" min="0" max="100" step="1" />
          <span class="hy-code">{{ volume }}</span>
        </div>
      </div>
      <div class="noise-actions">
        <button id="noise-toggle" type="button" class="hy-btn hy-btn--primary" @click="toggle">
          {{ running ? t("tools.noise.stop") : t("tools.noise.start") }}
        </button>
      </div>
    </section>
  </div>
</template>

<style scoped>
.noise-vol {
  display: flex;
  align-items: center;
  gap: 10px;
}
.noise-vol .hy-code {
  min-width: 34px;
  text-align: right;
  font-weight: 700;
}
.noise-actions {
  margin-top: 12px;
}
</style>
