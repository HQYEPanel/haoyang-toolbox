<script setup lang="ts">
import { computed, ref } from "vue";
import { useI18n } from "vue-i18n";
import {
  solveBjt,
  type BjtInput,
  type BjtRegion,
  type BjtResult,
} from "@haoyang/science-tools";

const { t } = useI18n();

interface BjPreset {
  key: "standard" | "degenerated" | "saturated" | "highgain";
  vcc: string;
  r1: string;
  r2: string;
  rc: string;
  re: string;
  bypassed: boolean;
  beta: string;
  vbe: string;
  rs: string;
  rl: string;
}

const PRESETS: BjPreset[] = [
  { key: "standard", vcc: "12", r1: "47000", r2: "10000", rc: "2200", re: "470", bypassed: true, beta: "150", vbe: "0.7", rs: "600", rl: "4700" },
  { key: "degenerated", vcc: "12", r1: "47000", r2: "10000", rc: "2200", re: "470", bypassed: false, beta: "150", vbe: "0.7", rs: "600", rl: "4700" },
  { key: "saturated", vcc: "12", r1: "22000", r2: "10000", rc: "2200", re: "470", bypassed: true, beta: "150", vbe: "0.7", rs: "600", rl: "4700" },
  { key: "highgain", vcc: "12", r1: "68000", r2: "10000", rc: "4700", re: "470", bypassed: true, beta: "250", vbe: "0.7", rs: "600", rl: "22000" },
];

const vccInput = ref(PRESETS[0]!.vcc);
const r1Input = ref(PRESETS[0]!.r1);
const r2Input = ref(PRESETS[0]!.r2);
const rcInput = ref(PRESETS[0]!.rc);
const reInput = ref(PRESETS[0]!.re);
const bypassInput = ref(PRESETS[0]!.bypassed);
const betaInput = ref(PRESETS[0]!.beta);
const vbeInput = ref(PRESETS[0]!.vbe);
const rsInput = ref(PRESETS[0]!.rs);
const rlInput = ref(PRESETS[0]!.rl);

function applyPreset(p: BjPreset): void {
  vccInput.value = p.vcc;
  r1Input.value = p.r1;
  r2Input.value = p.r2;
  rcInput.value = p.rc;
  reInput.value = p.re;
  bypassInput.value = p.bypassed;
  betaInput.value = p.beta;
  vbeInput.value = p.vbe;
  rsInput.value = p.rs;
  rlInput.value = p.rl;
}

