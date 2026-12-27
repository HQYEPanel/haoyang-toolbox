<script setup lang="ts">
import { computed, ref } from "vue";
import { useI18n } from "vue-i18n";
import {
  OPAMP_TOPOLOGIES,
  solveOpamp,
  type OpampInput,
  type OpampResult,
  type OpampTopology,
} from "@haoyang/science-tools";

const { t } = useI18n();

interface OpPreset {
  key: "inverting" | "noninverting" | "difference" | "instrumentation";
  topology: OpampTopology;
  r1: string;
  r2: string;
  rg: string;
  rf: string;
  aolDb: string;
  gbwMhz: string;
  tolPct: string;
  vsatV: string;
  vinMv: string;
  freqHz: string;
  vcmV: string;
}

const PRESETS: OpPreset[] = [
  { key: "inverting", topology: "inverting", r1: "10000", r2: "100000", rg: "1000", rf: "10000", aolDb: "100", gbwMhz: "1", tolPct: "1", vsatV: "12", vinMv: "50", freqHz: "1000", vcmV: "0" },
  { key: "noninverting", topology: "noninverting", r1: "10000", r2: "100000", rg: "1000", rf: "10000", aolDb: "100", gbwMhz: "1", tolPct: "1", vsatV: "12", vinMv: "30", freqHz: "1000", vcmV: "0" },
  { key: "difference", topology: "difference", r1: "10000", r2: "100000", rg: "1000", rf: "10000", aolDb: "100", gbwMhz: "1", tolPct: "1", vsatV: "12", vinMv: "20", freqHz: "1000", vcmV: "2" },
  { key: "instrumentation", topology: "instrumentation", r1: "10000", r2: "100000", rg: "1000", rf: "10000", aolDb: "100", gbwMhz: "1", tolPct: "1", vsatV: "12", vinMv: "5", freqHz: "1000", vcmV: "1" },
];

const topology = ref<OpampTopology>(PRESETS[0]!.topology);
const r1Input = ref(PRESETS[0]!.r1);
const r2Input = ref(PRESETS[0]!.r2);
const rgInput = ref(PRESETS[0]!.rg);
const rfInput = ref(PRESETS[0]!.rf);
const aolInput = ref(PRESETS[0]!.aolDb);
const gbwInput = ref(PRESETS[0]!.gbwMhz);
const tolInput = ref(PRESETS[0]!.tolPct);
const vsatInput = ref(PRESETS[0]!.vsatV);
const vinInput = ref(PRESETS[0]!.vinMv);
const freqInput = ref(PRESETS[0]!.freqHz);
const vcmInput = ref(PRESETS[0]!.vcmV);

function applyPreset(p: OpPreset): void {
  topology.value = p.topology;
  r1Input.value = p.r1;
  r2Input.value = p.r2;
  rgInput.value = p.rg;
  rfInput.value = p.rf;
  aolInput.value = p.aolDb;
  gbwInput.value = p.gbwMhz;
  tolInput.value = p.tolPct;
  vsatInput.value = p.vsatV;
  vinInput.value = p.vinMv;
  freqInput.value = p.freqHz;
  vcmInput.value = p.vcmV;
}

