<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref } from "vue";
import { useI18n } from "vue-i18n";
import {
  GEAR_MODES,
  pitchRadii,
  solvePlanetary,
  type GearMode,
  type PlanetaryResult,
} from "@haoyang/science-tools";

const { t } = useI18n();

const mode = ref<GearMode>("ring-fixed");
const sunInput = ref("24");
const planetInput = ref("18");
const speedInput = ref("600");

const playing = ref(true);
const sunDeg = ref(0);
const planetDeg = ref(0);
const ringDeg = ref(0);
const carrierDeg = ref(0);
let rafId = 0;
let lastTs = 0;

function readNumber(text: string): number | null {
  const value = text.trim();
  if (!value) return null;
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : null;
}

function fmt(value: number, digits = 3): string {
  if (!Number.isFinite(value)) return "—";
  const fixed = value.toFixed(digits);
  return fixed.startsWith("-0.") && Number(fixed) === 0 ? (0).toFixed(digits) : fixed;
}

interface GearView {
  error: string;
  result: PlanetaryResult | null;
}

const view = computed<GearView>(() => {
  const zs = readNumber(sunInput.value);
  const zp = readNumber(planetInput.value);
  const speed = readNumber(speedInput.value);
  if (zs === null || zp === null || speed === null) {
    return { error: t("tools.gear-lab.invalid"), result: null };
  }
  try {
    const result = solvePlanetary({
      sunTeeth: zs,
      planetTeeth: zp,
      mode: mode.value,
      inputSpeed: speed,
    });
    return { error: "", result };
  } catch {
    return { error: t("tools.gear-lab.invalid"), result: null };
  }
});

const SPD = 0.012;
const CX = 220;
const CY = 220;
const RING_PITCH = 158;
const RING_OUTER = 168;

function gearPath(teeth: number, pitchRadius: number, toothH: number): string {
  const step = (2 * Math.PI) / teeth;
  const root = Math.max(1, pitchRadius - toothH);
  const tip = pitchRadius + toothH;
  const pts: string[] = [];
  const profile: [number, number][] = [
    [0, root],
    [0.2, root],
    [0.3, tip],
    [0.62, tip],
    [0.72, root],
    [0.92, root],
  ];
  for (let i = 0; i < teeth; i += 1) {
    const base = i * step - Math.PI / 2;
    for (const [frac, r] of profile) {
      const a = base + frac * step;
      pts.push(`${(r * Math.cos(a)).toFixed(2)},${(r * Math.sin(a)).toFixed(2)}`);
    }
  }
  return `M${pts.join(" L")} Z`;
}

const geometry = computed(() => {
  const result = view.value.result;
  if (!result) return null;
  const radii = pitchRadii(result.sunTeeth, result.planetTeeth);
  const scale = (RING_PITCH * 2) / result.ringTeeth;
  const sunR = radii.sun * scale;
  const planetR = radii.planet * scale;
  const orbit = radii.orbit * scale;
  const toothH = Math.max(1.4, Math.min(5, scale * 0.55));
  return {
    scale,
    sunR,
    planetR,
    orbit,
    toothH,
    sunPath: gearPath(result.sunTeeth, sunR, toothH),
    planetPath: gearPath(result.planetTeeth, planetR, toothH),
  };
});

const ringTicks = computed(() => {
  const result = view.value.result;
  if (!result) return [];
  const count = result.ringTeeth;
  const lines: { key: number; x1: number; y1: number; x2: number; y2: number }[] = [];
  for (let i = 0; i < count; i += 1) {
    const angle = (2 * Math.PI * i) / count;
    const cos = Math.cos(angle);
    const sin = Math.sin(angle);
    lines.push({
      key: i,
      x1: CX + RING_PITCH * cos,
      y1: CY + RING_PITCH * sin,
      x2: CX + (RING_PITCH - 8) * cos,
      y2: CY + (RING_PITCH - 8) * sin,
    });
  }
  return lines;
});

const planets = computed(() => {
  const result = view.value.result;
  const geom = geometry.value;
  if (!result || !geom) return [];
  const cRad = (carrierDeg.value * Math.PI) / 180;
  const n = result.planetCount;
  return Array.from({ length: n }, (_, k) => {
    const angle = -Math.PI / 2 + cRad + (2 * Math.PI * k) / n;
    return {
      key: k,
      x: CX + geom.orbit * Math.cos(angle),
      y: CY + geom.orbit * Math.sin(angle),
    };
  });
});

