<script setup lang="ts">
import { computed, ref } from "vue";
import { useI18n } from "vue-i18n";
import {
  solveMosfet,
  type MosfetInput,
  type MosfetRegion,
  type MosfetResult,
} from "@haoyang/science-tools";

const { t } = useI18n();

interface MsPreset {
  key: "standard" | "degenerated" | "triode" | "lambda0";
  vdd: string;
  vth: string;
  kn: string;
  wl: string;
  r1: string;
  r2: string;
  rd: string;
  rs: string;
  bypassed: boolean;
  lambda: string;
  rsig: string;
  rl: string;
}

const BASE: MsPreset = {
  key: "standard",
  vdd: "12",
  vth: "1.5",
  kn: "200",
  wl: "20",
  r1: "200000",
  r2: "100000",
  rd: "4700",
  rs: "1000",
  bypassed: true,
  lambda: "0.02",
  rsig: "10000",
  rl: "20000",
};

const PRESETS: MsPreset[] = [
  BASE,
  { ...BASE, key: "degenerated", bypassed: false },
  { ...BASE, key: "triode", r2: "200000" },
  { ...BASE, key: "lambda0", lambda: "0" },
];

const vddInput = ref(BASE.vdd);
const vthInput = ref(BASE.vth);
const knInput = ref(BASE.kn);
const wlInput = ref(BASE.wl);
const r1Input = ref(BASE.r1);
const r2Input = ref(BASE.r2);
const rdInput = ref(BASE.rd);
const rsInput = ref(BASE.rs);
const bypassInput = ref(BASE.bypassed);
const lambdaInput = ref(BASE.lambda);
const rsigInput = ref(BASE.rsig);
const rlInput = ref(BASE.rl);

function applyPreset(p: MsPreset): void {
  vddInput.value = p.vdd;
  vthInput.value = p.vth;
  knInput.value = p.kn;
  wlInput.value = p.wl;
  r1Input.value = p.r1;
  r2Input.value = p.r2;
  rdInput.value = p.rd;
  rsInput.value = p.rs;
  bypassInput.value = p.bypassed;
  lambdaInput.value = p.lambda;
  rsigInput.value = p.rsig;
  rlInput.value = p.rl;
}

