<script setup lang="ts">
import { computed, reactive } from "vue";
import { useI18n } from "vue-i18n";
import { solveKepler, type KeplerInput, type KeplerResult } from "@haoyang/science-tools";

const { t } = useI18n();

interface KeForm {
  mu: string;
  r1: string;
  r2: string;
}

const PRESETS: { key: string; form: KeForm }[] = [
  { key: "leoGeo", form: { mu: "398600", r1: "6771", r2: "42164" } },
  { key: "leoMeo", form: { mu: "398600", r1: "6771", r2: "26560" } },
  { key: "leoMoon", form: { mu: "398600", r1: "6771", r2: "384400" } },
  { key: "marsGeo", form: { mu: "42828", r1: "3596", r2: "20430" } },
];

const form = reactive<KeForm>({ ...PRESETS[0]!.form });
const FORM_KEYS = Object.keys(PRESETS[0]!.form) as (keyof KeForm)[];

function applyPreset(p: { form: KeForm }): void {
  Object.assign(form, p.form);
}

const activePreset = computed(() => PRESETS.find((p) => FORM_KEYS.every((k) => p.form[k] === form[k]))?.key ?? "");

function readNumber(text: string): number | null {
  const v = text.trim();
  if (!v) return null;
  const n = Number(v);
  return Number.isFinite(n) ? n : null;
}

function fmt(value: number | null, digits = 3): string {
  if (value === null || !Number.isFinite(value)) return "—";
  const fixed = value.toFixed(digits);
  return fixed.startsWith("-0.") && Number(fixed) === 0 ? (0).toFixed(digits) : fixed;
}

const view = computed<{ result: KeplerResult | null; error: string }>(() => {
  const mu = readNumber(form.mu);
  const r1 = readNumber(form.r1);
  const r2 = readNumber(form.r2);
  if ([mu, r1, r2].some((v) => v === null)) return { result: null, error: t("tools.kepler-lab.invalid") };
  try {
    const input: KeplerInput = { muKm3S2: mu!, r1Km: r1!, r2Km: r2! };
    return { result: solveKepler(input), error: "" };
  } catch {
    return { result: null, error: t("tools.kepler-lab.invalid") };
  }
});

const CH = { W: 520, H: 340, cx: 260, cy: 170 };
const ORBIT_COLORS = { start: "#2563eb", target: "#059669", transfer: "#f59e0b" };

const plot = computed(() => {
  const r = view.value.result;
  if (!r) return null;
  const rMax = Math.max(r.input.r1Km, r.input.r2Km);
  const scale = (CH.H / 2 - 22) / rMax;
  const sx = (rKm: number, theta: number): number => CH.cx + rKm * Math.cos(theta) * scale;
  const sy = (rKm: number, theta: number): number => CH.cy - rKm * Math.sin(theta) * scale;
  const a = r.aTransferKm;
  const e = r.eccentricity;
  const pts: string[] = [];
  const N = 72;
  for (let i = 0; i <= N; i += 1) {
    const theta = (Math.PI * i) / N;
    const denom = r.ascending ? 1 + e * Math.cos(theta) : 1 - e * Math.cos(theta);
    const rad = (a * (1 - e * e)) / denom;
    pts.push(`${sx(rad, theta).toFixed(2)},${sy(rad, theta).toFixed(2)}`);
  }
  return {
    dTransfer: `M${pts.join(" L")}`,
    r1Px: r.input.r1Km * scale,
    r2Px: r.input.r2Km * scale,
    start: { x: CH.cx + r.input.r1Km * scale, y: CH.cy },
    target: { x: CH.cx - r.input.r2Km * scale, y: CH.cy },
  };
});

function timeText(seconds: number): string {
  if (!Number.isFinite(seconds)) return "—";
  if (seconds < 172800) return `${(seconds / 3600).toFixed(2)} h`;
  return `${(seconds / 86400).toFixed(2)} d`;
}
</script>

