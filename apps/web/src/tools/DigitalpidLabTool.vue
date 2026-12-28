<script setup lang="ts">
import { computed, ref } from "vue";
import { useI18n } from "vue-i18n";
import { solveDigitalPid, type DigitalPidInput, type DigitalPidResult } from "@haoyang/science-tools";

const { t } = useI18n();

interface DpPreset {
  key: "pid" | "pi" | "pOnly" | "coarse" | "saturated" | "unstable";
  k: string;
  tau: string;
  dt: string;
  kp: string;
  ki: string;
  kd: string;
  umax: string;
  r: string;
}

const PRESETS: DpPreset[] = [
  { key: "pid", k: "2", tau: "2", dt: "0.1", kp: "1", ki: "0.8", kd: "0.3", umax: "0", r: "1" },
  { key: "pi", k: "2", tau: "2", dt: "0.1", kp: "1.2", ki: "1.2", kd: "0", umax: "0", r: "1" },
  { key: "pOnly", k: "2", tau: "2", dt: "0.1", kp: "2", ki: "0", kd: "0", umax: "0", r: "1" },
  { key: "coarse", k: "2", tau: "2", dt: "0.8", kp: "1", ki: "0.8", kd: "0.3", umax: "0", r: "1" },
  { key: "saturated", k: "2", tau: "2", dt: "0.1", kp: "1.5", ki: "2", kd: "0.2", umax: "0.7", r: "1" },
  { key: "unstable", k: "2", tau: "2", dt: "2.5", kp: "1", ki: "0.8", kd: "0.4", umax: "0", r: "1" },
];

const FIELDS = ["k", "tau", "dt", "kp", "ki", "kd", "umax", "r"] as const;
type FieldKey = (typeof FIELDS)[number];

const form = ref<Record<FieldKey, string>>(
  Object.fromEntries(FIELDS.map((key) => [key, PRESETS[0]![key]])) as Record<FieldKey, string>,
);

function applyPreset(p: DpPreset): void {
  for (const key of FIELDS) form.value[key] = p[key];
}

const activePreset = computed(() => {
  const hit = PRESETS.find((p) => FIELDS.every((key) => form.value[key].trim() === p[key]));
  return hit?.key ?? "";
});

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

function fmtSmart(value: number, digits = 3): string {
  if (!Number.isFinite(value)) return "—";
  if (Math.abs(value) >= 1e4) return value.toExponential(2);
  return fmt(value, digits);
}

function polesText(poles: { re: number; im: number }[]): string {
  if (!poles.length) return "—";
  const parts: string[] = [];
  const seen = new Set<string>();
  for (const p of poles) {
    const im = Math.abs(p.im);
    const key = im < 1e-6 ? p.re.toFixed(3) : `${p.re.toFixed(3)}±${im.toFixed(3)}j`;
    if (seen.has(key)) continue;
    seen.add(key);
    parts.push(key);
  }
  return parts.join(", ");
}

const view = computed<{ result: DigitalPidResult | null; error: string }>(() => {
  const nums = FIELDS.map((key) => readNumber(form.value[key]));
  if (nums.some((v) => v === null)) return { result: null, error: t("tools.digitalpid-lab.invalid") };
  const [vk, vtau, vdt, vkp, vki, vkd, vumax, vr] = nums as number[];
  try {
    const input: DigitalPidInput = {
      plantGain: vk!,
      timeConstantS: vtau!,
      sampleTimeS: vdt!,
      kp: vkp!,
      ki: vki!,
      kd: vkd!,
      uMax: vumax!,
      setpoint: vr!,
    };
    return { result: solveDigitalPid(input), error: "" };
  } catch {
    return { result: null, error: t("tools.digitalpid-lab.invalid") };
  }
});

const CH = { W: 540, H: 270, left: 52, right: 16, top: 14, bottom: 34 };

