<script setup lang="ts">
import { computed, ref } from "vue";
import { useI18n } from "vue-i18n";
import { solveSolar, type SolarInput, type SolarResult } from "@haoyang/science-tools";

const { t } = useI18n();

const irradianceInput = ref("1000");
const tempInput = ref("25");
const cellsInput = ref("60");
const idealityInput = ref("1.2");
const iPhInput = ref("8.5");
const i0Input = ref("1e-9");
const rsInput = ref("0.35");
const rshInput = ref("300");

interface SlPreset {
  key: "stc" | "low-light" | "hot" | "degraded";
  g: string;
  t: string;
  cells: string;
  n: string;
  iph: string;
  i0: string;
  rs: string;
  rsh: string;
}

const PRESETS: SlPreset[] = [
  { key: "stc", g: "1000", t: "25", cells: "60", n: "1.2", iph: "8.5", i0: "1e-9", rs: "0.35", rsh: "300" },
  { key: "low-light", g: "300", t: "25", cells: "60", n: "1.2", iph: "8.5", i0: "1e-9", rs: "0.35", rsh: "300" },
  { key: "hot", g: "1000", t: "60", cells: "60", n: "1.2", iph: "8.5", i0: "1e-9", rs: "0.35", rsh: "300" },
  { key: "degraded", g: "1000", t: "25", cells: "60", n: "1.2", iph: "8.5", i0: "1e-9", rs: "1.0", rsh: "80" },
];

function applyPreset(preset: SlPreset): void {
  irradianceInput.value = preset.g;
  tempInput.value = preset.t;
  cellsInput.value = preset.cells;
  idealityInput.value = preset.n;
  iPhInput.value = preset.iph;
  i0Input.value = preset.i0;
  rsInput.value = preset.rs;
  rshInput.value = preset.rsh;
}

const activePreset = computed(() => {
  const m = PRESETS.find(
    (p) =>
      p.g === irradianceInput.value.trim() &&
      p.t === tempInput.value.trim() &&
      p.cells === cellsInput.value.trim() &&
      p.n === idealityInput.value.trim() &&
      p.iph === iPhInput.value.trim() &&
      p.i0 === i0Input.value.trim() &&
      p.rs === rsInput.value.trim() &&
      p.rsh === rshInput.value.trim(),
  );
  return m?.key ?? "";
});

function readNumber(text: string): number | null {
  const value = text.trim();
  if (!value) return null;
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : null;
}

function fmt(value: number, digits = 2): string {
  if (!Number.isFinite(value)) return "—";
  const fixed = value.toFixed(digits);
  return fixed.startsWith("-0.") && Number(fixed) === 0 ? (0).toFixed(digits) : fixed;
}

function niceTicks(min: number, max: number, count = 4): number[] {
  const span = max - min;
  if (!(span > 0)) return [min];
  const rawStep = span / count;
  const pow = Math.pow(10, Math.floor(Math.log10(rawStep)));
  const candidates = [1, 2, 2.5, 5, 10].map((m) => m * pow);
  const step = candidates.find((c) => c >= rawStep) ?? candidates[candidates.length - 1]!;
  const start = Math.ceil(min / step - 1e-9) * step;
  const out: number[] = [];
  for (let v = start; v <= max + step * 1e-6; v += step) out.push(Number(v.toPrecision(10)));
  return out;
}

interface SlView {
  error: string;
  result: SolarResult | null;
}