function tick(ts: number): void {
  if (lastTs === 0) lastTs = ts;
  const dt = Math.min(0.05, (ts - lastTs) / 1000);
  lastTs = ts;
  const result = view.value.result;
  if (playing.value && result) {
    const k = dt * 6 * SPD;
    sunDeg.value = (sunDeg.value + result.speeds.sun * k) % 360;
    planetDeg.value = (planetDeg.value + result.speeds.planet * k) % 360;
    ringDeg.value = (ringDeg.value + result.speeds.ring * k) % 360;
    carrierDeg.value = (carrierDeg.value + result.speeds.carrier * k) % 360;
  }
  rafId = requestAnimationFrame(tick);
}

onMounted(() => {
  rafId = requestAnimationFrame(tick);
});

onBeforeUnmount(() => {
  cancelAnimationFrame(rafId);
});

function resetAngles(): void {
  sunDeg.value = 0;
  planetDeg.value = 0;
  ringDeg.value = 0;
  carrierDeg.value = 0;
}

function togglePlay(): void {
  playing.value = !playing.value;
}

function memberLabel(member: PlanetaryResult["inputMember"]): string {
  return t(`tools.gear-lab.members.${member}`);
}
</script>

<template>
  <div class="tool-stack">
    <section class="hy-panel">
      <div class="hy-panel__head">
        <h2>{{ t("tools.gear-lab.name") }}</h2>
      </div>
      <p class="hy-note">{{ t("tools.gear-lab.hint") }}</p>

      <div class="hy-form-row">
        <div class="hy-field hy-field--plain">
          <label for="gear-mode">{{ t("tools.gear-lab.fields.mode") }}</label>
          <select id="gear-mode" v-model="mode" class="hy-input gr-mono">
            <option v-for="m in GEAR_MODES" :key="m" :value="m">
              {{ t(`tools.gear-lab.modes.${m}`) }}
            </option>
          </select>
        </div>
        <div class="hy-field hy-field--plain">
          <label for="gear-sun">{{ t("tools.gear-lab.fields.sunTeeth") }}</label>
          <input id="gear-sun" v-model="sunInput" class="hy-input gr-mono" type="text" inputmode="numeric" autocomplete="off" spellcheck="false" />
        </div>
        <div class="hy-field hy-field--plain">
          <label for="gear-planet">{{ t("tools.gear-lab.fields.planetTeeth") }}</label>
          <input id="gear-planet" v-model="planetInput" class="hy-input gr-mono" type="text" inputmode="numeric" autocomplete="off" spellcheck="false" />
        </div>
        <div class="hy-field hy-field--plain">
          <label for="gear-speed">{{ t("tools.gear-lab.fields.inputSpeed") }}</label>
          <input id="gear-speed" v-model="speedInput" class="hy-input gr-mono" type="text" inputmode="decimal" autocomplete="off" spellcheck="false" />
        </div>
      </div>

      <p v-if="view.error" id="gear-error" class="hy-error" role="alert">{{ view.error }}</p>

      <template v-else-if="view.result && geometry">
        <div class="gr-layout">
          <div class="gr-left">
            <svg id="gear-svg" class="gr-svg" :viewBox="`0 0 440 440`" role="img" :aria-label="t('tools.gear-lab.name')">
              <circle :cx="CX" :cy="CY" :r="RING_OUTER" class="gr-ring-outer" />
              <circle :cx="CX" :cy="CY" :r="RING_PITCH" class="gr-ring-pitch" />
              <g :transform="`rotate(${ringDeg} ${CX} ${CY})`">
                <line v-for="tickLine in ringTicks" :key="`rt${tickLine.key}`" :x1="tickLine.x1" :y1="tickLine.y1" :x2="tickLine.x2" :y2="tickLine.y2" class="gr-ring-tooth" />
              </g>

              <line v-for="p in planets" :key="`arm${p.key}`" :x1="CX" :y1="CY" :x2="p.x" :y2="p.y" class="gr-arm" />
              <circle :cx="CX" :cy="CY" r="5" class="gr-hub" />

              <g :transform="`translate(${CX} ${CY}) rotate(${sunDeg})`">
                <path :d="geometry.sunPath" class="gr-sun" />
              </g>
              <g v-for="p in planets" :key="`pl${p.key}`" :transform="`translate(${p.x.toFixed(2)} ${p.y.toFixed(2)}) rotate(${planetDeg})`">
                <path :d="geometry.planetPath" class="gr-planet" />
              </g>

              <circle :cx="CX" :cy="CY" r="5" class="gr-hub" />
              <text :x="CX" :y="CY + 4" class="gr-label" text-anchor="middle">S</text>
              <text v-if="planets[0]" :x="planets[0].x + 14" :y="planets[0].y - 14" class="gr-label gr-label--p">P</text>
              <text :x="CX" :y="CY - RING_PITCH - 22" class="gr-label gr-label--r" text-anchor="middle">R</text>
            </svg>

            <div class="gr-controls">
              <button id="gear-play" type="button" class="hy-chip hy-chip--btn hy-chip--active" @click="togglePlay">
                {{ playing ? t("tools.gear-lab.labels.pause") : t("tools.gear-lab.labels.play") }}
              </button>
              <button id="gear-reset" type="button" class="hy-chip hy-chip--btn" @click="resetAngles">
                {{ t("tools.gear-lab.labels.reset") }}
              </button>
              <span class="hy-note">{{ t("tools.gear-lab.labels.animationNote") }}</span>
            </div>
            <ul class="gr-legend">
              <li><i class="gr-swatch gr-swatch--sun" />{{ t("tools.gear-lab.members.sun") }}</li>
              <li><i class="gr-swatch gr-swatch--planet" />{{ t("tools.gear-lab.members.planet") }}</li>
              <li><i class="gr-swatch gr-swatch--ring" />{{ t("tools.gear-lab.members.ring") }}</li>
              <li><i class="gr-swatch gr-swatch--carrier" />{{ t("tools.gear-lab.members.carrier") }}</li>
            </ul>
          </div>

          <div class="gr-side">
            <dl class="hy-kv gr-kv">
              <dt>{{ t("tools.gear-lab.labels.ringTeeth") }}</dt>
              <dd><span id="gear-ring" class="hy-code">{{ view.result.ringTeeth }}</span></dd>
              <dt>{{ t("tools.gear-lab.roles.fixed") }}</dt>
              <dd><span id="gear-fixed" class="hy-code">{{ memberLabel(view.result.fixedMember) }}</span></dd>
              <dt>{{ t("tools.gear-lab.roles.input") }}</dt>
              <dd><span id="gear-input" class="hy-code">{{ memberLabel(view.result.inputMember) }}</span></dd>
              <dt>{{ t("tools.gear-lab.roles.output") }}</dt>
              <dd><span id="gear-output" class="hy-code">{{ memberLabel(view.result.outputMember) }}</span></dd>
              <dt>{{ t("tools.gear-lab.labels.ratio") }}</dt>
              <dd><span id="gear-ratio" class="hy-code">{{ fmt(view.result.ratio, 4) }}</span></dd>
              <dt>{{ t("tools.gear-lab.labels.signedRatio") }}</dt>
              <dd><span id="gear-signed-ratio" class="hy-code">{{ fmt(view.result.signedRatio, 4) }}</span></dd>
              <dt>{{ t("tools.gear-lab.labels.direction") }}</dt>
              <dd>
                <span id="gear-direction" class="hy-code">{{ t(`tools.gear-lab.directions.${view.result.direction}`) }}</span>
              </dd>
              <dt>{{ t("tools.gear-lab.labels.willis") }}</dt>
              <dd><span id="gear-willis" class="hy-code">{{ fmt(view.result.willisRatio, 4) }}</span></dd>
              <dt>{{ t("tools.gear-lab.labels.planetRelative") }}</dt>
              <dd><span id="gear-planet-rel" class="hy-code">{{ fmt(view.result.planetRelative, 2) }} rpm</span></dd>
            </dl>

            <h3 class="gr-sub">{{ t("tools.gear-lab.labels.speeds") }}</h3>
            <table class="gr-table">
              <thead>
                <tr>
                  <th>{{ t("tools.gear-lab.labels.member") }}</th>
                  <th>{{ t("tools.gear-lab.labels.speed") }}</th>
                </tr>
              </thead>
              <tbody>
                <tr>
                  <td>{{ t("tools.gear-lab.members.sun") }}</td>
                  <td><span id="gear-sun-rpm" class="hy-code">{{ fmt(view.result.speeds.sun, 2) }} rpm</span></td>
                </tr>
                <tr>
                  <td>{{ t("tools.gear-lab.members.planet") }}</td>
                  <td><span id="gear-planet-rpm" class="hy-code">{{ fmt(view.result.speeds.planet, 2) }} rpm</span></td>
                </tr>
                <tr>
                  <td>{{ t("tools.gear-lab.members.ring") }}</td>
                  <td><span id="gear-ring-rpm" class="hy-code">{{ fmt(view.result.speeds.ring, 2) }} rpm</span></td>
                </tr>
                <tr>
                  <td>{{ t("tools.gear-lab.members.carrier") }}</td>
                  <td><span id="gear-carrier-rpm" class="hy-code">{{ fmt(view.result.speeds.carrier, 2) }} rpm</span></td>
                </tr>
              </tbody>
            </table>

            <p id="gear-balanced" class="gr-note">
              {{ view.result.balanced ? t("tools.gear-lab.labels.balanced") : t("tools.gear-lab.labels.unbalanced") }}
            </p>
            <p class="hy-note">{{ t("tools.gear-lab.notes.willis") }}</p>
          </div>
        </div>
      </template>
    </section>
  </div>