function niceTicks(min: number, max: number, count = 4): number[] {
  const span = max - min;
  if (!(span > 0)) return [min];
  const raw = span / count;
  const pow = Math.pow(10, Math.floor(Math.log10(raw)));
  const step = [1, 2, 2.5, 5, 10].map((m) => m * pow).find((c) => c >= raw) ?? 10 * pow;
  const out: number[] = [];
  for (let v = Math.ceil(min / step - 1e-9) * step; v <= max + step * 1e-6; v += step) {
    out.push(Number(v.toPrecision(10)));
  }
  return out;
}

const chart = computed(() => {
  const r = view.value.result;
  if (!r) return null;
  const plotW = CH.W - CH.left - CH.right;
  const plotH = CH.H - CH.top - CH.bottom;
  let yMin = Infinity;
  let yMax = -Infinity;
  for (const pt of r.curve) {
    yMin = Math.min(yMin, pt.y);
    yMax = Math.max(yMax, pt.y);
  }
  yMin = Math.min(yMin, 0);
  yMax = Math.max(yMax, r.input.setpoint);
  const pad = Math.max((yMax - yMin) * 0.1, 0.05);
  yMin -= pad;
  yMax += pad;
  const xOf = (time: number): number => CH.left + (time / r.timeEndS) * plotW;
  const yOf = (v: number): number => CH.top + ((yMax - v) / (yMax - yMin)) * plotH;
  const step = r.samples.length > 400 ? 2 : 1;
  const path = r.curve
    .filter((_, i) => i % 2 === 0)
    .map((pt, i) => `${i === 0 ? "M" : "L"}${xOf(pt.t).toFixed(2)},${yOf(pt.y).toFixed(2)}`)
    .join(" ");
  const dots = r.samples
    .filter((_, i) => i % step === 0 || i === r.samples.length - 1)
    .map((s) => ({ x: xOf(s.t), y: yOf(s.y), sat: s.saturated }));
  return {
    path,
    dots,
    plotW,
    plotH,
    refY: yOf(r.input.setpoint),
    zeroY: yMin < 0 ? yOf(0) : null,
    yTicks: niceTicks(yMin, yMax).map((v) => ({ v, y: yOf(v) })),
    xTicks: niceTicks(0, r.timeEndS).map((v) => ({ v, x: xOf(v) })),
  };
});
</script>

