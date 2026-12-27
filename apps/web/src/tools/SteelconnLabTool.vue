<script setup lang="ts">
import { computed, reactive } from "vue";
import { useI18n } from "vue-i18n";
import {
  solveSteelConn,
  type SteelConnInput,
  type SteelConnResult,
} from "@haoyang/science-tools";

const { t } = useI18n();

interface ScForm {
  mode: "bolt" | "weld";
  boltType: "friction" | "bearing";
  rows: string;
  cols: string;
  sx: string;
  sy: string;
  d: string;
  d0: string;
  bw: string;
  t: string;
  pre: string;
  mu: string;
  fv: string;
  fc: string;
  f: string;
  v: string;
  e: string;
  wtype: "side" | "front";
  hf: string;
  l: string;
  nw: string;
  ffw: string;
  fw: string;
}

const PRESETS: { key: string; form: ScForm }[] = [
  {
    key: "friction",
    form: {
      mode: "bolt", boltType: "friction", rows: "2", cols: "2", sx: "80", sy: "80", d: "20", d0: "22",
      bw: "240", t: "12", pre: "125", mu: "0.4", fv: "250", fc: "470", f: "215", v: "170", e: "100",
      wtype: "side", hf: "8", l: "300", nw: "2", ffw: "160", fw: "320",
    },
  },
  {
    key: "bearing",
    form: {
      mode: "bolt", boltType: "bearing", rows: "3", cols: "2", sx: "80", sy: "80", d: "20", d0: "22",
      bw: "260", t: "16", pre: "125", mu: "0.4", fv: "250", fc: "470", f: "215", v: "320", e: "120",
      wtype: "side", hf: "8", l: "300", nw: "2", ffw: "160", fw: "320",
    },
  },
  {
    key: "side",
    form: {
      mode: "weld", boltType: "friction", rows: "2", cols: "2", sx: "80", sy: "80", d: "20", d0: "22",
      bw: "240", t: "12", pre: "125", mu: "0.4", fv: "250", fc: "470", f: "215", v: "170", e: "100",
      wtype: "side", hf: "8", l: "300", nw: "2", ffw: "160", fw: "320",
    },
  },
  {
    key: "front",
    form: {
      mode: "weld", boltType: "friction", rows: "2", cols: "2", sx: "80", sy: "80", d: "20", d0: "22",
      bw: "240", t: "12", pre: "125", mu: "0.4", fv: "250", fc: "470", f: "215", v: "170", e: "100",
      wtype: "front", hf: "8", l: "160", nw: "2", ffw: "160", fw: "250",
    },
  },
];

const form = reactive<ScForm>({ ...PRESETS[0]!.form });

const FORM_KEYS = Object.keys(PRESETS[0]!.form) as (keyof ScForm)[];

function applyPreset(p: { form: ScForm }): void {
  Object.assign(form, p.form);
}

const activePreset = computed(() => {
  const match = PRESETS.find((p) => FORM_KEYS.every((k) => p.form[k] === form[k]));
  return match?.key ?? "";
});

function readNumber(text: string): number | null {
  const v = text.trim();
  if (!v) return null;
  const n = Number(v);
  return Number.isFinite(n) ? n : null;
}

function fmt(value: number | null | undefined, digits = 2): string {
  if (value === null || value === undefined || !Number.isFinite(value)) return "—";
  const fixed = value.toFixed(digits);
  return fixed.startsWith("-0.") && Number(fixed) === 0 ? (0).toFixed(digits) : fixed;
}

const NUM_FIELDS: (keyof ScForm)[] = [
  "rows", "cols", "sx", "sy", "d", "d0", "bw", "t", "pre", "mu", "fv", "fc", "f", "v", "e",
  "hf", "l", "nw", "ffw", "fw",
];