const view = computed<SlView>(() => {
  const g = readNumber(irradianceInput.value);
  const tempC = readNumber(tempInput.value);
  const cells = readNumber(cellsInput.value);
  const ideality = readNumber(idealityInput.value);
  const iPhRef = readNumber(iPhInput.value);
  const i0Ref = readNumber(i0Input.value);
  const rs = readNumber(rsInput.value);
  const rsh = readNumber(rshInput.value);
  if ([g, tempC, cells, ideality, iPhRef, i0Ref, rs, rsh].some((v) => v === null)) {
    return { error: t("tools.solar-lab.invalid"), result: null };
  }
  const input: SolarInput = {
    irradiance: g as number,
    cellTempC: tempC as number,
    cells: cells as number,
    ideality: ideality as number,
    iPhRef: iPhRef as number,
    i0Ref: i0Ref as number,
    rs: rs as number,
    rsh: rsh as number,
  };
  try {
    return { error: "", result: solveSolar(input) };
  } catch {
    return { error: t("tools.solar-lab.invalid"), result: null };
  }
});

const IV = { W: 560, H: 250, left: 56, right: 18, top: 16, bottom: 42 };
const PV = { W: 560, H: 236, left: 56, right: 18, top: 16, bottom: 42 };

function makePlot(box: typeof IV, r: SolarResult, yMaxRaw: number, getter: (p: SolarResult["curve"][number]) => number, markerY: number) {
  const plotW = box.W - box.left - box.right;
  const plotH = box.H - box.top - box.bottom;
  const xOf = (v: number): number => box.left + (v / r.voc) * plotW;
  const yMax = yMaxRaw * 1.12 || 1;
  const yOf = (value: number): number => box.top + (1 - value / yMax) * plotH;
  const path = r.curve.map((p, i) => `${i === 0 ? "M" : "L"}${xOf(p.voltage).toFixed(2)},${yOf(getter(p)).toFixed(2)}`).join("");
  return {
    path,
    xOf,
    yOf,
    xTicks: niceTicks(0, r.voc, 4).map((value) => ({ value, x: xOf(value) })),
    yTicks: niceTicks(0, yMax, 4).map((value) => ({ value, y: yOf(value) })),
    marker: { x: xOf(r.vmp), y: yOf(markerY) },
    markX: xOf(r.vmp),
    plotW,
    plotH,
  };
}

const ivPlot = computed(() => {
  const r = view.value.result;
  if (!r) return null;
  return makePlot(IV, r, r.isc, (p) => p.current, r.imp);
});

const pvPlot = computed(() => {
  const r = view.value.result;
  if (!r) return null;
  return makePlot(PV, r, r.pmax, (p) => p.power, r.pmax);
});
</script>