<template>
  <div class="tool-stack">
    <section class="hy-panel">
      <div class="hy-panel__head">
        <h2>{{ t("tools.kepler-lab.name") }}</h2>
        <div class="hy-chips">
          <button
            v-for="preset in PRESETS"
            :id="`ke-preset-${preset.key}`"
            :key="preset.key"
            type="button"
            class="hy-chip hy-chip--btn"
            :class="{ 'hy-chip--active': activePreset === preset.key }"
            @click="applyPreset(preset)"
          >
            {{ t(`tools.kepler-lab.presets.${preset.key}`) }}
          </button>
        </div>
      </div>
      <p class="hy-note">{{ t("tools.kepler-lab.hint") }}</p>

      <div class="hy-form-row">
        <div class="hy-field hy-field--plain">
          <label for="ke-mu">{{ t("tools.kepler-lab.fields.mu") }}</label>
          <input id="ke-mu" v-model="form.mu" class="hy-input ke-mono" type="text" inputmode="decimal" autocomplete="off" spellcheck="false" />
        </div>
        <div class="hy-field hy-field--plain">
          <label for="ke-r1">{{ t("tools.kepler-lab.fields.r1") }}</label>
          <input id="ke-r1" v-model="form.r1" class="hy-input ke-mono" type="text" inputmode="decimal" autocomplete="off" spellcheck="false" />
        </div>
        <div class="hy-field hy-field--plain">
          <label for="ke-r2">{{ t("tools.kepler-lab.fields.r2") }}</label>
          <input id="ke-r2" v-model="form.r2" class="hy-input ke-mono" type="text" inputmode="decimal" autocomplete="off" spellcheck="false" />
        </div>
      </div>

      <p v-if="view.error" id="ke-error" class="hy-error" role="alert">{{ view.error }}</p>

      <template v-else-if="view.result && plot">
        <div class="ke-layout">
          <div class="ke-main">
            <div class="ke-chart-head">
              <span class="ke-sub">{{ t("tools.kepler-lab.labels.chart") }}</span>
              <span class="ke-legend">
                <span><i class="ke-dot" :style="{ background: ORBIT_COLORS.start }" />{{ t("tools.kepler-lab.labels.legendStart") }}</span>
                <span><i class="ke-dot" :style="{ background: ORBIT_COLORS.target }" />{{ t("tools.kepler-lab.labels.legendTarget") }}</span>
                <span><i class="ke-swatch" :style="{ background: ORBIT_COLORS.transfer }" />{{ t("tools.kepler-lab.labels.legendTransfer") }}</span>
              </span>
            </div>
            <svg id="ke-svg-orbit" class="ke-svg" :viewBox="`0 0 ${CH.W} ${CH.H}`" role="img" :aria-label="t('tools.kepler-lab.labels.chart')">
              <circle :cx="CH.cx" :cy="CH.cy" r="7" fill="#1e293b" />
              <circle id="ke-circle-1" :cx="CH.cx" :cy="CH.cy" :r="plot.r1Px" fill="none" :stroke="ORBIT_COLORS.start" stroke-width="1.2" stroke-dasharray="5 4" opacity="0.75" />
              <circle id="ke-circle-2" :cx="CH.cx" :cy="CH.cy" :r="plot.r2Px" fill="none" :stroke="ORBIT_COLORS.target" stroke-width="1.2" stroke-dasharray="5 4" opacity="0.75" />
              <path id="ke-path-transfer" :d="plot.dTransfer" fill="none" :stroke="ORBIT_COLORS.transfer" stroke-width="2.6" stroke-linecap="round" />
              <circle id="ke-start-dot" :cx="plot.start.x" :cy="plot.start.y" r="5" :fill="ORBIT_COLORS.start" stroke="#fff" stroke-width="1.2" />
              <circle id="ke-target-dot" :cx="plot.target.x" :cy="plot.target.y" r="5" :fill="ORBIT_COLORS.target" stroke="#fff" stroke-width="1.2" />
              <text :x="plot.start.x" :y="plot.start.y - 12" class="ke-badge" text-anchor="middle" :fill="ORBIT_COLORS.start">{{ t("tools.kepler-lab.labels.legendStart") }}</text>
              <text :x="plot.target.x" :y="plot.target.y - 12" class="ke-badge" text-anchor="middle" :fill="ORBIT_COLORS.target">{{ t("tools.kepler-lab.labels.legendTarget") }}</text>
            </svg>
            <p class="hy-note">{{ t("tools.kepler-lab.notes.chart") }}</p>
          </div>

          <div class="ke-side">
            <h3 class="ke-sub">{{ t("tools.kepler-lab.labels.groupCircular") }}</h3>
            <dl class="hy-kv ke-kv">
              <dt>{{ t("tools.kepler-lab.labels.vc1") }}</dt>
              <dd><span id="ke-vc1" class="hy-code">{{ fmt(view.result.circularV1KmS, 4) }} km/s</span></dd>
              <dt>{{ t("tools.kepler-lab.labels.vc2") }}</dt>
              <dd><span id="ke-vc2" class="hy-code">{{ fmt(view.result.circularV2KmS, 4) }} km/s</span></dd>
            </dl>
            <h3 class="ke-sub">{{ t("tools.kepler-lab.labels.groupTransfer") }}</h3>
            <dl class="hy-kv ke-kv">
              <dt>{{ t("tools.kepler-lab.labels.vt1") }}</dt>
              <dd><span id="ke-vt1" class="hy-code">{{ fmt(view.result.transferV1KmS, 4) }} km/s</span></dd>
              <dt>{{ t("tools.kepler-lab.labels.vt2") }}</dt>
              <dd><span id="ke-vt2" class="hy-code">{{ fmt(view.result.transferV2KmS, 4) }} km/s</span></dd>
              <dt>{{ t("tools.kepler-lab.labels.aTransfer") }}</dt>
              <dd><span id="ke-at" class="hy-code">{{ fmt(view.result.aTransferKm, 1) }} km</span></dd>
              <dt>{{ t("tools.kepler-lab.labels.ecc") }}</dt>
              <dd><span id="ke-e" class="hy-code">{{ fmt(view.result.eccentricity, 4) }}</span></dd>
              <dt>{{ t("tools.kepler-lab.labels.time") }}</dt>
              <dd><span id="ke-time" class="hy-code">{{ timeText(view.result.transferTimeS) }}</span></dd>
            </dl>
            <h3 class="ke-sub">{{ t("tools.kepler-lab.labels.groupDv") }}</h3>
            <dl class="hy-kv ke-kv">
              <dt>Δv1</dt>
              <dd><span id="ke-dv1" class="hy-code">{{ fmt(view.result.dv1KmS, 4) }} km/s</span></dd>
              <dt>Δv2</dt>
              <dd><span id="ke-dv2" class="hy-code">{{ fmt(view.result.dv2KmS, 4) }} km/s</span></dd>
              <dt>{{ t("tools.kepler-lab.labels.totalDv") }}</dt>
              <dd><span id="ke-total" class="hy-code">{{ fmt(view.result.totalDvKmS, 4) }} km/s</span></dd>
              <dt>{{ t("tools.kepler-lab.labels.direction") }}</dt>
              <dd>
                <span id="ke-asc" class="hy-code">{{ t(view.result.ascending ? "tools.kepler-lab.labels.ascend" : "tools.kepler-lab.labels.descend") }}</span>
              </dd>
            </dl>
            <p class="hy-note">{{ t("tools.kepler-lab.notes.readout") }}</p>
          </div>
        </div>
      </template>
    </section>
  </div>