</template>

<style scoped>
.gr-mono {
  font-family: var(--hy-mono);
}
.gr-layout {
  display: flex;
  flex-wrap: wrap;
  gap: 18px;
  align-items: flex-start;
}
.gr-left {
  flex: 1 1 360px;
  min-width: 280px;
}
.gr-side {
  flex: 0 0 268px;
  min-width: 240px;
}
.gr-svg {
  width: 100%;
  max-width: 440px;
  height: auto;
  border: 1px solid var(--hy-border);
  border-radius: 10px;
  background: var(--hy-surface-2);
  display: block;
}
.gr-ring-outer {
  fill: none;
  stroke: #94a3b8;
  stroke-width: 2.4;
}
.gr-ring-pitch {
  fill: none;
  stroke: var(--hy-border);
  stroke-width: 1.1;
  stroke-dasharray: 5 4;
}
.gr-ring-tooth {
  stroke: #64748b;
  stroke-width: 2.4;
  stroke-linecap: round;
}
.gr-arm {
  stroke: #94a3b8;
  stroke-width: 6;
  stroke-linecap: round;
  opacity: 0.55;
}
.gr-hub {
  fill: var(--hy-surface);
  stroke: var(--hy-text);
  stroke-width: 1.8;
}
.gr-sun {
  fill: #fde68a;
  stroke: #d97706;
  stroke-width: 1.8;
  stroke-linejoin: round;
}
.gr-planet {
  fill: #bfdbfe;
  stroke: #2563eb;
  stroke-width: 1.8;
  stroke-linejoin: round;
}
.gr-label {
  font-size: 10px;
  font-weight: 700;
  fill: var(--hy-text);
  font-family: var(--hy-mono);
  pointer-events: none;
}
.gr-label--p {
  fill: #1d4ed8;
}
.gr-label--r {
  fill: #475569;
}
.gr-controls {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
  margin-top: 8px;
}
.gr-legend {
  list-style: none;
  display: flex;
  flex-wrap: wrap;
  gap: 12px;
  padding: 0;
  margin: 8px 0 0;
  font-size: 12px;
  color: var(--hy-muted);
}
.gr-legend li {
  display: inline-flex;
  align-items: center;
  gap: 5px;
}
.gr-swatch {
  width: 11px;
  height: 11px;
  border-radius: 3px;
  display: inline-block;
}
.gr-swatch--sun {
  background: #fde68a;
  border: 1px solid #d97706;
}
.gr-swatch--planet {
  background: #bfdbfe;
  border: 1px solid #2563eb;
}
.gr-swatch--ring {
  background: #64748b;
}
.gr-swatch--carrier {
  background: #cbd5e1;
}
.gr-kv {
  min-width: 0;
  margin: 0 0 10px;
}
.gr-kv dt,
.gr-kv dd {
  white-space: nowrap;
}
.gr-sub {
  font-size: 13.5px;
  font-weight: 600;
  margin: 10px 0 6px;
}
.gr-table {
  width: 100%;
  border-collapse: collapse;
  font-size: 12.5px;
  margin-bottom: 8px;
}
.gr-table th,
.gr-table td {
  padding: 4px 6px;
  border-bottom: 1px solid var(--hy-border);
  text-align: left;
}
.gr-table th {
  color: var(--hy-muted);
  font-weight: 600;
  background: var(--hy-surface-2);
}
.gr-table td:last-child,
.gr-table th:last-child {
  text-align: right;
}
.gr-note {
  font-size: 12.5px;
  color: var(--hy-text);
  margin: 6px 0;
}
@media (max-width: 560px) {
  .gr-layout {
    flex-direction: column;
  }
  .gr-side {
    flex: 1 1 auto;
    width: 100%;
  }
}
</style>