const activePreset = computed(() => {
  const match = PRESETS.find(
    (p) =>
      p.vcc === vccInput.value.trim() &&
      p.r1 === r1Input.value.trim() &&
      p.r2 === r2Input.value.trim() &&
      p.rc === rcInput.value.trim() &&
      p.re === reInput.value.trim() &&
      p.bypassed === bypassInput.value &&
      p.beta === betaInput.value.trim() &&
      p.vbe === vbeInput.value.trim() &&
      p.rs === rsInput.value.trim() &&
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

function fmtOpt(value: number | null, digits = 2): string {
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

const view = computed<{ result: BjtResult | null; error: string }>(() => {
  const nums = [
    readNumber(vccInput.value),
    readNumber(r1Input.value),
    readNumber(r2Input.value),
    readNumber(rcInput.value),
    readNumber(reInput.value),
    readNumber(betaInput.value),
    readNumber(vbeInput.value),
    readNumber(rsInput.value),
    readNumber(rlInput.value),
  ];
  if (nums.some((v) => v === null)) return { result: null, error: t("tools.bjt-lab.invalid") };
  try {
    const [vcc, r1, r2, rc, re, beta, vbe, rs, rl] = nums as number[];
    const input: BjtInput = {
      vcc: vcc!,
      r1: r1!,
      r2: r2!,
      rc: rc!,
      re: re!,
      bypassed: bypassInput.value,
      beta: beta!,
      vbe: vbe!,
      rs: rs!,
      rl: rl!,
    };
    return { result: solveBjt(input), error: "" };
  } catch {
    return { result: null, error: t("tools.bjt-lab.invalid") };
  }
});

const regionKey = computed<BjtRegion>(() => view.value.result?.region ?? "active");

const OUT = { W: 540, H: 296, left: 60, right: 20, top: 18, bottom: 42 };
const BETA = { W: 540, H: 240, left: 60, right: 20, top: 18, bottom: 42 };

const outPlot = computed(() => {
  const r = view.value.result;
  if (!r) return null;
  const plotW = OUT.W - OUT.left - OUT.right;
  const plotH = OUT.H - OUT.top - OUT.bottom;
  const xMax = r.input.vcc * 1.06;
  const yMax = Math.max(r.dcShortCurrentMa, r.acShortCurrentMa ?? 0, r.collectorCurrentMa) * 1.12;
  const xOf = (v: number): number => OUT.left + (v / xMax) * plotW;
  const yOf = (v: number): number => OUT.top + (1 - v / yMax) * plotH;
  return {
    dcLine: { x1: xOf(0), y1: yOf(r.dcShortCurrentMa), x2: xOf(r.dcCutoffV), y2: yOf(0) },
    acLine:
      r.acCutoffV !== null && r.acShortCurrentMa !== null
        ? { x1: xOf(0), y1: yOf(r.acShortCurrentMa), x2: xOf(r.acCutoffV), y2: yOf(0) }
        : null,
    q: { x: xOf(r.vceV), y: yOf(r.collectorCurrentMa) },
    xTicks: niceTicks(0, xMax, 4).map((v) => ({ v, x: xOf(v) })),
    yTicks: niceTicks(0, yMax, 4).map((v) => ({ v, y: yOf(v) })),
    plotW,
    plotH,
  };
});

const betaPlot = computed(() => {
  const r = view.value.result;
  if (!r) return null;
  const plotW = BETA.W - BETA.left - BETA.right;
  const plotH = BETA.H - BETA.top - BETA.bottom;
  const bMin = r.betaCurve[0]!.beta;
  const bMax = r.betaCurve[r.betaCurve.length - 1]!.beta;
  const yMax = Math.max(...r.betaCurve.map((p) => p.icMa)) * 1.12;
  const xOf = (b: number): number => BETA.left + ((b - bMin) / (bMax - bMin)) * plotW;
  const yOf = (v: number): number => BETA.top + (1 - v / yMax) * plotH;
  const path = r.betaCurve
    .map((p, i) => `${i === 0 ? "M" : "L"}${xOf(p.beta).toFixed(2)},${yOf(p.icMa).toFixed(2)}`)
    .join("");
  return {
    path,
    cur: { x: xOf(r.input.beta), y: yOf(r.collectorCurrentMa) },
    xTicks: niceTicks(bMin, bMax, 4).map((v) => ({ v, x: xOf(v) })),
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
        <h2>{{ t("tools.bjt-lab.name") }}</h2>
        <div class="hy-chips">
          <button
            v-for="preset in PRESETS"
            :id="`bj-preset-${preset.key}`"
            :key="preset.key"
            type="button"
            class="hy-chip hy-chip--btn"
            :class="{ 'hy-chip--active': activePreset === preset.key }"
            @click="applyPreset(preset)"
          >
            {{ t(`tools.bjt-lab.presets.${preset.key}`) }}
          </button>
        </div>
      </div>
      <p class="hy-note">{{ t("tools.bjt-lab.hint") }}</p>

      <div class="hy-form-row">
        <div class="hy-field hy-field--plain">
          <label for="bj-vcc">{{ t("tools.bjt-lab.fields.vcc") }}</label>
          <input id="bj-vcc" v-model="vccInput" class="hy-input bj-mono" type="text" inputmode="decimal" autocomplete="off" spellcheck="false" />
        </div>
        <div class="hy-field hy-field--plain">
          <label for="bj-r1">{{ t("tools.bjt-lab.fields.r1") }}</label>
          <input id="bj-r1" v-model="r1Input" class="hy-input bj-mono" type="text" inputmode="decimal" autocomplete="off" spellcheck="false" />
        </div>
        <div class="hy-field hy-field--plain">
          <label for="bj-r2">{{ t("tools.bjt-lab.fields.r2") }}</label>
          <input id="bj-r2" v-model="r2Input" class="hy-input bj-mono" type="text" inputmode="decimal" autocomplete="off" spellcheck="false" />
        </div>
        <div class="hy-field hy-field--plain">
          <label for="bj-rc">{{ t("tools.bjt-lab.fields.rc") }}</label>
          <input id="bj-rc" v-model="rcInput" class="hy-input bj-mono" type="text" inputmode="decimal" autocomplete="off" spellcheck="false" />
        </div>
        <div class="hy-field hy-field--plain">
          <label for="bj-re">{{ t("tools.bjt-lab.fields.re") }}</label>
          <input id="bj-re" v-model="reInput" class="hy-input bj-mono" type="text" inputmode="decimal" autocomplete="off" spellcheck="false" />
        </div>
        <div class="hy-field hy-field--plain">
          <label for="bj-bypass">{{ t("tools.bjt-lab.fields.bypassed") }}</label>
          <select id="bj-bypass" v-model="bypassInput" class="hy-input bj-mono">
            <option :value="true">{{ t("tools.bjt-lab.labels.bypassedYes") }}</option>
            <option :value="false">{{ t("tools.bjt-lab.labels.bypassedNo") }}</option>
          </select>
        </div>
        <div class="hy-field hy-field--plain">
          <label for="bj-beta">{{ t("tools.bjt-lab.fields.beta") }}</label>
          <input id="bj-beta" v-model="betaInput" class="hy-input bj-mono" type="text" inputmode="decimal" autocomplete="off" spellcheck="false" />
        </div>
        <div class="hy-field hy-field--plain">
          <label for="bj-vbe">{{ t("tools.bjt-lab.fields.vbe") }}</label>
          <input id="bj-vbe" v-model="vbeInput" class="hy-input bj-mono" type="text" inputmode="decimal" autocomplete="off" spellcheck="false" />
        </div>
        <div class="hy-field hy-field--plain">
          <label for="bj-rs">{{ t("tools.bjt-lab.fields.rs") }}</label>
          <input id="bj-rs" v-model="rsInput" class="hy-input bj-mono" type="text" inputmode="decimal" autocomplete="off" spellcheck="false" />
        </div>
        <div class="hy-field hy-field--plain">
          <label for="bj-rl">{{ t("tools.bjt-lab.fields.rl") }}</label>
          <input id="bj-rl" v-model="rlInput" class="hy-input bj-mono" type="text" inputmode="decimal" autocomplete="off" spellcheck="false" />
        </div>
      </div>

      <p v-if="view.error" id="bj-error" class="hy-error" role="alert">{{ view.error }}</p>

      <template v-else-if="view.result && outPlot && betaPlot">
        <div class="bj-layout">
          <div class="bj-main">
            <div class="bj-chart-head">
              <span class="bj-sub">{{ t("tools.bjt-lab.labels.chartOut") }}</span>
              <span class="bj-legend">
                <span><i class="bj-swatch bj-swatch--dc" />{{ t("tools.bjt-lab.labels.dcLine") }}</span>
                <span><i class="bj-swatch bj-swatch--ac" />{{ t("tools.bjt-lab.labels.acLine") }}</span>
                <span><i class="bj-dot-legend" />{{ t("tools.bjt-lab.labels.qPoint") }}</span>
              </span>
            </div>
            <svg id="bj-svg-out" class="bj-svg" :viewBox="`0 0 ${OUT.W} ${OUT.H}`" role="img" :aria-label="t('tools.bjt-lab.labels.chartOut')">
              <line v-for="(tick, i) in outPlot.yTicks" :key="`oy${i}`" :x1="OUT.left" :y1="tick.y" :x2="OUT.W - OUT.right" :y2="tick.y" class="bj-grid" />
              <line v-for="(tick, i) in outPlot.xTicks" :key="`ox${i}`" :x1="tick.x" :y1="OUT.top" :x2="tick.x" :y2="OUT.H - OUT.bottom" class="bj-grid" />
              <line id="bj-dc-line" :x1="outPlot.dcLine.x1" :y1="outPlot.dcLine.y1" :x2="outPlot.dcLine.x2" :y2="outPlot.dcLine.y2" class="bj-line bj-line--dc" />
              <line v-if="outPlot.acLine" id="bj-ac-line" :x1="outPlot.acLine.x1" :y1="outPlot.acLine.y1" :x2="outPlot.acLine.x2" :y2="outPlot.acLine.y2" class="bj-line bj-line--ac" />
              <circle id="bj-q-dot" :cx="outPlot.q.x" :cy="outPlot.q.y" r="5.5" class="bj-dot" :class="{ 'bj-dot--sat': view.result.region === 'saturated' }" />
              <text v-for="(tick, i) in outPlot.yTicks" :key="`oyl${i}`" :x="OUT.left - 8" :y="tick.y + 4" class="bj-tick" text-anchor="end">{{ fmt(tick.v, 2) }}</text>
              <text v-for="(tick, i) in outPlot.xTicks" :key="`oxl${i}`" :x="tick.x" :y="OUT.H - 20" class="bj-tick" text-anchor="middle">{{ fmt(tick.v, 2) }}</text>
              <text :x="OUT.left + outPlot.plotW / 2" :y="OUT.H - 5" class="bj-ax" text-anchor="middle">{{ t("tools.bjt-lab.labels.axisVce") }}</text>
              <text :x="14" :y="OUT.top + outPlot.plotH / 2" class="bj-ax" text-anchor="middle" :transform="`rotate(-90 14 ${OUT.top + outPlot.plotH / 2})`">{{ t("tools.bjt-lab.labels.axisIc") }}</text>
            </svg>
            <p class="hy-note">{{ t("tools.bjt-lab.notes.out") }}</p>

            <div class="bj-chart-head">
              <span class="bj-sub">{{ t("tools.bjt-lab.labels.chartBeta") }}</span>
              <span class="bj-legend">
                <span><i class="bj-swatch bj-swatch--beta" />{{ t("tools.bjt-lab.labels.betaCurve") }}</span>
                <span><i class="bj-dot-legend" />{{ t("tools.bjt-lab.labels.qPoint") }}</span>
              </span>
            </div>
            <svg id="bj-svg-beta" class="bj-svg" :viewBox="`0 0 ${BETA.W} ${BETA.H}`" role="img" :aria-label="t('tools.bjt-lab.labels.chartBeta')">
              <line v-for="(tick, i) in betaPlot.yTicks" :key="`by${i}`" :x1="BETA.left" :y1="tick.y" :x2="BETA.W - BETA.right" :y2="tick.y" class="bj-grid" />
              <line v-for="(tick, i) in betaPlot.xTicks" :key="`bx${i}`" :x1="tick.x" :y1="BETA.top" :x2="tick.x" :y2="BETA.H - BETA.bottom" class="bj-grid" />
              <path id="bj-beta-curve" :d="betaPlot.path" class="bj-curve" fill="none" />
              <circle id="bj-beta-dot" :cx="betaPlot.cur.x" :cy="betaPlot.cur.y" r="5" class="bj-dot" />
              <text v-for="(tick, i) in betaPlot.yTicks" :key="`byl${i}`" :x="BETA.left - 8" :y="tick.y + 4" class="bj-tick" text-anchor="end">{{ fmt(tick.v, 2) }}</text>
              <text v-for="(tick, i) in betaPlot.xTicks" :key="`bxl${i}`" :x="tick.x" :y="BETA.H - 20" class="bj-tick" text-anchor="middle">{{ fmt(tick.v, 0) }}</text>
              <text :x="BETA.left + betaPlot.plotW / 2" :y="BETA.H - 5" class="bj-ax" text-anchor="middle">{{ t("tools.bjt-lab.labels.axisBeta") }}</text>
              <text :x="14" :y="BETA.top + betaPlot.plotH / 2" class="bj-ax" text-anchor="middle" :transform="`rotate(-90 14 ${BETA.top + betaPlot.plotH / 2})`">{{ t("tools.bjt-lab.labels.axisIc") }}</text>
            </svg>
            <p class="hy-note">{{ t("tools.bjt-lab.notes.beta") }}</p>
          </div>

          <div class="bj-side">
            <p class="bj-status" :class="`bj-status--${regionKey}`">
              <span id="bj-region">{{ t(`tools.bjt-lab.regions.${regionKey}`) }}</span>
            </p>
            <p v-if="view.result.region === 'saturated'" id="bj-sat-note" class="hy-note bj-warn">{{ t("tools.bjt-lab.notes.saturated") }}</p>
            <p v-else-if="!view.result.input.bypassed" id="bj-degen-note" class="hy-note bj-warn">{{ t("tools.bjt-lab.notes.degen") }}</p>
            <h3 class="bj-sub">{{ t("tools.bjt-lab.labels.qGroup") }}</h3>
            <dl class="hy-kv bj-kv">
              <dt>{{ t("tools.bjt-lab.labels.vb") }}</dt>
              <dd><span id="bj-vb" class="hy-code">{{ fmt(view.result.baseVoltageV, 3) }} V</span></dd>
              <dt>{{ t("tools.bjt-lab.labels.ib") }}</dt>
              <dd><span id="bj-ib" class="hy-code">{{ fmt(view.result.baseCurrentUa, 2) }} µA</span></dd>
              <dt>{{ t("tools.bjt-lab.labels.ic") }}</dt>
              <dd><span id="bj-ic" class="hy-code">{{ fmt(view.result.collectorCurrentMa, 3) }} mA</span></dd>
              <dt>{{ t("tools.bjt-lab.labels.ie") }}</dt>
              <dd><span id="bj-ie" class="hy-code">{{ fmt(view.result.emitterCurrentMa, 3) }} mA</span></dd>
              <dt>{{ t("tools.bjt-lab.labels.ve") }}</dt>
              <dd><span id="bj-ve" class="hy-code">{{ fmt(view.result.emitterVoltageV, 3) }} V</span></dd>
              <dt>{{ t("tools.bjt-lab.labels.vc") }}</dt>
              <dd><span id="bj-vc" class="hy-code">{{ fmt(view.result.collectorVoltageV, 3) }} V</span></dd>
              <dt>{{ t("tools.bjt-lab.labels.vce") }}</dt>
              <dd><span id="bj-vce" class="hy-code">{{ fmt(view.result.vceV, 3) }} V</span></dd>
            </dl>
            <h3 class="bj-sub">{{ t("tools.bjt-lab.labels.smallGroup") }}</h3>
            <dl class="hy-kv bj-kv">
              <dt>{{ t("tools.bjt-lab.labels.gm") }}</dt>
              <dd><span id="bj-gm" class="hy-code">{{ fmtOpt(view.result.gmS, 5) }} {{ view.result.gmS === null ? "" : "S" }}</span></dd>
              <dt>{{ t("tools.bjt-lab.labels.rpi") }}</dt>
              <dd><span id="bj-rpi" class="hy-code">{{ fmtOpt(view.result.rpiOhm, 1) }}{{ view.result.rpiOhm === null ? "" : " Ω" }}</span></dd>
              <dt>{{ t("tools.bjt-lab.labels.reDynamic") }}</dt>
              <dd><span id="bj-re-dyn" class="hy-code">{{ fmtOpt(view.result.reDynamicOhm, 2) }}{{ view.result.reDynamicOhm === null ? "" : " Ω" }}</span></dd>
              <dt>{{ t("tools.bjt-lab.labels.av") }}</dt>
              <dd><span id="bj-av" class="hy-code">{{ fmtOpt(view.result.voltageGain, 2) }}</span></dd>
              <dt>{{ t("tools.bjt-lab.labels.rin") }}</dt>
              <dd><span id="bj-rin" class="hy-code">{{ fmtOpt(view.result.inputOhm, 1) }}{{ view.result.inputOhm === null ? "" : " Ω" }}</span></dd>
              <dt>{{ t("tools.bjt-lab.labels.rout") }}</dt>
              <dd><span id="bj-rout" class="hy-code">{{ fmtOpt(view.result.outputOhm, 0) }}{{ view.result.outputOhm === null ? "" : " Ω" }}</span></dd>
              <dt>{{ t("tools.bjt-lab.labels.avs") }}</dt>
              <dd><span id="bj-avs" class="hy-code">{{ fmtOpt(view.result.sourceGain, 2) }}</span></dd>
              <dt>{{ t("tools.bjt-lab.labels.ai") }}</dt>
              <dd><span id="bj-ai" class="hy-code">{{ fmtOpt(view.result.currentGain, 2) }}</span></dd>
              <dt>{{ t("tools.bjt-lab.labels.swing") }}</dt>
              <dd><span id="bj-swing" class="hy-code">{{ fmtOpt(view.result.peakSwingV, 3) }}{{ view.result.peakSwingV === null ? "" : " V" }}</span></dd>
              <dt>{{ t("tools.bjt-lab.labels.acLoad") }}</dt>
              <dd><span id="bj-acload" class="hy-code">{{ fmt(view.result.acLoadOhm, 1) }} Ω</span></dd>
              <dt>{{ t("tools.bjt-lab.labels.loadLines") }}</dt>
              <dd class="bj-wrap">
                <span id="bj-dc-short" class="hy-code">{{ fmt(view.result.dcShortCurrentMa, 3) }} mA</span> /
                <span id="bj-ac-text" class="hy-code">{{ view.result.acShortCurrentMa === null ? "—" : `${fmt(view.result.acCutoffV ?? 0, 2)} V · ${fmt(view.result.acShortCurrentMa, 3)} mA` }}</span>
              </dd>
            </dl>
            <p class="hy-note">{{ t("tools.bjt-lab.notes.readout") }}</p>
          </div>
        </div>
      </template>
    </section>
  </div>
</template>

<style scoped>
.bj-mono {
  font-family: var(--hy-mono);
}
.bj-layout {
  display: flex;
  flex-wrap: wrap;
  gap: 18px;
  align-items: flex-start;
}
.bj-main {
  flex: 1 1 460px;
  min-width: 280px;
}
.bj-side {
  flex: 0 0 292px;
  min-width: 248px;
}
.bj-chart-head {
  display: flex;
  flex-wrap: wrap;
  align-items: baseline;
  justify-content: space-between;
  gap: 8px;
  margin: 8px 0 5px;
}
.bj-sub {
  font-size: 14px;
  font-weight: 600;
  margin: 0 0 4px;
}
.bj-svg {
  width: 100%;
  height: auto;
  border: 1px solid var(--hy-border);
  border-radius: 10px;
  background: var(--hy-surface-2);
  display: block;
}
.bj-grid {
  stroke: var(--hy-border);
  stroke-width: 0.7;
}
.bj-line {
  stroke-width: 2;
}
.bj-line--dc {
  stroke: #2563eb;
}
.bj-line--ac {
  stroke: #d97706;
  stroke-dasharray: 7 4;
}
.bj-curve {
  stroke: #7c3aed;
  stroke-width: 2.3;
  stroke-linejoin: round;
  stroke-linecap: round;
}
.bj-dot {
  fill: #dc2626;
  stroke: var(--hy-surface);
  stroke-width: 1.5;
}
.bj-dot--sat {
  fill: #7c3aed;
}
.bj-tick {
  font-size: 10px;
  fill: var(--hy-muted);
  font-family: var(--hy-mono);
}
.bj-ax {
  font-size: 10.5px;
  fill: var(--hy-muted);
}
.bj-legend {
  display: inline-flex;
  flex-wrap: wrap;
  gap: 10px;
  font-size: 12px;
  color: var(--hy-muted);
  align-items: center;
}
.bj-swatch {
  display: inline-block;
  width: 12px;
  height: 3px;
  margin-right: 4px;
  vertical-align: middle;
  border-radius: 2px;
}
.bj-swatch--dc {
  background: #2563eb;
}
.bj-swatch--ac {
  background: #d97706;
}
.bj-swatch--beta {
  background: #7c3aed;
}
.bj-dot-legend {
  display: inline-block;
  width: 8px;
  height: 8px;
  margin-right: 4px;
  border-radius: 50%;
  background: #dc2626;
  vertical-align: middle;
}
.bj-status {
  display: inline-block;
  margin: 4px 0 8px;
  padding: 6px 12px;
  border-radius: 999px;
  font-size: 13px;
  font-weight: 600;
}
.bj-status--active {
  background: rgba(22, 163, 74, 0.14);
  color: #15803d;
}
.bj-status--saturated {
  background: rgba(124, 58, 237, 0.14);
  color: #6d28d9;
}
.bj-status--cutoff {
  background: rgba(107, 114, 128, 0.16);
  color: #4b5563;
}
.bj-warn {
  color: #b45309;
}
.bj-kv {
  min-width: 0;
  margin: 0 0 8px;
}
.bj-kv dt,
.bj-kv dd {
  white-space: nowrap;
}
.bj-kv dd.bj-wrap {
  white-space: normal;
}
</style>