const view = computed<{ result: SteelConnResult | null; error: string }>(() => {
  const nums: Record<string, number> = {};
  for (const key of NUM_FIELDS) {
    const raw = String(form[key]).trim();
    if (form.mode === "bolt" && ["hf", "l", "nw", "ffw", "fw"].includes(key)) continue;
    if (form.mode === "weld" && key !== "hf" && key !== "l" && key !== "nw" && key !== "ffw" && key !== "fw") continue;
    const n = readNumber(raw);
    if (n === null) return { result: null, error: t("tools.steelconn-lab.invalid") };
    nums[key] = n;
  }
  try {
    const base: SteelConnInput = {
      mode: form.mode,
      boltType: form.boltType,
      rows: nums.rows ?? 0,
      cols: nums.cols ?? 0,
      spacingXmm: nums.sx ?? 0,
      spacingYmm: nums.sy ?? 0,
      boltDiameterMm: nums.d ?? 0,
      holeDiameterMm: nums.d0 ?? 0,
      plateWidthMm: nums.bw ?? 0,
      plateThicknessMm: nums.t ?? 0,
      pretensionKn: nums.pre ?? 0,
      slipCoeff: nums.mu ?? 0.4,
      steelFvMpa: nums.fv ?? 250,
      steelFcMpa: nums.fc ?? 470,
      steelFMpa: nums.f ?? 215,
      shearKn: nums.v ?? 0,
      eccentricityMm: nums.e ?? 0,
      weldType: form.wtype,
      weldHfMm: nums.hf ?? 8,
      weldLengthMm: nums.l ?? 0,
      weldCount: nums.nw ?? 1,
      weldStrengthMpa: nums.ffw ?? 160,
      weldForceKn: nums.fw ?? 0,
    };
    return { result: solveSteelConn(base), error: "" };
  } catch {
    return { result: null, error: t("tools.steelconn-lab.invalid") };
  }
});

const BOLT = { W: 400, H: 250 };

const boltPlot = computed(() => {
  const r = view.value.result;
  if (!r || r.mode !== "bolt" || !r.boltLayout.length) return null;
  const bw = r.input.plateWidthMm;
  const rows = r.input.rows;
  const sy = r.input.spacingYmm;
  const plateH = (rows - 1) * sy + 70;
  const scale = Math.min((BOLT.W - 90) / bw, (BOLT.H - 40) / plateH);
  const cx = BOLT.W / 2;
  const cy = BOLT.H / 2;
  const maxF = r.maxBoltForceKn ?? 1;
  const bolts = r.boltLayout.map((b) => ({
    x: cx + b.xMm * scale,
    y: cy + b.yMm * scale,
    r: 5 + 9 * (b.forceKn / maxF),
    forceKn: b.forceKn,
    critical: b.isCritical,
  }));
  return {
    plate: { x: cx - (bw * scale) / 2, y: cy - (plateH * scale) / 2, w: bw * scale, h: plateH * scale },
    bolts,
    cx,
    cy,
  };
});

const weldPlot = computed(() => {
  const r = view.value.result;
  if (!r || r.mode !== "weld" || !r.effectiveThicknessMm || !r.effectiveLengthMm) return null;
  const lw = r.effectiveLengthMm;
  const he = r.effectiveThicknessMm;
  const scale = Math.min((BOLT.W - 80) / Math.max(lw, 50), 2.2);
  const len = lw * scale;
  const th = Math.max(8, he * scale * 4);
  return {
    bar: { x: (BOLT.W - len) / 2, y: BOLT.H / 2 - 24, w: len, h: 48 },
    weld: { x: (BOLT.W - len) / 2, y: BOLT.H / 2 - 24 - th, w: len, h: th },
    th,
  };
});
</script>