<template>
  <div class="tool-stack">
    <section class="hy-panel">
      <div class="hy-panel__head">
        <h2>{{ t("tools.digitalpid-lab.name") }}</h2>
        <div class="hy-chips">
          <button
            v-for="preset in PRESETS"
            :id="`dp-preset-${preset.key}`"
            :key="preset.key"
            type="button"
            class="hy-chip hy-chip--btn"
            :class="{ 'hy-chip--active': activePreset === preset.key }"
            @click="applyPreset(preset)"
          >
            {{ t(`tools.digitalpid-lab.presets.${preset.key}`) }}
          </button>
        </div>
      </div>
      <p class="hy-note">{{ t("tools.digitalpid-lab.hint") }}</p>

      <div class="hy-form-row">
        <div class="hy-field hy-field--plain">
          <label for="dp-k">{{ t("tools.digitalpid-lab.fields.k") }}</label>
          <input id="dp-k" v-model="form.k" class="hy-input dp-mono" type="text" inputmode="decimal" autocomplete="off" spellcheck="false" />
        </div>
        <div class="hy-field hy-field--plain">
          <label for="dp-tau">{{ t("tools.digitalpid-lab.fields.tau") }}</label>
          <input id="dp-tau" v-model="form.tau" class="hy-input dp-mono" type="text" inputmode="decimal" autocomplete="off" spellcheck="false" />
        </div>
        <div class="hy-field hy-field--plain">
          <label for="dp-dt">{{ t("tools.digitalpid-lab.fields.dt") }}</label>
          <input id="dp-dt" v-model="form.dt" class="hy-input dp-mono" type="text" inputmode="decimal" autocomplete="off" spellcheck="false" />
        </div>
        <div class="hy-field hy-field--plain">
          <label for="dp-kp">Kp</label>
          <input id="dp-kp" v-model="form.kp" class="hy-input dp-mono" type="text" inputmode="decimal" autocomplete="off" spellcheck="false" />
        </div>
        <div class="hy-field hy-field--plain">
          <label for="dp-ki">Ki</label>
          <input id="dp-ki" v-model="form.ki" class="hy-input dp-mono" type="text" inputmode="decimal" autocomplete="off" spellcheck="false" />
        </div>
        <div class="hy-field hy-field--plain">
          <label for="dp-kd">Kd</label>
          <input id="dp-kd" v-model="form.kd" class="hy-input dp-mono" type="text" inputmode="decimal" autocomplete="off" spellcheck="false" />
        </div>
        <div class="hy-field hy-field--plain">
          <label for="dp-umax">{{ t("tools.digitalpid-lab.fields.umax") }}</label>
          <input id="dp-umax" v-model="form.umax" class="hy-input dp-mono" type="text" inputmode="decimal" autocomplete="off" spellcheck="false" />
        </div>
        <div class="hy-field hy-field--plain">
          <label for="dp-r">{{ t("tools.digitalpid-lab.fields.r") }}</label>
          <input id="dp-r" v-model="form.r" class="hy-input dp-mono" type="text" inputmode="decimal" autocomplete="off" spellcheck="false" />
        </div>
      </div>

      <p v-if="view.error" id="dp-error" class="hy-error" role="alert">{{ view.error }}</p>

      <template v-else-if="view.result && chart">
        <div class="dp-layout">
          <div class="dp-main">
            <div class="dp-chart-head">
              <span class="dp-sub">{{ t("tools.digitalpid-lab.labels.chartStep") }}</span>
              <span class="dp-legend">
                <span><i class="dp-swatch" />{{ t("tools.digitalpid-lab.labels.legendY") }}</span>
                <span><i class="dp-swatch dp-swatch--ref" />{{ t("tools.digitalpid-lab.labels.legendRef") }}</span>
                <span><i class="dp-dot-key" />{{ t("tools.digitalpid-lab.labels.legendSample") }}</span>
              </span>
            </div>
            <svg id="dp-svg-step" class="dp-svg" :viewBox="`0 0 ${CH.W} ${CH.H}`" role="img" :aria-label="t('tools.digitalpid-lab.labels.chartStep')">
              <line v-for="(tick, i) in chart.yTicks" :key="`dy${i}`" :x1="CH.left" :y1="tick.y" :x2="CH.W - CH.right" :y2="tick.y" class="dp-grid" />
              <line v-for="(tick, i) in chart.xTicks" :key="`dx${i}`" :x1="tick.x" :y1="CH.top" :x2="tick.x" :y2="CH.H - CH.bottom" class="dp-grid" />
              <line v-if="chart.zeroY !== null" :x1="CH.left" :y1="chart.zeroY" :x2="CH.W - CH.right" :y2="chart.zeroY" class="dp-zero" />
              <line id="dp-path-ref" :x1="CH.left" :y1="chart.refY" :x2="CH.W - CH.right" :y2="chart.refY" class="dp-ref" />
              <path id="dp-path-y" :d="chart.path" class="dp-curve" fill="none" />
              <circle
                v-for="(d, i) in chart.dots"
                :key="`dd${i}`"
                :cx="d.x"
                :cy="d.y"
                r="2"
                class="dp-dot"
                :class="{ 'dp-dot--sat': d.sat }"
              />
              <text v-for="(tick, i) in chart.yTicks" :key="`dyl${i}`" :x="CH.left - 6" :y="tick.y + 3" class="dp-tick" text-anchor="end">{{ fmt(tick.v, 2) }}</text>
              <text v-for="(tick, i) in chart.xTicks" :key="`dxl${i}`" :x="tick.x" :y="CH.H - 16" class="dp-tick" text-anchor="middle">{{ fmt(tick.v, 1) }}</text>
              <text :x="CH.left + chart.plotW / 2" :y="CH.H - 2" class="dp-ax" text-anchor="middle">{{ t("tools.digitalpid-lab.labels.axisTime") }}</text>
              <text :x="12" :y="CH.top + chart.plotH / 2" class="dp-ax" text-anchor="middle" :transform="`rotate(-90 12 ${CH.top + chart.plotH / 2})`">{{ t("tools.digitalpid-lab.labels.axisY") }}</text>
            </svg>
            <p class="hy-note">{{ t("tools.digitalpid-lab.notes.curves") }}</p>
          </div>

          <div class="dp-side">
            <h3 class="dp-sub">{{ t("tools.digitalpid-lab.labels.groupModel") }}</h3>
            <dl class="hy-kv dp-kv">
              <dt>a</dt>
              <dd><span id="dp-ad" class="hy-code">{{ fmt(view.result.ad, 5) }}</span></dd>
              <dt>b</dt>
              <dd><span id="dp-bd" class="hy-code">{{ fmt(view.result.bd, 5) }}</span></dd>
              <dt>q0</dt>
              <dd><span id="dp-q0" class="hy-code">{{ fmt(view.result.q0, 3) }}</span></dd>
              <dt>q1</dt>
              <dd><span id="dp-q1" class="hy-code">{{ fmt(view.result.q1, 3) }}</span></dd>
              <dt>q2</dt>
              <dd><span id="dp-q2" class="hy-code">{{ fmt(view.result.q2, 3) }}</span></dd>
            </dl>
            <h3 class="dp-sub">{{ t("tools.digitalpid-lab.labels.groupPoles") }}</h3>
            <dl class="hy-kv dp-kv">
              <dt>{{ t("tools.digitalpid-lab.labels.poles") }}</dt>
              <dd><span id="dp-poles" class="hy-code dp-poles">{{ polesText(view.result.poles) }}</span></dd>
              <dt>{{ t("tools.digitalpid-lab.labels.maxMag") }}</dt>
              <dd><span id="dp-mag" class="hy-code">{{ fmt(view.result.maxPoleMag, 4) }}</span></dd>
              <dt>{{ t("tools.digitalpid-lab.labels.stable") }}</dt>
              <dd>
                <span id="dp-stable" class="hy-code" :class="view.result.stable ? 'dp-ok' : 'dp-bad'">{{ t(view.result.stable ? "tools.digitalpid-lab.labels.yes" : "tools.digitalpid-lab.labels.no") }}</span>
              </dd>
            </dl>
            <h3 class="dp-sub">{{ t("tools.digitalpid-lab.labels.groupPerf") }}</h3>
            <dl class="hy-kv dp-kv">
              <dt>{{ t("tools.digitalpid-lab.labels.overshoot") }}</dt>
              <dd><span id="dp-os" class="hy-code">{{ view.result.overshootPct === null ? "—" : `${fmt(view.result.overshootPct, 2)} %` }}</span></dd>
              <dt>{{ t("tools.digitalpid-lab.labels.rise") }}</dt>
              <dd><span id="dp-tr" class="hy-code">{{ view.result.riseTimeS === null ? "—" : `${fmt(view.result.riseTimeS, 3)} s` }}</span></dd>
              <dt>{{ t("tools.digitalpid-lab.labels.settle") }}</dt>
              <dd><span id="dp-ts" class="hy-code">{{ view.result.settlingTimeS === null ? "—" : `${fmt(view.result.settlingTimeS, 3)} s` }}</span></dd>
              <dt>IAE</dt>
              <dd><span id="dp-iae" class="hy-code">{{ fmt(view.result.iae, 4) }}</span></dd>
              <dt>ISE</dt>
              <dd><span id="dp-ise" class="hy-code">{{ fmt(view.result.ise, 4) }}</span></dd>
              <dt>{{ t("tools.digitalpid-lab.labels.finalY") }}</dt>
              <dd><span id="dp-final" class="hy-code">{{ fmt(view.result.finalY, 4) }}</span></dd>
              <dt>{{ t("tools.digitalpid-lab.labels.steadyErr") }}</dt>
              <dd><span id="dp-err" class="hy-code">{{ fmt(view.result.input.setpoint - view.result.finalY, 4) }}</span></dd>
              <dt>{{ t("tools.digitalpid-lab.labels.peakU") }}</dt>
              <dd><span id="dp-peak" class="hy-code">{{ fmtSmart(view.result.peakU) }}</span></dd>
              <dt>{{ t("tools.digitalpid-lab.labels.satSteps") }}</dt>
              <dd><span id="dp-sat" class="hy-code">{{ view.result.saturatedSteps }}</span></dd>
            </dl>
            <p class="hy-note">{{ t("tools.digitalpid-lab.notes.readout") }}</p>
          </div>
        </div>
      </template>
    </section>
  </div>