</template>

<style scoped>
.ke-mono {
  font-family: var(--hy-mono);
}
.ke-layout {
  display: flex;
  flex-wrap: wrap;
  gap: 18px;
  align-items: flex-start;
}
.ke-main {
  flex: 1 1 400px;
  min-width: 270px;
}
.ke-side {
  flex: 0 0 252px;
  min-width: 220px;
}
.ke-chart-head {
  display: flex;
  flex-wrap: wrap;
  align-items: baseline;
  justify-content: space-between;
  gap: 8px;
  margin: 4px 0 5px;
}
.ke-sub {
  font-size: 14px;
  font-weight: 600;
  margin: 10px 0 4px;
}
.ke-svg {
  width: 100%;
  height: auto;
  border: 1px solid var(--hy-border);
  border-radius: 10px;
  background: var(--hy-surface-2);
  display: block;
}
.ke-badge {
  font-size: 11px;
  font-weight: 600;
}
.ke-legend {
  display: inline-flex;
  flex-wrap: wrap;
  gap: 10px;
  font-size: 12px;
  color: var(--hy-muted);
  align-items: center;
}
.ke-dot {
  display: inline-block;
  width: 8px;
  height: 8px;
  border-radius: 50%;
  margin-right: 4px;
  vertical-align: middle;
}
.ke-swatch {
  display: inline-block;
  width: 14px;
  height: 3px;
  border-radius: 2px;
  margin-right: 4px;
  vertical-align: middle;
}
.ke-kv {
  min-width: 0;
  margin: 0 0 8px;
}
.ke-kv dt {
  font-size: 12.5px;
}
.ke-kv dd {
  font-size: 13px;
}
.ke-kv dt,
.ke-kv dd {
  white-space: nowrap;
}
</style>