<template>
  <div class="tool-stack">
    <section class="hy-panel">
      <div class="hy-panel__head">
        <h2>{{ t("tools.steelconn-lab.name") }}</h2>
        <div class="hy-chips">
          <button
            v-for="preset in PRESETS"
            :id="`sc-preset-${preset.key}`"
            :key="preset.key"
            type="button"
            class="hy-chip hy-chip--btn"
            :class="{ 'hy-chip--active': activePreset === preset.key }"
            @click="applyPreset(preset)"
          >
            {{ t(`tools.steelconn-lab.presets.${preset.key}`) }}
          </button>
        </div>
      </div>
      <p class="hy-note">{{ t("tools.steelconn-lab.hint") }}</p>

      <div class="hy-form-row">
        <div class="hy-field hy-field--plain">
          <label for="sc-mode">{{ t("tools.steelconn-lab.fields.mode") }}</label>
          <select id="sc-mode" v-model="form.mode" class="hy-input sc-mono">
            <option value="bolt">{{ t("tools.steelconn-lab.labels.boltMode") }}</option>
            <option value="weld">{{ t("tools.steelconn-lab.labels.weldMode") }}</option>
          </select>
        </div>
        <div v-if="form.mode === 'bolt'" class="hy-field hy-field--plain">
          <label for="sc-type">{{ t("tools.steelconn-lab.fields.boltType") }}</label>
          <select id="sc-type" v-model="form.boltType" class="hy-input sc-mono">
            <option value="friction">{{ t("tools.steelconn-lab.labels.friction") }}</option>
            <option value="bearing">{{ t("tools.steelconn-lab.labels.bearing") }}</option>
          </select>
        </div>
        <div v-if="form.mode === 'weld'" class="hy-field hy-field--plain">
          <label for="sc-wtype">{{ t("tools.steelconn-lab.fields.weldType") }}</label>
          <select id="sc-wtype" v-model="form.wtype" class="hy-input sc-mono">
            <option value="side">{{ t("tools.steelconn-lab.labels.side") }}</option>
            <option value="front">{{ t("tools.steelconn-lab.labels.front") }}</option>
          </select>
        </div>
      </div>

      <template v-if="form.mode === 'bolt'">
        <div class="hy-form-row">
          <div class="hy-field hy-field--plain">
            <label for="sc-rows">{{ t("tools.steelconn-lab.fields.rows") }}</label>
            <input id="sc-rows" v-model="form.rows" class="hy-input sc-mono" type="text" inputmode="numeric" autocomplete="off" />
          </div>
          <div class="hy-field hy-field--plain">
            <label for="sc-cols">{{ t("tools.steelconn-lab.fields.cols") }}</label>
            <input id="sc-cols" v-model="form.cols" class="hy-input sc-mono" type="text" inputmode="numeric" autocomplete="off" />
          </div>
          <div class="hy-field hy-field--plain">
            <label for="sc-sx">{{ t("tools.steelconn-lab.fields.spacingX") }}</label>
            <input id="sc-sx" v-model="form.sx" class="hy-input sc-mono" type="text" inputmode="decimal" autocomplete="off" spellcheck="false" />
          </div>
          <div class="hy-field hy-field--plain">
            <label for="sc-sy">{{ t("tools.steelconn-lab.fields.spacingY") }}</label>
            <input id="sc-sy" v-model="form.sy" class="hy-input sc-mono" type="text" inputmode="decimal" autocomplete="off" spellcheck="false" />
          </div>
          <div class="hy-field hy-field--plain">
            <label for="sc-d">{{ t("tools.steelconn-lab.fields.boltDiameter") }}</label>
            <input id="sc-d" v-model="form.d" class="hy-input sc-mono" type="text" inputmode="decimal" autocomplete="off" spellcheck="false" />
          </div>
          <div class="hy-field hy-field--plain">
            <label for="sc-d0">{{ t("tools.steelconn-lab.fields.holeDiameter") }}</label>
            <input id="sc-d0" v-model="form.d0" class="hy-input sc-mono" type="text" inputmode="decimal" autocomplete="off" spellcheck="false" />
          </div>
          <div class="hy-field hy-field--plain">
            <label for="sc-bw">{{ t("tools.steelconn-lab.fields.plateWidth") }}</label>
            <input id="sc-bw" v-model="form.bw" class="hy-input sc-mono" type="text" inputmode="decimal" autocomplete="off" spellcheck="false" />
          </div>
          <div class="hy-field hy-field--plain">
            <label for="sc-t">{{ t("tools.steelconn-lab.fields.plateThickness") }}</label>
            <input id="sc-t" v-model="form.t" class="hy-input sc-mono" type="text" inputmode="decimal" autocomplete="off" spellcheck="false" />
          </div>
          <div class="hy-field hy-field--plain">
            <label for="sc-v">{{ t("tools.steelconn-lab.fields.shear") }}</label>
            <input id="sc-v" v-model="form.v" class="hy-input sc-mono" type="text" inputmode="decimal" autocomplete="off" spellcheck="false" />
          </div>
          <div class="hy-field hy-field--plain">
            <label for="sc-e">{{ t("tools.steelconn-lab.fields.eccentricity") }}</label>
            <input id="sc-e" v-model="form.e" class="hy-input sc-mono" type="text" inputmode="decimal" autocomplete="off" spellcheck="false" />
          </div>
        </div>
        <div class="hy-form-row">
          <div v-if="form.boltType === 'friction'" class="hy-field hy-field--plain">
            <label for="sc-pre">{{ t("tools.steelconn-lab.fields.pretension") }}</label>
            <input id="sc-pre" v-model="form.pre" class="hy-input sc-mono" type="text" inputmode="decimal" autocomplete="off" spellcheck="false" />
          </div>
          <div v-if="form.boltType === 'friction'" class="hy-field hy-field--plain">
            <label for="sc-mu">{{ t("tools.steelconn-lab.fields.slipCoeff") }}</label>
            <input id="sc-mu" v-model="form.mu" class="hy-input sc-mono" type="text" inputmode="decimal" autocomplete="off" spellcheck="false" />
          </div>
          <div v-if="form.boltType === 'bearing'" class="hy-field hy-field--plain">
            <label for="sc-fv">{{ t("tools.steelconn-lab.fields.steelFv") }}</label>
            <input id="sc-fv" v-model="form.fv" class="hy-input sc-mono" type="text" inputmode="decimal" autocomplete="off" spellcheck="false" />
          </div>
          <div v-if="form.boltType === 'bearing'" class="hy-field hy-field--plain">
            <label for="sc-fc">{{ t("tools.steelconn-lab.fields.steelFc") }}</label>
            <input id="sc-fc" v-model="form.fc" class="hy-input sc-mono" type="text" inputmode="decimal" autocomplete="off" spellcheck="false" />
          </div>
          <div class="hy-field hy-field--plain">
            <label for="sc-f">{{ t("tools.steelconn-lab.fields.steelF") }}</label>
            <input id="sc-f" v-model="form.f" class="hy-input sc-mono" type="text" inputmode="decimal" autocomplete="off" spellcheck="false" />
          </div>
        </div>
      </template>

      <template v-else>
        <div class="hy-form-row">
          <div class="hy-field hy-field--plain">
            <label for="sc-hf">{{ t("tools.steelconn-lab.fields.weldHf") }}</label>
            <input id="sc-hf" v-model="form.hf" class="hy-input sc-mono" type="text" inputmode="decimal" autocomplete="off" spellcheck="false" />
          </div>
          <div class="hy-field hy-field--plain">
            <label for="sc-l">{{ t("tools.steelconn-lab.fields.weldLength") }}</label>
            <input id="sc-l" v-model="form.l" class="hy-input sc-mono" type="text" inputmode="decimal" autocomplete="off" spellcheck="false" />
          </div>
          <div class="hy-field hy-field--plain">
            <label for="sc-nw">{{ t("tools.steelconn-lab.fields.weldCount") }}</label>
            <input id="sc-nw" v-model="form.nw" class="hy-input sc-mono" type="text" inputmode="numeric" autocomplete="off" />
          </div>
          <div class="hy-field hy-field--plain">
            <label for="sc-ffw">{{ t("tools.steelconn-lab.fields.weldStrength") }}</label>
            <input id="sc-ffw" v-model="form.ffw" class="hy-input sc-mono" type="text" inputmode="decimal" autocomplete="off" spellcheck="false" />
          </div>
          <div class="hy-field hy-field--plain">
            <label for="sc-fw">{{ t("tools.steelconn-lab.fields.weldForce") }}</label>
            <input id="sc-fw" v-model="form.fw" class="hy-input sc-mono" type="text" inputmode="decimal" autocomplete="off" spellcheck="false" />
          </div>
        </div>
      </template>

      <p v-if="view.error" id="sc-error" class="hy-error" role="alert">{{ view.error }}</p>

      <template v-else-if="view.result">
        <div class="sc-layout">
          <div class="sc-main">
            <div class="sc-chart-head">
              <span class="sc-sub">{{ t(view.result.mode === "bolt" ? "tools.steelconn-lab.labels.chartLayout" : "tools.steelconn-lab.labels.chartWeld") }}</span>
              <span v-if="view.result.mode === 'bolt'" class="sc-legend">
                <span><i class="sc-dot sc-dot--crit" />{{ t("tools.steelconn-lab.labels.governingBolt") }}</span>
                <span><i class="sc-dot" />{{ t("tools.steelconn-lab.labels.otherBolt") }}</span>
              </span>
            </div>
            <svg v-if="view.result.mode === 'bolt' && boltPlot" id="sc-svg-layout" class="sc-svg" :viewBox="`0 0 ${BOLT.W} ${BOLT.H}`" role="img" :aria-label="t('tools.steelconn-lab.labels.chartLayout')">
              <rect :x="boltPlot.plate.x" :y="boltPlot.plate.y" :width="boltPlot.plate.w" :height="boltPlot.plate.h" class="sc-plate" />
              <line :x1="boltPlot.cx - 12" :y1="boltPlot.cy" :x2="boltPlot.cx + 12" :y2="boltPlot.cy" class="sc-center" />
              <line :x1="boltPlot.cx" :y1="boltPlot.cy - 12" :x2="boltPlot.cx" :y2="boltPlot.cy + 12" class="sc-center" />
              <g v-for="(b, i) in boltPlot.bolts" :key="`bt${i}`">
                <circle :cx="b.x" :cy="b.y" :r="b.r" :class="b.critical ? 'sc-bolt-crit' : 'sc-bolt'" />
              </g>
              <text :x="BOLT.W / 2" :y="BOLT.H - 12" class="sc-ax" text-anchor="middle">{{ fmt(view.result.input.plateWidthMm, 0) }} mm</text>
            </svg>
            <svg v-else-if="weldPlot" id="sc-svg-weld" class="sc-svg" :viewBox="`0 0 ${BOLT.W} ${BOLT.H}`" role="img" :aria-label="t('tools.steelconn-lab.labels.chartWeld')">
              <rect :x="weldPlot.bar.x" :y="weldPlot.bar.y" :width="weldPlot.bar.w" :height="weldPlot.bar.h" class="sc-plate" />
              <rect :x="weldPlot.weld.x" :y="weldPlot.weld.y" :width="weldPlot.weld.w" :height="weldPlot.weld.h" class="sc-weld" />
              <text :x="BOLT.W / 2" :y="weldPlot.weld.y - 12" class="sc-ax" text-anchor="middle">
                {{ t(`tools.steelconn-lab.labels.${view.result.input.weldType}`) }}
              </text>
              <text :x="BOLT.W / 2" :y="BOLT.H - 16" class="sc-ax" text-anchor="middle">{{ fmt(view.result.effectiveLengthMm, 0) }} mm</text>
            </svg>
            <p class="hy-note">{{ t(view.result.mode === "bolt" ? "tools.steelconn-lab.notes.bolt" : "tools.steelconn-lab.notes.weld") }}</p>
            <p class="hy-note">{{ t("tools.steelconn-lab.notes.readout") }}</p>
          </div>

          <div class="sc-side">
            <h3 class="sc-sub">{{ t("tools.steelconn-lab.labels.groupSummary") }}</h3>
            <dl class="hy-kv sc-kv">
              <dt>{{ t("tools.steelconn-lab.labels.governing") }}</dt>
              <dd>
                <span id="sc-gov" class="hy-code">{{ t(`tools.steelconn-lab.labels.gov${view.result.governing === "bolt" ? "Bolt" : view.result.governing === "net" ? "Net" : "Weld"}`) }}</span>
              </dd>
              <dt>{{ t("tools.steelconn-lab.labels.status") }}</dt>
              <dd>
                <span id="sc-pass" class="hy-code" :class="view.result.passes ? 'sc-ok' : 'sc-bad'">
                  {{ t(view.result.passes ? "tools.steelconn-lab.labels.passes" : "tools.steelconn-lab.labels.fails") }}
                </span>
              </dd>
            </dl>

            <template v-if="view.result.mode === 'bolt'">
              <h3 class="sc-sub">{{ t("tools.steelconn-lab.labels.groupBolt") }}</h3>
              <dl class="hy-kv sc-kv">
                <dt>{{ t("tools.steelconn-lab.labels.boltCount") }}</dt>
                <dd><span id="sc-n" class="hy-code">{{ fmt(view.result.boltCount, 0) }}</span></dd>
                <dt>{{ t("tools.steelconn-lab.labels.maxBoltForce") }}</dt>
                <dd><span id="sc-maxf" class="hy-code">{{ fmt(view.result.maxBoltForceKn, 2) }} kN</span></dd>
                <dt>{{ t("tools.steelconn-lab.labels.shearCap") }}</dt>
                <dd><span id="sc-shear" class="hy-code">{{ fmt(view.result.shearCapKn, 2) }} kN</span></dd>
                <dt>{{ t("tools.steelconn-lab.labels.bearingCap") }}</dt>
                <dd><span id="sc-bear" class="hy-code">{{ fmt(view.result.bearingCapKn, 2) }} kN</span></dd>
                <dt>{{ t("tools.steelconn-lab.labels.boltCap") }}</dt>
                <dd><span id="sc-cap" class="hy-code">{{ fmt(view.result.boltCapacityKn, 2) }} kN</span></dd>
                <dt>{{ t("tools.steelconn-lab.labels.boltUtil") }}</dt>
                <dd>
                  <span id="sc-util" class="hy-code" :class="(view.result.boltUtil ?? 0) <= 1 ? 'sc-ok' : 'sc-bad'">{{ fmt(view.result.boltUtil, 3) }}</span>
                </dd>
                <dt>{{ t("tools.steelconn-lab.labels.rMax") }}</dt>
                <dd><span id="sc-r" class="hy-code">{{ fmt(view.result.rMaxMm, 1) }} mm</span></dd>
              </dl>
              <h3 class="sc-sub">{{ t("tools.steelconn-lab.labels.groupNet") }}</h3>
              <dl class="hy-kv sc-kv">
                <dt>{{ t("tools.steelconn-lab.labels.netArea") }}</dt>
                <dd><span id="sc-neta" class="hy-code">{{ fmt(view.result.netAreaMm2, 0) }} mm²</span></dd>
                <dt>{{ t("tools.steelconn-lab.labels.netStress") }}</dt>
                <dd><span id="sc-nets" class="hy-code">{{ fmt(view.result.netStressMpa, 2) }} MPa</span></dd>
                <dt>{{ t("tools.steelconn-lab.labels.netUtil") }}</dt>
                <dd>
                  <span id="sc-netu" class="hy-code" :class="(view.result.netUtil ?? 0) <= 1 ? 'sc-ok' : 'sc-bad'">{{ fmt(view.result.netUtil, 3) }}</span>
                </dd>
              </dl>
              <p class="hy-note">{{ t("tools.steelconn-lab.notes.net") }}</p>
            </template>

            <template v-else>
              <h3 class="sc-sub">{{ t("tools.steelconn-lab.labels.groupWeld") }}</h3>
              <dl class="hy-kv sc-kv">
                <dt>{{ t("tools.steelconn-lab.labels.effThickness") }}</dt>
                <dd><span id="sc-he" class="hy-code">{{ fmt(view.result.effectiveThicknessMm, 2) }} mm</span></dd>
                <dt>{{ t("tools.steelconn-lab.labels.effLength") }}</dt>
                <dd><span id="sc-lw" class="hy-code">{{ fmt(view.result.effectiveLengthMm, 1) }} mm</span></dd>
                <dt>{{ t("tools.steelconn-lab.labels.weldCap") }}</dt>
                <dd><span id="sc-wcap" class="hy-code">{{ fmt(view.result.weldCapacityKn, 2) }} kN</span></dd>
                <dt>{{ t("tools.steelconn-lab.labels.weldStress") }}</dt>
                <dd><span id="sc-ws" class="hy-code">{{ fmt(view.result.weldStressMpa, 2) }} MPa</span></dd>
                <dt>{{ t("tools.steelconn-lab.labels.weldUtil") }}</dt>
                <dd>
                  <span id="sc-wu" class="hy-code" :class="(view.result.weldUtil ?? 0) <= 1 ? 'sc-ok' : 'sc-bad'">{{ fmt(view.result.weldUtil, 3) }}</span>
                </dd>
                <dt>{{ t("tools.steelconn-lab.labels.construct") }}</dt>
                <dd>
                  <span id="sc-cok" class="hy-code" :class="view.result.constructOk ? 'sc-ok' : 'sc-bad'">
                    {{ t(view.result.constructOk ? "tools.steelconn-lab.labels.constructOk" : "tools.steelconn-lab.labels.constructBad") }}
                  </span>
                </dd>
              </dl>
            </template>
          </div>
        </div>
      </template>
    </section>
  </div>
