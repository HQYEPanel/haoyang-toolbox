<script setup lang="ts">
import { computed, ref } from "vue";
import { useI18n } from "vue-i18n";
import { solveJointPanel, type JointPanelInput, type JointPanelResult } from "@haoyang/science-tools";

const { t } = useI18n();

interface JpForm {
  m1: string;
  m2: string;
  db: string;
  dc: string;
  tw: string;
  vc: string;
  fy: string;
  stiffened: boolean;
  ast: string;
}

interface JpPreset {
  key: "unstiffOk" | "unstiffFail" | "stiffOk" | "stiffInsufficient" | "highStrength";
  data: JpForm;
}

const PRESETS: JpPreset[] = [
  { key: "unstiffOk", data: { m1: "300", m2: "200", db: "600", dc: "500", tw: "12", vc: "100", fy: "355", stiffened: false, ast: "0" } },
  { key: "unstiffFail", data: { m1: "600", m2: "400", db: "600", dc: "500", tw: "12", vc: "100", fy: "355", stiffened: false, ast: "0" } },
  { key: "stiffOk", data: { m1: "600", m2: "400", db: "600", dc: "500", tw: "12", vc: "100", fy: "355", stiffened: true, ast: "1200" } },
  { key: "stiffInsufficient", data: { m1: "600", m2: "400", db: "600", dc: "500", tw: "12", vc: "100", fy: "355", stiffened: true, ast: "100" } },
  { key: "highStrength", data: { m1: "600", m2: "400", db: "600", dc: "500", tw: "12", vc: "100", fy: "470", stiffened: true, ast: "400" } },
];

const form = ref<JpForm>({ ...PRESETS[0]!.data });
const numKeys = ["m1", "m2", "db", "dc", "tw", "vc", "fy", "ast"] as const;
type NumKey = (typeof numKeys)[number];

function applyPreset(p: JpPreset): void {
  form.value = { ...p.data };
}