const activePreset = computed(() => {
  const match = PRESETS.find(
    (p) =>
      p.topology === topology.value &&
      p.r1 === r1Input.value.trim() &&
      p.r2 === r2Input.value.trim() &&
      p.rg === rgInput.value.trim() &&
      p.rf === rfInput.value.trim() &&
      p.aolDb === aolInput.value.trim() &&
      p.gbwMhz === gbwInput.value.trim() &&
      p.tolPct === tolInput.value.trim() &&
      p.vsatV === vsatInput.value.trim() &&
      p.vinMv === vinInput.value.trim() &&
      p.freqHz === freqInput.value.trim() &&
      p.vcmV === vcmInput.value.trim(),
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

function fmtFreq(f: number): string {
  if (f >= 1e9) return `${Number((f / 1e9).toPrecision(3))}G`;
  if (f >= 1e6) return `${Number((f / 1e6).toPrecision(3))}M`;
  if (f >= 1e3) return `${Number((f / 1e3).toPrecision(3))}k`;
  return `${Number(f.toPrecision(3))}`;
}

const view = computed<{ result: OpampResult | null; error: string }>(() => {
  const nums = [
    readNumber(r1Input.value),
    readNumber(r2Input.value),
    readNumber(rgInput.value),
    readNumber(rfInput.value),
    readNumber(aolInput.value),
    readNumber(gbwInput.value),
    readNumber(tolInput.value),
    readNumber(vsatInput.value),
    readNumber(vinInput.value),
    readNumber(freqInput.value),
    readNumber(vcmInput.value),
  ];
  if (nums.some((v) => v === null)) return { result: null, error: t("tools.opamp-lab.invalid") };
  try {
    const [r1, r2, rg, rf, aolDb, gbwMhz, tolPct, vsatV, vinMv, freqHz, vcmV] = nums as number[];
    const input: OpampInput = {
      topology: topology.value,
      r1Ohm: r1!,
      r2Ohm: r2!,
      rgOhm: rg!,
      rfOhm: rf!,
      aolDb: aolDb!,
      gbwHz: gbwMhz! * 1e6,
      tolPct: tolPct!,
      vsatV: vsatV!,
      vinMv: vinMv!,
      freqHz: freqHz!,
      vcmV: vcmV!,
    };
    return { result: solveOpamp(input), error: "" };
  } catch {
    return { result: null, error: t("tools.opamp-lab.invalid") };
  }
});

const BODE = { W: 540, H: 300, left: 54, right: 18, top: 22, bottom: 44 };

const bode = computed(() => {
  const r = view.value.result;
  if (!r) return null;
  const { freqHz, openLoopDb, closedLoopDb } = r.bode;
  const plotW = BODE.W - BODE.left - BODE.right;
  const plotH = BODE.H - BODE.top - BODE.bottom;
  const fMin = freqHz[0]!;
  const fMax = freqHz[freqHz.length - 1]!;
  const l0 = Math.log10(fMin);
  const l1 = Math.log10(fMax);
  let lo = Infinity;
  let hi = -Infinity;
  for (let i = 0; i < freqHz.length; i += 1) {
    lo = Math.min(lo, openLoopDb[i]!, closedLoopDb[i]!);
    hi = Math.max(hi, openLoopDb[i]!, closedLoopDb[i]!);
  }
  lo = Math.floor(lo / 20) * 20;
  hi = Math.ceil(hi / 20) * 20;
  const xOf = (f: number): number => BODE.left + ((Math.log10(f) - l0) / (l1 - l0)) * plotW;
  const yOf = (db: number): number => BODE.top + ((hi - db) / (hi - lo)) * plotH;
  const line = (arr: number[]): string =>
    freqHz
      .map((f, i) => `${i === 0 ? "M" : "L"}${xOf(f).toFixed(2)},${yOf(arr[i]!).toFixed(2)}`)
      .join("");
  const step = hi - lo > 120 ? 40 : 20;
  const yTicks: { v: number; y: number }[] = [];
  for (let v = lo; v <= hi + 1e-9; v += step) yTicks.push({ v, y: yOf(v) });
  const xTicks: { f: number; x: number; label: string }[] = [];
  for (let k = Math.ceil(l0); k <= Math.floor(l1); k += 1) {
    const f = Math.pow(10, k);
    xTicks.push({ f, x: xOf(f), label: fmtFreq(f) });
  }
  const signalDb = 20 * Math.log10(Math.max(r.gainAtFreqMag, 1e-12));
  return {
    openPath: line(openLoopDb),
    closedPath: line(closedLoopDb),
    yTicks,
    xTicks,
    xSig: xOf(r.input.freqHz),
    ySig: yOf(signalDb),
    xFc: xOf(r.closedLoopBwHz),
    plotW,
    plotH,
  };
});

const showCm = computed(
  () => topology.value === "difference" || topology.value === "instrumentation",
);
const clipNote = computed(() => !!view.value.result?.clipped);
</script>

<template>
  <div class="tool-stack">
    <section class="hy-panel">
      <div class="hy-panel__head">
        <h2>{{ t("tools.opamp-lab.name") }}</h2>
        <div class="hy-chips">
          <button
            v-for="preset in PRESETS"
            :id="`op-preset-${preset.key}`"
            :key="preset.key"
            type="button"
            class="hy-chip hy-chip--btn"
            :class="{ 'hy-chip--active': activePreset === preset.key }"
            @click="applyPreset(preset)"
          >
            {{ t(`tools.opamp-lab.presets.${preset.key}`) }}
          </button>
        </div>
      </div>
      <p class="hy-note">{{ t("tools.opamp-lab.hint") }}</p>

      <div class="hy-form-row">
        <div class="hy-field hy-field--plain">
          <label for="op-topology">{{ t("tools.opamp-lab.fields.topology") }}</label>
          <select id="op-topology" v-model="topology" class="hy-input op-mono">
            <option v-for="topo in OPAMP_TOPOLOGIES" :key="topo" :value="topo">
              {{ t(`tools.opamp-lab.topologies.${topo}`) }}
            </option>
          </select>
        </div>
        <div class="hy-field hy-field--plain">
          <label for="op-r1">{{ t("tools.opamp-lab.fields.r1Ohm") }}</label>
          <input id="op-r1" v-model="r1Input" class="hy-input op-mono" type="text" inputmode="decimal" autocomplete="off" spellcheck="false" />
        </div>
        <div class="hy-field hy-field--plain">
          <label for="op-r2">{{ t("tools.opamp-lab.fields.r2Ohm") }}</label>
          <input id="op-r2" v-model="r2Input" class="hy-input op-mono" type="text" inputmode="decimal" autocomplete="off" spellcheck="false" />
        </div>
        <div class="hy-field hy-field--plain">
          <label for="op-rg">{{ t("tools.opamp-lab.fields.rgOhm") }}</label>
          <input id="op-rg" v-model="rgInput" class="hy-input op-mono" type="text" inputmode="decimal" autocomplete="off" spellcheck="false" />
        </div>
        <div class="hy-field hy-field--plain">
          <label for="op-rf">{{ t("tools.opamp-lab.fields.rfOhm") }}</label>
          <input id="op-rf" v-model="rfInput" class="hy-input op-mono" type="text" inputmode="decimal" autocomplete="off" spellcheck="false" />
        </div>
        <div class="hy-field hy-field--plain">
          <label for="op-aol">{{ t("tools.opamp-lab.fields.aolDb") }}</label>
          <input id="op-aol" v-model="aolInput" class="hy-input op-mono" type="text" inputmode="decimal" autocomplete="off" spellcheck="false" />
        </div>
        <div class="hy-field hy-field--plain">
          <label for="op-gbw">{{ t("tools.opamp-lab.fields.gbwMhz") }}</label>
          <input id="op-gbw" v-model="gbwInput" class="hy-input op-mono" type="text" inputmode="decimal" autocomplete="off" spellcheck="false" />
        </div>
        <div class="hy-field hy-field--plain">
          <label for="op-tol">{{ t("tools.opamp-lab.fields.tolPct") }}</label>
          <input id="op-tol" v-model="tolInput" class="hy-input op-mono" type="text" inputmode="decimal" autocomplete="off" spellcheck="false" />
        </div>
        <div class="hy-field hy-field--plain">
          <label for="op-vsat">{{ t("tools.opamp-lab.fields.vsatV") }}</label>
          <input id="op-vsat" v-model="vsatInput" class="hy-input op-mono" type="text" inputmode="decimal" autocomplete="off" spellcheck="false" />
        </div>
        <div class="hy-field hy-field--plain">
          <label for="op-vin">{{ t("tools.opamp-lab.fields.vinMv") }}</label>
          <input id="op-vin" v-model="vinInput" class="hy-input op-mono" type="text" inputmode="decimal" autocomplete="off" spellcheck="false" />
        </div>
        <div class="hy-field hy-field--plain">
          <label for="op-freq">{{ t("tools.opamp-lab.fields.freqHz") }}</label>
          <input id="op-freq" v-model="freqInput" class="hy-input op-mono" type="text" inputmode="decimal" autocomplete="off" spellcheck="false" />
        </div>
        <div class="hy-field hy-field--plain">
          <label for="op-vcm">{{ t("tools.opamp-lab.fields.vcmV") }}</label>
          <input id="op-vcm" v-model="vcmInput" class="hy-input op-mono" type="text" inputmode="decimal" autocomplete="off" spellcheck="false" />
        </div>
      </div>

      <p v-if="view.error" id="op-error" class="hy-error" role="alert">{{ view.error }}</p>

      <template v-else-if="view.result && bode">
        <div class="op-layout">
          <div class="op-main">
            <div class="op-chart-head">
              <span class="op-sub">{{ t("tools.opamp-lab.labels.chartBode") }}</span>
              <span class="op-legend">
                <span><i class="op-swatch op-swatch--open" />{{ t("tools.opamp-lab.labels.legendOpen") }}</span>
                <span><i class="op-swatch op-swatch--closed" />{{ t("tools.opamp-lab.labels.legendClosed") }}</span>
                <span><i class="op-dot" />{{ t("tools.opamp-lab.labels.legendSignal") }}</span>
              </span>
            </div>
            <svg id="op-svg-bode" class="op-svg" :viewBox="`0 0 ${BODE.W} ${BODE.H}`" role="img" :aria-label="t('tools.opamp-lab.labels.chartBode')">
              <line v-for="(tick, i) in bode.yTicks" :key="`y${i}`" :x1="BODE.left" :y1="tick.y" :x2="BODE.W - BODE.right" :y2="tick.y" class="op-grid" />
              <line v-for="(tick, i) in bode.xTicks" :key="`x${i}`" :x1="tick.x" :y1="BODE.top" :x2="tick.x" :y2="BODE.H - BODE.bottom" class="op-grid" />
              <line :x1="bode.xFc" :y1="BODE.top" :x2="bode.xFc" :y2="BODE.H - BODE.bottom" class="op-fc" />
              <text :x="bode.xFc" :y="BODE.top - 7" class="op-tick" text-anchor="middle">{{ t("tools.opamp-lab.labels.markFc") }} {{ fmtFreq(view.result.closedLoopBwHz) }}Hz</text>
              <path id="op-path-open" :d="bode.openPath" class="op-curve op-curve--open" fill="none" />
              <path id="op-path-closed" :d="bode.closedPath" class="op-curve op-curve--closed" fill="none" />
              <line :x1="bode.xSig" :y1="BODE.top" :x2="bode.xSig" :y2="BODE.H - BODE.bottom" class="op-sig" />
              <circle id="op-dot-sig" :cx="bode.xSig" :cy="bode.ySig" r="4" class="op-point" />
              <text v-for="(tick, i) in bode.yTicks" :key="`yl${i}`" :x="BODE.left - 8" :y="tick.y + 4" class="op-tick" text-anchor="end">{{ tick.v }}</text>
              <text v-for="(tick, i) in bode.xTicks" :key="`xl${i}`" :x="tick.x" :y="BODE.H - 22" class="op-tick" text-anchor="middle">{{ tick.label }}</text>
              <text :x="BODE.left + bode.plotW / 2" :y="BODE.H - 5" class="op-ax" text-anchor="middle">{{ t("tools.opamp-lab.labels.axisFreq") }}</text>
              <text :x="14" :y="BODE.top + bode.plotH / 2" class="op-ax" text-anchor="middle" :transform="`rotate(-90 14 ${BODE.top + bode.plotH / 2})`">{{ t("tools.opamp-lab.labels.axisGain") }}</text>
            </svg>
            <p class="hy-note">{{ t("tools.opamp-lab.notes.bode") }}</p>
            <p v-if="showCm" class="hy-note">{{ t("tools.opamp-lab.notes.cmrr") }}</p>
            <p v-if="clipNote" id="op-clip-note" class="hy-note op-warn">{{ t("tools.opamp-lab.notes.clipped") }}</p>
          </div>

          <div class="op-side">
            <h3 class="op-sub">{{ t("tools.opamp-lab.labels.groupGain") }}</h3>
            <dl class="hy-kv op-kv">
              <dt>{{ t("tools.opamp-lab.labels.idealGain") }}</dt>
              <dd><span id="op-ideal" class="hy-code">{{ fmt(view.result.idealGain, 4) }}</span></dd>
              <dt>{{ t("tools.opamp-lab.labels.actualGain") }}</dt>
              <dd><span id="op-actual" class="hy-code">{{ fmt(view.result.actualGain, 4) }}</span></dd>
              <dt>{{ t("tools.opamp-lab.labels.gainError") }}</dt>
              <dd><span id="op-err" class="hy-code">{{ fmt(view.result.gainErrorPct, 4) }}%</span></dd>
              <dt>{{ t("tools.opamp-lab.labels.noiseGain") }}</dt>
              <dd><span id="op-noise" class="hy-code">{{ fmt(view.result.noiseGain, 3) }}</span></dd>
              <dt>{{ t("tools.opamp-lab.labels.tolRange") }}</dt>
              <dd><span id="op-tol-range" class="hy-code">{{ fmt(view.result.tolGainMin, 3) }} ~ {{ fmt(view.result.tolGainMax, 3) }}</span></dd>
            </dl>
            <h3 class="op-sub">{{ t("tools.opamp-lab.labels.groupFreq") }}</h3>
            <dl class="hy-kv op-kv">
              <dt>{{ t("tools.opamp-lab.labels.closedBw") }}</dt>
              <dd><span id="op-fc" class="hy-code">{{ fmt(view.result.closedLoopBwHz, 1) }} Hz</span></dd>
              <dt>{{ t("tools.opamp-lab.labels.pole") }}</dt>
              <dd><span id="op-pole" class="hy-code">{{ fmt(view.result.dominantPoleHz, 2) }} Hz</span></dd>
              <dt>{{ t("tools.opamp-lab.labels.loopGain") }}</dt>
              <dd><span id="op-loop" class="hy-code">{{ fmt(view.result.loopGain, 1) }}</span></dd>
              <dt>{{ t("tools.opamp-lab.labels.gainAtFreq") }}</dt>
              <dd><span id="op-atfreq" class="hy-code">{{ fmt(view.result.gainAtFreqMag, 4) }}（{{ fmt(view.result.gainAtFreqDb, 3) }} dB）</span></dd>
              <dt>{{ t("tools.opamp-lab.labels.attenuation") }}</dt>
              <dd><span id="op-att" class="hy-code">{{ fmt(view.result.attenuationDb, 3) }} dB</span></dd>
              <dt>{{ t("tools.opamp-lab.labels.openLoopAtFreq") }}</dt>
              <dd><span id="op-ol" class="hy-code">{{ fmt(view.result.openLoopDbAtFreq, 2) }} dB</span></dd>
            </dl>
            <h3 class="op-sub">{{ t("tools.opamp-lab.labels.groupOut") }}</h3>
            <dl class="hy-kv op-kv">
              <dt>{{ t("tools.opamp-lab.labels.outputAmp") }}</dt>
              <dd><span id="op-out" class="hy-code">{{ fmt(view.result.outputAmpV, 4) }} V</span></dd>
              <dt>{{ t("tools.opamp-lab.labels.limit") }}</dt>
              <dd><span id="op-limit" class="hy-code">{{ fmt(view.result.outputLimitV, 2) }} V</span></dd>
              <dt>{{ t("tools.opamp-lab.labels.headroom") }}</dt>
              <dd><span id="op-headroom" class="hy-code">{{ fmt(view.result.headroomV, 4) }} V</span></dd>
              <dt>{{ t("tools.opamp-lab.labels.status") }}</dt>
              <dd>
                <span id="op-status" class="hy-code" :class="view.result.clipped ? 'op-status--clip' : 'op-status--ok'">
                  {{ t(view.result.clipped ? "tools.opamp-lab.labels.statusClipped" : "tools.opamp-lab.labels.statusOk") }}
                </span>
              </dd>
            </dl>
            <template v-if="showCm">
              <h3 class="op-sub">{{ t("tools.opamp-lab.labels.groupCm") }}</h3>
              <dl class="hy-kv op-kv">
                <dt>{{ t("tools.opamp-lab.labels.cmrr") }}</dt>
                <dd><span id="op-cmrr" class="hy-code">{{ view.result.cmrrDb !== null ? `${fmt(view.result.cmrrDb, 2)} dB` : "—" }}</span></dd>
                <dt>{{ t("tools.opamp-lab.labels.cmOut") }}</dt>
                <dd><span id="op-cmout" class="hy-code">{{ view.result.cmOutMv !== null ? `${fmt(view.result.cmOutMv, 3)} mV` : "—" }}</span></dd>
              </dl>
            </template>
            <p class="hy-note">{{ t(`tools.opamp-lab.notes.${view.result.input.topology}`) }}</p>
            <p class="hy-note">{{ t("tools.opamp-lab.notes.readout") }}</p>
          </div>
        </div>
      </template>
    </section>
  </div>
</template>

<style scoped>
.op-mono {
  font-family: var(--hy-mono);
}
.op-layout {
  display: flex;
  flex-wrap: wrap;
  gap: 18px;
  align-items: flex-start;
}
.op-main {
  flex: 1 1 460px;
  min-width: 280px;
}
.op-side {
  flex: 0 0 252px;
  min-width: 220px;
}
.op-chart-head {
  display: flex;
  flex-wrap: wrap;
  align-items: baseline;
  justify-content: space-between;
  gap: 8px;
  margin: 8px 0 5px;
}
.op-sub {
  font-size: 14px;
  font-weight: 600;
  margin: 0 0 4px;
}
.op-svg {
  width: 100%;
  height: auto;
  border: 1px solid var(--hy-border);
  border-radius: 10px;
  background: var(--hy-surface-2);
  display: block;
}
.op-grid {
  stroke: var(--hy-border);
  stroke-width: 0.7;
}
.op-curve {
  stroke-width: 2;
  stroke-linejoin: round;
  stroke-linecap: round;
}
.op-curve--open {
  stroke: #7c3aed;
  stroke-dasharray: 5 3;
}
.op-curve--closed {
  stroke: #2563eb;
}
.op-fc {
  stroke: #059669;
  stroke-width: 1.2;
  stroke-dasharray: 3 3;
}
.op-sig {
  stroke: #d97706;
  stroke-width: 1.2;
}
.op-point {
  fill: #d97706;
  stroke: #fff;
  stroke-width: 1.2;
}
.op-tick {
  font-size: 10px;
  fill: var(--hy-muted);
  font-family: var(--hy-mono);
}
.op-ax {
  font-size: 10.5px;
  fill: var(--hy-muted);
}
.op-legend {
  display: inline-flex;
  flex-wrap: wrap;
  gap: 10px;
  font-size: 12px;
  color: var(--hy-muted);
  align-items: center;
}
.op-swatch {
  display: inline-block;
  width: 13px;
  height: 3px;
  margin-right: 4px;
  vertical-align: middle;
  border-radius: 2px;
}
.op-swatch--open {
  background: repeating-linear-gradient(90deg, #7c3aed 0 4px, transparent 4px 7px);
}
.op-swatch--closed {
  background: #2563eb;
}
.op-dot {
  display: inline-block;
  width: 7px;
  height: 7px;
  margin-right: 4px;
  border-radius: 50%;
  background: #d97706;
  vertical-align: middle;
}
.op-kv {
  min-width: 0;
  margin: 0 0 8px;
}
.op-kv dt {
  font-size: 12.5px;
}
.op-kv dd {
  font-size: 13px;
}
.op-kv dt,
.op-kv dd {
  white-space: nowrap;
}
.op-warn {
  color: #b45309;
}
.op-status--ok {
  color: #047857;
}
.op-status--clip {
  color: #b91c1c;
}
</style>