<template>
  <div class="tool-stack">
    <section class="hy-panel">
      <div class="hy-panel__head">
        <h2>{{ t("tools.solar-lab.name") }}</h2>
        <div class="hy-chips">
          <button
            v-for="preset in PRESETS"
            :id="`sl-preset-${preset.key}`"
            :key="preset.key"
            type="button"
            class="hy-chip hy-chip--btn"
            :class="{ 'hy-chip--active': activePreset === preset.key }"
            @click="applyPreset(preset)"
          >
            {{ t(`tools.solar-lab.presets.${preset.key}`) }}
          </button>
        </div>
      </div>
      <p class="hy-note">{{ t("tools.solar-lab.hint") }}</p>

      <div class="hy-form-row">
        <div class="hy-field hy-field--plain">
          <label for="sl-g">{{ t("tools.solar-lab.fields.irradiance") }}</label>
          <input id="sl-g" v-model="irradianceInput" class="hy-input sl-mono" type="text" inputmode="decimal" autocomplete="off" spellcheck="false" />
        </div>
        <div class="hy-field hy-field--plain">
          <label for="sl-t">{{ t("tools.solar-lab.fields.temp") }}</label>
          <input id="sl-t" v-model="tempInput" class="hy-input sl-mono" type="text" inputmode="decimal" autocomplete="off" spellcheck="false" />
        </div>
        <div class="hy-field hy-field--plain">
          <label for="sl-cells">{{ t("tools.solar-lab.fields.cells") }}</label>
          <input id="sl-cells" v-model="cellsInput" class="hy-input sl-mono" type="text" inputmode="numeric" autocomplete="off" spellcheck="false" />
        </div>
        <div class="hy-field hy-field--plain">
          <label for="sl-n">{{ t("tools.solar-lab.fields.ideality") }}</label>
          <input id="sl-n" v-model="idealityInput" class="hy-input sl-mono" type="text" inputmode="decimal" autocomplete="off" spellcheck="false" />
        </div>
        <div class="hy-field hy-field--plain">
          <label for="sl-iph">{{ t("tools.solar-lab.fields.iPhRef") }}</label>
          <input id="sl-iph" v-model="iPhInput" class="hy-input sl-mono" type="text" inputmode="decimal" autocomplete="off" spellcheck="false" />
        </div>
        <div class="hy-field hy-field--plain">
          <label for="sl-i0ref">{{ t("tools.solar-lab.fields.i0Ref") }}</label>
          <input id="sl-i0ref" v-model="i0Input" class="hy-input sl-mono" type="text" inputmode="decimal" autocomplete="off" spellcheck="false" />
        </div>
        <div class="hy-field hy-field--plain">
          <label for="sl-rs">{{ t("tools.solar-lab.fields.rs") }}</label>
          <input id="sl-rs" v-model="rsInput" class="hy-input sl-mono" type="text" inputmode="decimal" autocomplete="off" spellcheck="false" />
        </div>
        <div class="hy-field hy-field--plain">
          <label for="sl-rsh">{{ t("tools.solar-lab.fields.rsh") }}</label>
          <input id="sl-rsh" v-model="rshInput" class="hy-input sl-mono" type="text" inputmode="decimal" autocomplete="off" spellcheck="false" />
        </div>
      </div>

      <p v-if="view.error" id="sl-error" class="hy-error" role="alert">{{ view.error }}</p>

      <template v-else-if="view.result && ivPlot && pvPlot">
        <div class="sl-layout">
          <div class="sl-main">
            <div class="sl-chart-head">
              <span class="sl-sub">{{ t("tools.solar-lab.labels.ivChart") }}</span>
              <span class="sl-legend">
                <span><i class="sl-swatch sl-swatch--iv" />{{ t("tools.solar-lab.labels.ivCurve") }}</span>
                <span><i class="sl-dot sl-dot--mpp" />{{ t("tools.solar-lab.labels.mpp") }}</span>
              </span>
            </div>
            <svg id="sl-svg-iv" class="sl-svg" :viewBox="`0 0 ${IV.W} ${IV.H}`" role="img" :aria-label="t('tools.solar-lab.labels.ivChart')">
              <line v-for="(tick, i) in ivPlot.yTicks" :key="`iy${i}`" :x1="IV.left" :y1="tick.y" :x2="IV.W - IV.right" :y2="tick.y" class="sl-grid" />
              <line v-for="(tick, i) in ivPlot.xTicks" :key="`ix${i}`" :x1="tick.x" :y1="IV.top" :x2="tick.x" :y2="IV.H - IV.bottom" class="sl-grid" />
              <line :x1="ivPlot.markX" :y1="IV.top" :x2="ivPlot.markX" :y2="IV.H - IV.bottom" class="sl-markerline" />
              <path :d="ivPlot.path" class="sl-curve sl-curve--iv" fill="none" />
              <circle id="sl-mpp-iv" :cx="ivPlot.marker.x" :cy="ivPlot.marker.y" r="5" class="sl-mpp" />
              <text v-for="(tick, i) in ivPlot.yTicks" :key="`iyl${i}`" :x="IV.left - 7" :y="tick.y + 4" class="sl-tick" text-anchor="end">{{ fmt(tick.value, 1) }}</text>
              <text v-for="(tick, i) in ivPlot.xTicks" :key="`ixl${i}`" :x="tick.x" :y="IV.H - 20" class="sl-tick" text-anchor="middle">{{ fmt(tick.value, 1) }}</text>
              <text :x="IV.left + ivPlot.plotW / 2" :y="IV.H - 5" class="sl-ax" text-anchor="middle">{{ t("tools.solar-lab.labels.axisVoltage") }}</text>
              <text :x="13" :y="IV.top + ivPlot.plotH / 2" class="sl-ax" text-anchor="middle" :transform="`rotate(-90 13 ${IV.top + ivPlot.plotH / 2})`">{{ t("tools.solar-lab.labels.axisCurrent") }}</text>
            </svg>

            <div class="sl-chart-head">
              <span class="sl-sub">{{ t("tools.solar-lab.labels.pvChart") }}</span>
              <span class="sl-legend">
                <span><i class="sl-swatch sl-swatch--pv" />{{ t("tools.solar-lab.labels.pvCurve") }}</span>
                <span><i class="sl-dot sl-dot--mpp" />{{ t("tools.solar-lab.labels.mpp") }}</span>
              </span>
            </div>
            <svg id="sl-svg-pv" class="sl-svg" :viewBox="`0 0 ${PV.W} ${PV.H}`" role="img" :aria-label="t('tools.solar-lab.labels.pvChart')">
              <line v-for="(tick, i) in pvPlot.yTicks" :key="`py${i}`" :x1="PV.left" :y1="tick.y" :x2="PV.W - PV.right" :y2="tick.y" class="sl-grid" />
              <line v-for="(tick, i) in pvPlot.xTicks" :key="`px${i}`" :x1="tick.x" :y1="PV.top" :x2="tick.x" :y2="PV.H - PV.bottom" class="sl-grid" />
              <line :x1="pvPlot.markX" :y1="PV.top" :x2="pvPlot.markX" :y2="PV.H - PV.bottom" class="sl-markerline" />
              <path :d="pvPlot.path" class="sl-curve sl-curve--pv" fill="none" />
              <circle id="sl-mpp-pv" :cx="pvPlot.marker.x" :cy="pvPlot.marker.y" r="5" class="sl-mpp" />
              <text v-for="(tick, i) in pvPlot.yTicks" :key="`pyl${i}`" :x="PV.left - 7" :y="tick.y + 4" class="sl-tick" text-anchor="end">{{ fmt(tick.value, 0) }}</text>
              <text v-for="(tick, i) in pvPlot.xTicks" :key="`pxl${i}`" :x="tick.x" :y="PV.H - 20" class="sl-tick" text-anchor="middle">{{ fmt(tick.value, 1) }}</text>
              <text :x="PV.left + pvPlot.plotW / 2" :y="PV.H - 5" class="sl-ax" text-anchor="middle">{{ t("tools.solar-lab.labels.axisVoltage") }}</text>
              <text :x="13" :y="PV.top + pvPlot.plotH / 2" class="sl-ax" text-anchor="middle" :transform="`rotate(-90 13 ${PV.top + pvPlot.plotH / 2})`">{{ t("tools.solar-lab.labels.axisPower") }}</text>
            </svg>
            <p class="hy-note">{{ t("tools.solar-lab.notes.chart") }}</p>
          </div>

          <div class="sl-side">
            <h3 class="sl-sub">{{ t("tools.solar-lab.labels.readouts") }}</h3>
            <dl class="hy-kv sl-kv">
              <dt>{{ t("tools.solar-lab.labels.isc") }}</dt>
              <dd><span id="sl-isc" class="hy-code">{{ fmt(view.result.isc, 3) }} A</span></dd>
              <dt>{{ t("tools.solar-lab.labels.voc") }}</dt>
              <dd><span id="sl-voc" class="hy-code">{{ fmt(view.result.voc, 3) }} V</span></dd>
              <dt>{{ t("tools.solar-lab.labels.vmp") }}</dt>
              <dd><span id="sl-vmp" class="hy-code">{{ fmt(view.result.vmp, 3) }} V</span></dd>
              <dt>{{ t("tools.solar-lab.labels.imp") }}</dt>
              <dd><span id="sl-imp" class="hy-code">{{ fmt(view.result.imp, 3) }} A</span></dd>
              <dt>{{ t("tools.solar-lab.labels.pmax") }}</dt>
              <dd><span id="sl-pmax" class="hy-code">{{ fmt(view.result.pmax, 2) }} W</span></dd>
              <dt>{{ t("tools.solar-lab.labels.ff") }}</dt>
              <dd><span id="sl-ff" class="hy-code">{{ fmt(view.result.fillFactor, 4) }}</span></dd>
              <dt>{{ t("tools.solar-lab.labels.iPh") }}</dt>
              <dd><span id="sl-iph-out" class="hy-code">{{ fmt(view.result.iPh, 3) }} A</span></dd>
              <dt>{{ t("tools.solar-lab.labels.i0") }}</dt>
              <dd><span id="sl-i0-out" class="hy-code">{{ view.result.i0.toExponential(3) }} A</span></dd>
              <dt>{{ t("tools.solar-lab.labels.vt") }}</dt>
              <dd><span id="sl-vt" class="hy-code">{{ fmt(view.result.thermalVoltage, 4) }} V</span></dd>
            </dl>
            <p class="hy-note">{{ t("tools.solar-lab.notes.readout") }}</p>
          </div>
        </div>
      </template>
    </section>
  </div>