const activePreset = computed(() => {
  const f = form.value;
  return PRESETS.find((p) => {
    if (p.data.stiffened !== f.stiffened) return false;
    for (const k of numKeys) if (p.data[k] !== f[k]) return false;
    return true;
  })?.key ?? "";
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

const view = computed<{ result: JointPanelResult | null; error: string }>(() => {
  const parsed: Partial<Record<NumKey, number>> = {};
  for (const key of numKeys) {
    const n = readNumber(form.value[key]);
    if (n === null) return { result: null, error: t("tools.jointpanel-lab.invalid") };
    parsed[key] = n;
  }
  try {
    const input: JointPanelInput = {
      m1Knm: parsed.m1!, m2Knm: parsed.m2!, beamDepthMm: parsed.db!,
      columnDepthMm: parsed.dc!, webThicknessMm: parsed.tw!, columnShearKn: parsed.vc!,
      fyMpa: parsed.fy!, stiffened: form.value.stiffened, stiffenerAreaMm2: parsed.ast!,
    };
    return { result: solveJointPanel(input), error: "" };
  } catch {
    return { result: null, error: t("tools.jointpanel-lab.invalid") };
  }
});

const PW = 430;
const PH = 320;
const M = { left: 48, right: 16, top: 16, bottom: 44 };

function niceTicks(min: number, max: number, count = 5): number[] {
  const span = max - min;
  if (!(span > 0)) return [min];
  const raw = span / count;
  const pow = Math.pow(10, Math.floor(Math.log10(raw)));
  const step = [1, 2, 2.5, 5, 10].map((k) => k * pow).find((c) => c >= raw) ?? 10 * pow;
  const out: number[] = [];
  for (let v = Math.ceil(min / step - 1e-9) * step; v <= max + step * 1e-6; v += step) {
    out.push(Number(v.toPrecision(10)));
  }
  return out;
}

const chart = computed(() => {
  const r = view.value.result;
  if (!r) return null;
  const plotW = PW - M.left - M.right;
  const plotH = PH - M.top - M.bottom;
  const m1Max = Math.max(...r.sweep.map((p) => p.m1Knm), 1);
  const yMax = Math.max(
    ...r.sweep.map((p) => p.demandKn),
    r.designCapacityKn,
    r.unstiffenedCapacityKn,
    r.input.m1Knm ? r.demandKn : 0,
  ) * 1.12;
  const yMin = Math.min(0, ...r.sweep.map((p) => p.demandKn));
  const xOf = (v: number): number => M.left + (v / m1Max) * plotW;
  const yOf = (v: number): number => M.top + plotH - ((v - yMin) / (yMax - yMin)) * plotH;
  const demandPath = r.sweep
    .map((p, i) => `${i === 0 ? "M" : "L"}${xOf(p.m1Knm).toFixed(2)},${yOf(p.demandKn).toFixed(2)}`)
    .join(" ");
  return {
    demandPath,
    capY: yOf(r.designCapacityKn),
    cap0Y: yOf(r.unstiffenedCapacityKn),
    current: { x: xOf(r.input.m1Knm), y: yOf(r.demandKn) },
    axisY0: yOf(0),
    xTicks: niceTicks(0, m1Max, 4).map((v) => ({ v, x: xOf(v) })),
    yTicks: niceTicks(yMin, yMax, 5).map((v) => ({ v, y: yOf(v) })),
    plotW,
    plotH,
  };
});
</script>

<template>
  <div class="tool-stack">
    <section class="hy-panel">
      <div class="hy-panel__head">
        <h2>{{ t("tools.jointpanel-lab.name") }}</h2>
        <div class="hy-chips">
          <button
            v-for="preset in PRESETS"
            :id="`jp-preset-${preset.key}`"
            :key="preset.key"
            type="button"
            class="hy-chip hy-chip--btn"
            :class="{ 'hy-chip--active': activePreset === preset.key }"
            @click="applyPreset(preset)"
          >
            {{ t(`tools.jointpanel-lab.presets.${preset.key}`) }}
          </button>
        </div>
      </div>
      <p class="hy-note">{{ t("tools.jointpanel-lab.hint") }}</p>

      <div class="hy-form-row">
        <div class="hy-field hy-field--plain">
          <label for="jp-m1">{{ t("tools.jointpanel-lab.fields.m1") }}</label>
          <input id="jp-m1" v-model="form.m1" class="hy-input jp-mono" type="text" inputmode="decimal" autocomplete="off" spellcheck="false" />
        </div>
        <div class="hy-field hy-field--plain">
          <label for="jp-m2">{{ t("tools.jointpanel-lab.fields.m2") }}</label>
          <input id="jp-m2" v-model="form.m2" class="hy-input jp-mono" type="text" inputmode="decimal" autocomplete="off" spellcheck="false" />
        </div>
        <div class="hy-field hy-field--plain">
          <label for="jp-db">{{ t("tools.jointpanel-lab.fields.db") }}</label>
          <input id="jp-db" v-model="form.db" class="hy-input jp-mono" type="text" inputmode="decimal" autocomplete="off" spellcheck="false" />
        </div>
        <div class="hy-field hy-field--plain">
          <label for="jp-dc">{{ t("tools.jointpanel-lab.fields.dc") }}</label>
          <input id="jp-dc" v-model="form.dc" class="hy-input jp-mono" type="text" inputmode="decimal" autocomplete="off" spellcheck="false" />
        </div>
        <div class="hy-field hy-field--plain">
          <label for="jp-tw">{{ t("tools.jointpanel-lab.fields.tw") }}</label>
          <input id="jp-tw" v-model="form.tw" class="hy-input jp-mono" type="text" inputmode="decimal" autocomplete="off" spellcheck="false" />
        </div>
        <div class="hy-field hy-field--plain">
          <label for="jp-vc">{{ t("tools.jointpanel-lab.fields.vc") }}</label>
          <input id="jp-vc" v-model="form.vc" class="hy-input jp-mono" type="text" inputmode="decimal" autocomplete="off" spellcheck="false" />
        </div>
        <div class="hy-field hy-field--plain">
          <label for="jp-fy">{{ t("tools.jointpanel-lab.fields.fy") }}</label>
          <input id="jp-fy" v-model="form.fy" class="hy-input jp-mono" type="text" inputmode="decimal" autocomplete="off" spellcheck="false" />
        </div>
        <div class="hy-field hy-field--plain">
          <label for="jp-stiffened">{{ t("tools.jointpanel-lab.fields.stiffened") }}</label>
          <select id="jp-stiffened" v-model="form.stiffened" class="hy-input jp-mono">
            <option :value="false">{{ t("tools.jointpanel-lab.labels.no") }}</option>
            <option :value="true">{{ t("tools.jointpanel-lab.labels.yes") }}</option>
          </select>
        </div>
        <div class="hy-field hy-field--plain">
          <label for="jp-ast">{{ t("tools.jointpanel-lab.fields.ast") }}</label>
          <input id="jp-ast" v-model="form.ast" class="hy-input jp-mono" type="text" inputmode="decimal" autocomplete="off" spellcheck="false" />
        </div>
      </div>

      <p v-if="view.error" id="jp-error" class="hy-error" role="alert">{{ view.error }}</p>

      <template v-else-if="view.result && chart">
        <div class="jp-layout">
          <div class="jp-main">
            <span class="jp-sub">{{ t("tools.jointpanel-lab.labels.chartCurve") }}</span>
            <svg id="jp-svg-curve" class="jp-svg" :viewBox="`0 0 ${PW} ${PH}`" role="img" :aria-label="t('tools.jointpanel-lab.labels.chartCurve')">
              <line v-for="(tick, i) in chart.yTicks" :key="`jpy${i}`" :x1="M.left" :y1="tick.y" :x2="PW - M.right" :y2="tick.y" class="jp-grid" />
              <line v-for="(tick, i) in chart.xTicks" :key="`jpx${i}`" :x1="tick.x" :y1="M.top" :x2="tick.x" :y2="PH - M.bottom" class="jp-grid" />
              <line :x1="M.left" :y1="chart.axisY0" :x2="PW - M.right" :y2="chart.axisY0" class="jp-axis" />
              <line id="jp-line-cap0" :x1="M.left" :y1="chart.cap0Y" :x2="PW - M.right" :y2="chart.cap0Y" class="jp-cap0" />
              <line id="jp-line-cap" :x1="M.left" :y1="chart.capY" :x2="PW - M.right" :y2="chart.capY" class="jp-cap" />
              <path id="jp-path-demand" :d="chart.demandPath" class="jp-demand" fill="none" />
              <circle id="jp-dot-current" :cx="chart.current.x" :cy="chart.current.y" r="4.2" class="jp-current" />
              <text v-for="(tick, i) in chart.yTicks" :key="`jpyl${i}`" :x="M.left - 6" :y="tick.y + 3" class="jp-tick" text-anchor="end">{{ fmt(tick.v, 0) }}</text>
              <text v-for="(tick, i) in chart.xTicks" :key="`jpxl${i}`" :x="tick.x" :y="PH - 24" class="jp-tick" text-anchor="middle">{{ fmt(tick.v, 0) }}</text>
              <text :x="M.left + chart.plotW / 2" :y="PH - 6" class="jp-ax" text-anchor="middle">{{ t("tools.jointpanel-lab.labels.axisM1") }}</text>
              <text :x="10" :y="M.top + chart.plotH / 2" class="jp-ax" text-anchor="middle" :transform="`rotate(-90 10 ${M.top + chart.plotH / 2})`">{{ t("tools.jointpanel-lab.labels.axisForce") }}</text>
            </svg>
            <div class="jp-legend">
              <span><i class="jp-swatch jp-sw-demand"></i>{{ t("tools.jointpanel-lab.labels.legendDemand") }}</span>
              <span><i class="jp-swatch jp-sw-cap0"></i>{{ t("tools.jointpanel-lab.labels.legendCap0") }}</span>
              <span><i class="jp-swatch jp-sw-cap"></i>{{ t("tools.jointpanel-lab.labels.legendCap") }}</span>
            </div>
            <p class="hy-note">{{ t("tools.jointpanel-lab.notes.method") }}</p>
          </div>

          <div class="jp-side">
            <h3 class="jp-sub">{{ t("tools.jointpanel-lab.labels.groupDemand") }}</h3>
            <dl class="hy-kv jp-kv">
              <dt>{{ t("tools.jointpanel-lab.labels.demand") }}</dt>
              <dd><span id="jp-demand" class="hy-code">{{ fmt(view.result.demandKn, 3) }} kN</span></dd>
              <dt>{{ t("tools.jointpanel-lab.labels.tau") }}</dt>
              <dd><span id="jp-tau" class="hy-code">{{ fmt(view.result.shearStressMpa, 3) }} MPa</span></dd>
              <dt>{{ t("tools.jointpanel-lab.labels.tauY") }}</dt>
              <dd><span id="jp-tauy" class="hy-code">{{ fmt(view.result.shearYieldMpa, 3) }} MPa</span></dd>
            </dl>

            <h3 class="jp-sub">{{ t("tools.jointpanel-lab.labels.groupCapacity") }}</h3>
            <dl class="hy-kv jp-kv">
              <dt>{{ t("tools.jointpanel-lab.labels.cap0") }}</dt>
              <dd><span id="jp-cap0" class="hy-code">{{ fmt(view.result.unstiffenedCapacityKn, 3) }} kN</span></dd>
              <dt>{{ t("tools.jointpanel-lab.labels.capStiff") }}</dt>
              <dd><span id="jp-capstiff" class="hy-code">{{ fmt(view.result.stiffenedLimitKn, 3) }} kN</span></dd>
              <dt>{{ t("tools.jointpanel-lab.labels.capDesign") }}</dt>
              <dd><span id="jp-capdesign" class="hy-code">{{ fmt(view.result.designCapacityKn, 3) }} kN</span></dd>
              <dt>{{ t("tools.jointpanel-lab.labels.astReq") }}</dt>
              <dd><span id="jp-astreq" class="hy-code">{{ fmt(view.result.stiffenerReqMm2, 2) }} mm²</span></dd>
            </dl>

            <h3 class="jp-sub">{{ t("tools.jointpanel-lab.labels.groupVerdict") }}</h3>
            <dl class="hy-kv jp-kv">
              <dt>{{ t("tools.jointpanel-lab.labels.needStiffener") }}</dt>
              <dd><span id="jp-need" class="hy-code">{{ t(view.result.needStiffener ? "tools.jointpanel-lab.labels.yes" : "tools.jointpanel-lab.labels.no") }}</span></dd>
              <dt>{{ t("tools.jointpanel-lab.labels.stiffenerOk") }}</dt>
              <dd><span id="jp-stiffok" class="hy-code">{{ t(view.result.stiffenerOk ? "tools.jointpanel-lab.labels.yes" : "tools.jointpanel-lab.labels.no") }}</span></dd>
              <dt>{{ t("tools.jointpanel-lab.labels.util") }}</dt>
              <dd><span id="jp-util" class="hy-code">{{ fmt(view.result.util, 4) }}</span></dd>
              <dt>{{ t("tools.jointpanel-lab.labels.verdict") }}</dt>
              <dd><span id="jp-verdict" class="hy-code" :class="view.result.pass ? 'jp-ok' : 'jp-bad'">{{ t(view.result.pass ? "tools.jointpanel-lab.labels.pass" : "tools.jointpanel-lab.labels.fail") }}</span></dd>
            </dl>
            <p class="hy-note">{{ t("tools.jointpanel-lab.notes.readout") }}</p>
          </div>
        </div>
      </template>
    </section>
  </div>
</template>

<style scoped>
.jp-mono { font-family: var(--hy-mono); }
.jp-layout { display: flex; flex-wrap: wrap; gap: 18px; align-items: flex-start; }
.jp-main { flex: 1 1 380px; min-width: 270px; }
.jp-side { flex: 0 0 254px; min-width: 220px; }
.jp-sub { font-size: 14px; font-weight: 600; display: block; margin: 10px 0 4px; }
.jp-svg { width: 100%; max-width: 460px; height: auto; border: 1px solid var(--hy-border); border-radius: 10px; background: var(--hy-surface-2); display: block; }
.jp-grid { stroke: var(--hy-border); stroke-width: 0.7; }
.jp-axis { stroke: #94a3b8; stroke-width: 1.1; }
.jp-cap0 { stroke: #059669; stroke-width: 1.4; stroke-dasharray: 5 4; }
.jp-cap { stroke: #dc2626; stroke-width: 1.8; }
.jp-demand { stroke: #2563eb; stroke-width: 2; }
.jp-current { fill: #f97316; stroke: #ffffff; stroke-width: 1; }
.jp-tick { font-size: 10px; fill: var(--hy-muted); font-family: var(--hy-mono); }
.jp-ax { font-size: 10px; fill: var(--hy-muted); }
.jp-kv { min-width: 0; margin: 0 0 8px; }
.jp-kv dt { font-size: 12.5px; }
.jp-kv dd { font-size: 13px; }
.jp-kv dt, .jp-kv dd { white-space: nowrap; }
.jp-ok { color: #047857; }
.jp-bad { color: #dc2626; }
.jp-legend { display: flex; flex-wrap: wrap; gap: 8px 14px; margin-top: 6px; font-size: 11.5px; color: var(--hy-muted); }
.jp-legend span { display: inline-flex; align-items: center; gap: 5px; }
.jp-swatch { display: inline-block; width: 14px; height: 3px; border-radius: 2px; }
.jp-sw-demand { background: #2563eb; }
.jp-sw-cap0 { border-top: 2px dashed #059669; height: 0; }
.jp-sw-cap { background: #dc2626; }
</style>