</template>

<style scoped>
.sc-mono {
  font-family: var(--hy-mono);
}
.sc-layout {
  display: flex;
  flex-wrap: wrap;
  gap: 18px;
  align-items: flex-start;
}
.sc-main {
  flex: 1 1 400px;
  min-width: 260px;
}
.sc-side {
  flex: 0 0 250px;
  min-width: 218px;
}
.sc-chart-head {
  display: flex;
  flex-wrap: wrap;
  align-items: baseline;
  justify-content: space-between;
  gap: 8px;
  margin: 8px 0 5px;
}
.sc-sub {
  font-size: 14px;
  font-weight: 600;
  margin: 10px 0 4px;
}
.sc-svg {
  width: 100%;
  height: auto;
  border: 1px solid var(--hy-border);
  border-radius: 10px;
  background: var(--hy-surface-2);
  display: block;
}
.sc-plate {
  fill: #e7e5e4;
  stroke: #78716c;
  stroke-width: 1.4;
}
.sc-weld {
  fill: #f59e0b;
  stroke: #92400e;
  stroke-width: 1.2;
}
.sc-center {
  stroke: #78716c;
  stroke-width: 1;
}
.sc-bolt {
  fill: #64748b;
  stroke: #1e293b;
  stroke-width: 1;
  opacity: 0.85;
}
.sc-bolt-crit {
  fill: #f97316;
  stroke: #9a3412;
  stroke-width: 1.4;
}
.sc-ax {
  font-size: 11px;
  fill: var(--hy-muted);
  font-family: var(--hy-mono);
}
.sc-legend {
  display: inline-flex;
  flex-wrap: wrap;
  gap: 10px;
  font-size: 12px;
  color: var(--hy-muted);
  align-items: center;
}
.sc-dot {
  display: inline-block;
  width: 9px;
  height: 9px;
  border-radius: 50%;
  background: #64748b;
  margin-right: 4px;
  vertical-align: middle;
}
.sc-dot--crit {
  background: #f97316;
}
.sc-kv {
  min-width: 0;
  margin: 0 0 8px;
}
.sc-kv dt {
  font-size: 12.5px;
}
.sc-kv dd {
  font-size: 13px;
}
.sc-kv dt,
.sc-kv dd {
  white-space: nowrap;
}
.sc-ok {
  color: #047857;
}
.sc-bad {
  color: #b91c1c;
}
</style>