</template>

<style scoped>
.sl-mono {
  font-family: var(--hy-mono);
}
.sl-layout {
  display: flex;
  flex-wrap: wrap;
  gap: 18px;
  align-items: flex-start;
}
.sl-main {
  flex: 1 1 470px;
  min-width: 280px;
}
.sl-side {
  flex: 0 0 246px;
  min-width: 220px;
}
.sl-chart-head {
  display: flex;
  flex-wrap: wrap;
  align-items: baseline;
  justify-content: space-between;
  gap: 8px;
  margin: 6px 0 5px;
}
.sl-sub {
  font-size: 14px;
  font-weight: 600;
  margin: 0 0 4px;
}
.sl-svg {
  width: 100%;
  height: auto;
  border: 1px solid var(--hy-border);
  border-radius: 10px;
  background: var(--hy-surface-2);
  display: block;
}
.sl-grid {
  stroke: var(--hy-border);
  stroke-width: 0.7;
}
.sl-markerline {
  stroke: #94a3b8;
  stroke-width: 1;
  stroke-dasharray: 4 3;
}
.sl-curve {
  stroke-width: 2.3;
  stroke-linejoin: round;
}
.sl-curve--iv {
  stroke: #2563eb;
}
.sl-curve--pv {
  stroke: #059669;
}
.sl-mpp {
  fill: #dc2626;
  stroke: var(--hy-surface);
  stroke-width: 1.3;
}
.sl-tick {
  font-size: 10px;
  fill: var(--hy-muted);
  font-family: var(--hy-mono);
}
.sl-ax {
  font-size: 10.5px;
  fill: var(--hy-muted);
}
.sl-legend {
  display: inline-flex;
  flex-wrap: wrap;
  gap: 10px;
  font-size: 12px;
  color: var(--hy-muted);
}
.sl-legend span {
  display: inline-flex;
  align-items: center;
  gap: 5px;
}
.sl-swatch {
  width: 14px;
  height: 4px;
  border-radius: 2px;
  display: inline-block;
}
.sl-swatch--iv {
  background: #2563eb;
}
.sl-swatch--pv {
  background: #059669;
}
.sl-dot {
  width: 8px;
  height: 8px;
  border-radius: 50%;
  display: inline-block;
}
.sl-dot--mpp {
  background: #dc2626;
}
.sl-kv {
  min-width: 0;
  margin: 0 0 6px;
}
.sl-kv dt,
.sl-kv dd {
  white-space: nowrap;
}
@media (max-width: 560px) {
  .sl-layout {
    flex-direction: column;
  }
  .sl-side {
    flex: 1 1 auto;
    width: 100%;
  }
}
</style>