</template>

<style scoped>
.dp-mono {
  font-family: var(--hy-mono);
}
.dp-layout {
  display: flex;
  flex-wrap: wrap;
  gap: 18px;
  align-items: flex-start;
}
.dp-main {
  flex: 1 1 420px;
  min-width: 270px;
}
.dp-side {
  flex: 0 0 250px;
  min-width: 214px;
}
.dp-chart-head {
  display: flex;
  flex-wrap: wrap;
  align-items: baseline;
  justify-content: space-between;
  gap: 8px;
  margin: 6px 0 4px;
}
.dp-sub {
  font-size: 14px;
  font-weight: 600;
  margin: 10px 0 4px;
}
.dp-svg {
  width: 100%;
  height: auto;
  border: 1px solid var(--hy-border);
  border-radius: 10px;
  background: var(--hy-surface-2);
  display: block;
}
.dp-grid {
  stroke: var(--hy-border);
  stroke-width: 0.7;
}
.dp-zero {
  stroke: #a8a29e;
  stroke-width: 1;
}
.dp-ref {
  stroke: #0f766e;
  stroke-width: 1.5;
  stroke-dasharray: 6 4;
}
.dp-curve {
  stroke: #2563eb;
  stroke-width: 2;
  stroke-linejoin: round;
}
.dp-dot {
  fill: #f97316;
  opacity: 0.85;
}
.dp-dot--sat {
  fill: #dc2626;
}
.dp-tick {
  font-size: 10px;
  fill: var(--hy-muted);
  font-family: var(--hy-mono);
}
.dp-ax {
  font-size: 10px;
  fill: var(--hy-muted);
}
.dp-legend {
  display: inline-flex;
  flex-wrap: wrap;
  gap: 10px;
  font-size: 12px;
  color: var(--hy-muted);
  align-items: center;
}
.dp-swatch {
  display: inline-block;
  width: 14px;
  height: 3px;
  background: #2563eb;
  border-radius: 2px;
  margin-right: 4px;
  vertical-align: middle;
}
.dp-swatch--ref {
  background: repeating-linear-gradient(90deg, #0f766e 0 5px, transparent 5px 8px);
}
.dp-dot-key {
  display: inline-block;
  width: 6px;
  height: 6px;
  border-radius: 50%;
  background: #f97316;
  margin-right: 4px;
  vertical-align: middle;
}
.dp-kv {
  min-width: 0;
  margin: 0 0 8px;
}
.dp-kv dt {
  font-size: 12.5px;
}
.dp-kv dd {
  font-size: 13px;
}
.dp-kv dt,
.dp-kv dd {
  white-space: nowrap;
}
.dp-poles {
  white-space: normal !important;
  word-break: break-word;
  display: inline-block;
  max-width: 170px;
}
.dp-ok {
  color: #047857;
}
.dp-bad {
  color: #b91c1c;
}
</style>