const activePreset = computed(() => {
  const match = PRESETS.find(
    (p) =>
      p.vdd === vddInput.value.trim() &&
      p.vth === vthInput.value.trim() &&
      p.kn === knInput.value.trim() &&
      p.wl === wlInput.value.trim() &&
      p.r1 === r1Input.value.trim() &&
      p.r2 === r2Input.value.trim() &&
      p.rd === rdInput.value.trim() &&
      p.rs === rsInput.value.trim() &&
      p.bypassed === bypassInput.value &&
      p.lambda === lambdaInput.value.trim() &&
      p.rsig === rsigInput.value.trim() &&
      p.rl === rlInput.value.trim(),
  );
  return match?.key ?? "";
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

function fmtOpt(value: number | null, digits = 3): string {
  return value === null ? "—" : fmt(value, digits);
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

const view = computed<{ result: MosfetResult | null; error: string }>(() => {
  const nums = [
    readNumber(vddInput.value),
    readNumber(vthInput.value),
    readNumber(knInput.value),
    readNumber(wlInput.value),
    readNumber(r1Input.value),
    readNumber(r2Input.value),
    readNumber(rdInput.value),
    readNumber(rsInput.value),
    readNumber(lambdaInput.value),
    readNumber(rsigInput.value),
    readNumber(rlInput.value),
  ];
  if (nums.some((v) => v === null)) return { result: null, error: t("tools.mosfet-lab.invalid") };
  try {
    const [vdd, vth, knUaV2, wl, r1, r2, rd, rs, lambda, rsig, rl] = nums as number[];
    const input: MosfetInput = {
      vdd: vdd!,
      vth: vth!,
      knUaV2: knUaV2!,
      wl: wl!,
      r1: r1!,
      r2: r2!,
      rd: rd!,
      rs: rs!,
      bypassed: bypassInput.value,
      lambda: lambda!,
      rsig: rsig!,
      rl: rl!,
    };
    return { result: solveMosfet(input), error: "" };
  } catch {
    return { result: null, error: t("tools.mosfet-lab.invalid") };
  }
});

const regionKey = computed<MosfetRegion>(() => view.value.result?.region ?? "saturation");

const OUT = { W: 540, H: 300, left: 62, right: 20, top: 18, bottom: 42 };
const XFER = { W: 540, H: 244, left: 62, right: 20, top: 18, bottom: 42 };

const outPlot = computed(() => {
  const r = view.value.result;
  if (!r) return null;
  const plotW = OUT.W - OUT.left - OUT.right;
  const plotH = OUT.H - OUT.top - OUT.bottom;
  const xMax = r.input.vdd * 1.06;
  const yMax = Math.max(r.dcShortCurrentMa, r.acShortCurrentMa ?? 0, r.idMa) * 1.12;
  const xOf = (v: number): number => OUT.left + (v / xMax) * plotW;
  const yOf = (v: number): number => OUT.top + (1 - v / yMax) * plotH;
  return {
    dcLine: { x1: xOf(0), y1: yOf(r.dcShortCurrentMa), x2: xOf(r.input.vdd), y2: yOf(0) },
    acLine:
      r.acCutoffV !== null && r.acShortCurrentMa !== null
        ? { x1: xOf(0), y1: yOf(r.acShortCurrentMa), x2: xOf(r.acCutoffV), y2: yOf(0) }
        : null,
    q: { x: xOf(r.vdsV), y: yOf(r.idMa) },
    xTicks: niceTicks(0, xMax, 4).map((v) => ({ v, x: xOf(v) })),
    yTicks: niceTicks(0, yMax, 4).map((v) => ({ v, y: yOf(v) })),
    plotW,
    plotH,
  };
});

const xferPlot = computed(() => {
  const r = view.value.result;
  if (!r) return null;
  const plotW = XFER.W - XFER.left - XFER.right;
  const plotH = XFER.H - XFER.top - XFER.bottom;
  const xMax = r.input.vdd;
  const yMax = Math.max(...r.transferCurve.map((p) => p.idMa), 0.001) * 1.12;
  const xOf = (v: number): number => XFER.left + (v / xMax) * plotW;
  const yOf = (v: number): number => XFER.top + (1 - v / yMax) * plotH;
  const path = r.transferCurve
    .map((p, i) => `${i === 0 ? "M" : "L"}${xOf(p.vgsV).toFixed(2)},${yOf(p.idMa).toFixed(2)}`)
    .join("");
  return {
    path,
    q: { x: xOf(Math.min(xMax, Math.max(0, r.vgsV))), y: yOf(Math.min(yMax, Math.max(0, r.idMa))) },
    xTicks: niceTicks(0, xMax, 4).map((v) => ({ v, x: xOf(v) })),
    yTicks: niceTicks(0, yMax, 4).map((v) => ({ v, y: yOf(v) })),
    plotW,
    plotH,
  };
});
</script>

<template>
  <div class="tool-stack">
    <section class="hy-panel">
      <div class="hy-panel__head">
        <h2>{{ t("tools.mosfet-lab.name") }}</h2>
        <div class="hy-chips">
          <button
            v-for="preset in PRESETS"
            :id="`ms-preset-${preset.key}`"
            :key="preset.key"
            type="button"
            class="hy-chip hy-chip--btn"
            :class="{ 'hy-chip--active': activePreset === preset.key }"
            @click="applyPreset(preset)"
          >
            {{ t(`tools.mosfet-lab.presets.${preset.key}`) }}
          </button>
        </div>
      </div>
      <p class="hy-note">{{ t("tools.mosfet-lab.hint") }}</p>

      <div class="hy-form-row">
        <div class="hy-field hy-field--plain">
          <label for="ms-vdd">{{ t("tools.mosfet-lab.fields.vdd") }}</label>
          <input id="ms-vdd" v-model="vddInput" class="hy-input ms-mono" type="text" inputmode="decimal" autocomplete="off" spellcheck="false" />
        </div>
        <div class="hy-field hy-field--plain">
          <label for="ms-vth">{{ t("tools.mosfet-lab.fields.vth") }}</label>
          <input id="ms-vth" v-model="vthInput" class="hy-input ms-mono" type="text" inputmode="decimal" autocomplete="off" spellcheck="false" />
        </div>
        <div class="hy-field hy-field--plain">
          <label for="ms-kn">{{ t("tools.mosfet-lab.fields.knUaV2") }}</label>
          <input id="ms-kn" v-model="knInput" class="hy-input ms-mono" type="text" inputmode="decimal" autocomplete="off" spellcheck="false" />
        </div>
        <div class="hy-field hy-field--plain">
          <label for="ms-wl">{{ t("tools.mosfet-lab.fields.wl") }}</label>
          <input id="ms-wl" v-model="wlInput" class="hy-input ms-mono" type="text" inputmode="decimal" autocomplete="off" spellcheck="false" />
        </div>
        <div class="hy-field hy-field--plain">
          <label for="ms-r1">{{ t("tools.mosfet-lab.fields.r1") }}</label>
          <input id="ms-r1" v-model="r1Input" class="hy-input ms-mono" type="text" inputmode="decimal" autocomplete="off" spellcheck="false" />
        </div>
        <div class="hy-field hy-field--plain">
          <label for="ms-r2">{{ t("tools.mosfet-lab.fields.r2") }}</label>
          <input id="ms-r2" v-model="r2Input" class="hy-input ms-mono" type="text" inputmode="decimal" autocomplete="off" spellcheck="false" />
        </div>
        <div class="hy-field hy-field--plain">
          <label for="ms-rd">{{ t("tools.mosfet-lab.fields.rd") }}</label>
          <input id="ms-rd" v-model="rdInput" class="hy-input ms-mono" type="text" inputmode="decimal" autocomplete="off" spellcheck="false" />
        </div>
        <div class="hy-field hy-field--plain">
          <label for="ms-rs">{{ t("tools.mosfet-lab.fields.rs") }}</label>
          <input id="ms-rs" v-model="rsInput" class="hy-input ms-mono" type="text" inputmode="decimal" autocomplete="off" spellcheck="false" />
        </div>
        <div class="hy-field hy-field--plain">
          <label for="ms-bypass">{{ t("tools.mosfet-lab.fields.bypassed") }}</label>
          <select id="ms-bypass" v-model="bypassInput" class="hy-input ms-mono">
            <option :value="true">{{ t("tools.mosfet-lab.labels.bypassedYes") }}</option>
            <option :value="false">{{ t("tools.mosfet-lab.labels.bypassedNo") }}</option>
          </select>
        </div>
        <div class="hy-field hy-field--plain">
          <label for="ms-lambda">{{ t("tools.mosfet-lab.fields.lambda") }}</label>
          <input id="ms-lambda" v-model="lambdaInput" class="hy-input ms-mono" type="text" inputmode="decimal" autocomplete="off" spellcheck="false" />
        </div>
        <div class="hy-field hy-field--plain">
          <label for="ms-rsig">{{ t("tools.mosfet-lab.fields.rsig") }}</label>
          <input id="ms-rsig" v-model="rsigInput" class="hy-input ms-mono" type="text" inputmode="decimal" autocomplete="off" spellcheck="false" />
        </div>
        <div class="hy-field hy-field--plain">
          <label for="ms-rl">{{ t("tools.mosfet-lab.fields.rl") }}</label>
          <input id="ms-rl" v-model="rlInput" class="hy-input ms-mono" type="text" inputmode="decimal" autocomplete="off" spellcheck="false" />
        </div>
      </div>

      <p v-if="view.error" id="ms-error" class="hy-error" role="alert">{{ view.error }}</p>

      <template v-else-if="view.result && outPlot && xferPlot">
        <div class="ms-layout">
          <div class="ms-main">
            <div class="ms-chart-head">
              <span class="ms-sub">{{ t("tools.mosfet-lab.labels.chartOut") }}</span>
              <span class="ms-legend">
                <span><i class="ms-swatch ms-swatch--dc" />{{ t("tools.mosfet-lab.labels.dcLine") }}</span>
                <span><i class="ms-swatch ms-swatch--ac" />{{ t("tools.mosfet-lab.labels.acLine") }}</span>
                <span><i class="ms-dot-legend" />{{ t("tools.mosfet-lab.labels.qPoint") }}</span>
              </span>
            </div>
            <svg id="ms-svg-out" class="ms-svg" :viewBox="`0 0 ${OUT.W} ${OUT.H}`" role="img" :aria-label="t('tools.mosfet-lab.labels.chartOut')">
              <line v-for="(tick, i) in outPlot.yTicks" :key="`oy${i}`" :x1="OUT.left" :y1="tick.y" :x2="OUT.W - OUT.right" :y2="tick.y" class="ms-grid" />
              <line v-for="(tick, i) in outPlot.xTicks" :key="`ox${i}`" :x1="tick.x" :y1="OUT.top" :x2="tick.x" :y2="OUT.H - OUT.bottom" class="ms-grid" />
              <line id="ms-dc-line" :x1="outPlot.dcLine.x1" :y1="outPlot.dcLine.y1" :x2="outPlot.dcLine.x2" :y2="outPlot.dcLine.y2" class="ms-line ms-line--dc" />
              <line v-if="outPlot.acLine" id="ms-ac-line" :x1="outPlot.acLine.x1" :y1="outPlot.acLine.y1" :x2="outPlot.acLine.x2" :y2="outPlot.acLine.y2" class="ms-line ms-line--ac" />
              <circle id="ms-q-dot" :cx="outPlot.q.x" :cy="outPlot.q.y" r="5.5" class="ms-dot" :class="{ 'ms-dot--triode': view.result.region === 'triode', 'ms-dot--cutoff': view.result.region === 'cutoff' }" />
              <text v-for="(tick, i) in outPlot.yTicks" :key="`oyl${i}`" :x="OUT.left - 8" :y="tick.y + 4" class="ms-tick" text-anchor="end">{{ fmt(tick.v, 2) }}</text>
              <text v-for="(tick, i) in outPlot.xTicks" :key="`oxl${i}`" :x="tick.x" :y="OUT.H - 20" class="ms-tick" text-anchor="middle">{{ fmt(tick.v, 1) }}</text>
              <text :x="OUT.left + outPlot.plotW / 2" :y="OUT.H - 5" class="ms-ax" text-anchor="middle">{{ t("tools.mosfet-lab.labels.axisVds") }}</text>
              <text :x="14" :y="OUT.top + outPlot.plotH / 2" class="ms-ax" text-anchor="middle" :transform="`rotate(-90 14 ${OUT.top + outPlot.plotH / 2})`">{{ t("tools.mosfet-lab.labels.axisId") }}</text>
            </svg>
            <p class="hy-note">{{ t("tools.mosfet-lab.notes.out") }}</p>

            <div class="ms-chart-head">
              <span class="ms-sub">{{ t("tools.mosfet-lab.labels.chartXfer") }}</span>
              <span class="ms-legend">
                <span><i class="ms-swatch ms-swatch--curve" />{{ t("tools.mosfet-lab.labels.xferCurve") }}</span>
                <span><i class="ms-dot-legend" />{{ t("tools.mosfet-lab.labels.qPoint") }}</span>
              </span>
            </div>
            <svg id="ms-svg-xfer" class="ms-svg" :viewBox="`0 0 ${XFER.W} ${XFER.H}`" role="img" :aria-label="t('tools.mosfet-lab.labels.chartXfer')">
              <line v-for="(tick, i) in xferPlot.yTicks" :key="`xy${i}`" :x1="XFER.left" :y1="tick.y" :x2="XFER.W - XFER.right" :y2="tick.y" class="ms-grid" />
              <line v-for="(tick, i) in xferPlot.xTicks" :key="`xx${i}`" :x1="tick.x" :y1="XFER.top" :x2="tick.x" :y2="XFER.H - XFER.bottom" class="ms-grid" />
              <path id="ms-xfer-curve" :d="xferPlot.path" class="ms-curve" fill="none" />
              <circle id="ms-xfer-dot" :cx="xferPlot.q.x" :cy="xferPlot.q.y" r="5" class="ms-dot" />
              <text v-for="(tick, i) in xferPlot.yTicks" :key="`xyl${i}`" :x="XFER.left - 8" :y="tick.y + 4" class="ms-tick" text-anchor="end">{{ fmt(tick.v, 0) }}</text>
              <text v-for="(tick, i) in xferPlot.xTicks" :key="`xxl${i}`" :x="tick.x" :y="XFER.H - 20" class="ms-tick" text-anchor="middle">{{ fmt(tick.v, 1) }}</text>
              <text :x="XFER.left + xferPlot.plotW / 2" :y="XFER.H - 5" class="ms-ax" text-anchor="middle">{{ t("tools.mosfet-lab.labels.axisVgs") }}</text>
              <text :x="14" :y="XFER.top + xferPlot.plotH / 2" class="ms-ax" text-anchor="middle" :transform="`rotate(-90 14 ${XFER.top + xferPlot.plotH / 2})`">{{ t("tools.mosfet-lab.labels.axisId") }}</text>
            </svg>
            <p class="hy-note">{{ t("tools.mosfet-lab.notes.xfer") }}</p>
          </div>

          <div class="ms-side">
            <p class="ms-status" :class="`ms-status--${regionKey}`">
              <span id="ms-region">{{ t(`tools.mosfet-lab.regions.${regionKey}`) }}</span>
            </p>
            <p v-if="view.result.region === 'triode'" id="ms-extra-note" class="hy-note ms-warn">{{ t("tools.mosfet-lab.notes.triode") }}</p>
            <p v-else-if="view.result.region === 'cutoff'" id="ms-extra-note" class="hy-note ms-warn">{{ t("tools.mosfet-lab.notes.cutoff") }}</p>
            <h3 class="ms-sub">{{ t("tools.mosfet-lab.labels.qGroup") }}</h3>
            <dl class="hy-kv ms-kv">
              <dt>{{ t("tools.mosfet-lab.labels.vg") }}</dt>
              <dd><span id="ms-vg" class="hy-code">{{ fmt(view.result.vgV, 3) }} V</span></dd>
              <dt>{{ t("tools.mosfet-lab.labels.vs") }}</dt>
              <dd><span id="ms-vs" class="hy-code">{{ fmt(view.result.vsV, 3) }} V</span></dd>
              <dt>{{ t("tools.mosfet-lab.labels.vd") }}</dt>
              <dd><span id="ms-vd" class="hy-code">{{ fmt(view.result.vdV, 3) }} V</span></dd>
              <dt>{{ t("tools.mosfet-lab.labels.vgs") }}</dt>
              <dd><span id="ms-vgs" class="hy-code">{{ fmt(view.result.vgsV, 3) }} V</span></dd>
              <dt>{{ t("tools.mosfet-lab.labels.vds") }}</dt>
              <dd><span id="ms-vds" class="hy-code">{{ fmt(view.result.vdsV, 3) }} V</span></dd>
              <dt>{{ t("tools.mosfet-lab.labels.vov") }}</dt>
              <dd><span id="ms-vov" class="hy-code">{{ fmt(view.result.vovV, 3) }} V</span></dd>
              <dt>{{ t("tools.mosfet-lab.labels.id") }}</dt>
              <dd><span id="ms-id" class="hy-code">{{ fmt(view.result.idMa, 4) }} mA</span></dd>
            </dl>
            <h3 class="ms-sub">{{ t("tools.mosfet-lab.labels.smallGroup") }}</h3>
            <dl class="hy-kv ms-kv">
              <dt>{{ t("tools.mosfet-lab.labels.gm") }}</dt>
              <dd><span id="ms-gm" class="hy-code">{{ fmtOpt(view.result.gmMs, 3) }}{{ view.result.gmMs === null ? "" : " mS" }}</span></dd>
              <dt>{{ t("tools.mosfet-lab.labels.ro") }}</dt>
              <dd><span id="ms-ro" class="hy-code">{{ fmtOpt(view.result.roOhm, 1) }}{{ view.result.roOhm === null ? "" : " Ω" }}</span></dd>
              <dt>{{ t("tools.mosfet-lab.labels.av") }}</dt>
              <dd><span id="ms-av" class="hy-code">{{ fmtOpt(view.result.voltageGain, 3) }}</span></dd>
              <dt>{{ t("tools.mosfet-lab.labels.rin") }}</dt>
              <dd><span id="ms-rin" class="hy-code">{{ fmt(view.result.inputOhm, 1) }} Ω</span></dd>
              <dt>{{ t("tools.mosfet-lab.labels.rout") }}</dt>
              <dd><span id="ms-rout" class="hy-code">{{ fmtOpt(view.result.outputOhm, 1) }}{{ view.result.outputOhm === null ? "" : " Ω" }}</span></dd>
              <dt>{{ t("tools.mosfet-lab.labels.avs") }}</dt>
              <dd><span id="ms-avs" class="hy-code">{{ fmtOpt(view.result.sourceGain, 3) }}</span></dd>
              <dt>{{ t("tools.mosfet-lab.labels.swing") }}</dt>
              <dd><span id="ms-swing" class="hy-code">{{ fmtOpt(view.result.peakSwingV, 4) }}{{ view.result.peakSwingV === null ? "" : " V" }}</span></dd>
              <dt>{{ t("tools.mosfet-lab.labels.acLoad") }}</dt>
              <dd><span id="ms-acload" class="hy-code">{{ fmt(view.result.acLoadOhm, 1) }} Ω</span></dd>
            </dl>
            <p class="hy-note">{{ t("tools.mosfet-lab.notes.readout") }}</p>
          </div>
        </div>
      </template>
    </section>
  </div>
</template>

<style scoped>
.ms-mono {
  font-family: var(--hy-mono);
}
.ms-layout {
  display: flex;
  flex-wrap: wrap;
  gap: 18px;
  align-items: flex-start;
}
.ms-main {
  flex: 1 1 460px;
  min-width: 280px;
}
.ms-side {
  flex: 0 0 258px;
  min-width: 226px;
}
.ms-chart-head {
  display: flex;
  flex-wrap: wrap;
  align-items: baseline;
  justify-content: space-between;
  gap: 8px;
  margin: 8px 0 5px;
}
.ms-sub {
  font-size: 14px;
  font-weight: 600;
  margin: 0 0 4px;
}
.ms-svg {
  width: 100%;
  height: auto;
  border: 1px solid var(--hy-border);
  border-radius: 10px;
  background: var(--hy-surface-2);
  display: block;
}
.ms-grid {
  stroke: var(--hy-border);
  stroke-width: 0.7;
}
.ms-line {
  stroke-width: 2;
}
.ms-line--dc {
  stroke: #2563eb;
}
.ms-line--ac {
  stroke: #d97706;
  stroke-dasharray: 7 4;
}
.ms-curve {
  stroke: #7c3aed;
  stroke-width: 2.3;
  stroke-linejoin: round;
  stroke-linecap: round;
}
.ms-dot {
  fill: #dc2626;
  stroke: var(--hy-surface);
  stroke-width: 1.5;
}
.ms-dot--triode {
  fill: #d97706;
}
.ms-dot--cutoff {
  fill: #6b7280;
}
.ms-tick {
  font-size: 10px;
  fill: var(--hy-muted);
  font-family: var(--hy-mono);
}
.ms-ax {
  font-size: 10.5px;
  fill: var(--hy-muted);
}
.ms-legend {
  display: inline-flex;
  flex-wrap: wrap;
  gap: 10px;
  font-size: 12px;
  color: var(--hy-muted);
  align-items: center;
}
.ms-swatch {
  display: inline-block;
  width: 12px;
  height: 3px;
  margin-right: 4px;
  vertical-align: middle;
  border-radius: 2px;
}
.ms-swatch--dc {
  background: #2563eb;
}
.ms-swatch--ac {
  background: #d97706;
}
.ms-swatch--curve {
  background: #7c3aed;
}
.ms-dot-legend {
  display: inline-block;
  width: 8px;
  height: 8px;
  margin-right: 4px;
  border-radius: 50%;
  background: #dc2626;
  vertical-align: middle;
}
.ms-status {
  display: inline-block;
  margin: 4px 0 8px;
  padding: 6px 12px;
  border-radius: 999px;
  font-size: 13px;
  font-weight: 600;
}
.ms-status--saturation {
  background: rgba(22, 163, 74, 0.14);
  color: #15803d;
}
.ms-status--triode {
  background: rgba(217, 119, 6, 0.16);
  color: #b45309;
}
.ms-status--cutoff {
  background: rgba(107, 114, 128, 0.16);
  color: #4b5563;
}
.ms-warn {
  color: #b45309;
}
.ms-kv {
  min-width: 0;
  margin: 0 0 8px;
}
.ms-kv dt,
.ms-kv dd {
  white-space: nowrap;
}
</style>
