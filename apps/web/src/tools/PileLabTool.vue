<script setup lang="ts">
import { computed, reactive } from "vue";
import { useI18n } from "vue-i18n";
import { solvePile, type PileInput, type PileLayerInput, type PileResult } from "@haoyang/science-tools";

const { t } = useI18n();

interface PiForm {
  d: string;
  l: string;
  n: string;
  load: string;
  fc: string;
  strata: string;
}

const PRESETS: { key: string; form: PiForm }[] = [
  { key: "friction", form: { d: "600", l: "20", n: "6", load: "2400", fc: "30", strata: "6 25 800\n8 35 1500\n8 45 2500" } },
  { key: "endBearing", form: { d: "800", l: "15", n: "4", load: "3600", fc: "35", strata: "8 20 600\n10 40 3500" } },
  { key: "soft", form: { d: "500", l: "28", n: "8", load: "1600", fc: "30", strata: "10 15 300\n10 22 700\n10 30 1200" } },
  { key: "overload", form: { d: "600", l: "20", n: "2", load: "2400", fc: "30", strata: "6 25 800\n8 35 1500\n8 45 2500" } },
];

const form = reactive<PiForm>({ ...PRESETS[0]!.form });
const FORM_KEYS = Object.keys(PRESETS[0]!.form) as (keyof PiForm)[];

function applyPreset(p: { form: PiForm }): void {
  Object.assign(form, p.form);
}

const activePreset = computed(() => PRESETS.find((p) => FORM_KEYS.every((k) => p.form[k] === form[k]))?.key ?? "");

function readNumber(text: string): number | null {
  const v = text.trim();
  if (!v) return null;
  const n = Number(v);
  return Number.isFinite(n) ? n : null;
}

function fmt(value: number | null, digits = 2): string {
  if (value === null || !Number.isFinite(value)) return "—";
  const fixed = value.toFixed(digits);
  return fixed.startsWith("-0.") && Number(fixed) === 0 ? (0).toFixed(digits) : fixed;
}

function parseStrata(text: string): PileLayerInput[] {
  const lines = text
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter((l) => l.length > 0);
  if (!lines.length) throw new Error("input");
  return lines.map((line) => {
    const parts = line.split(/[\s,，]+/).filter((x) => x.length > 0).map(Number);
    if (parts.length !== 3 || parts.some((v) => !Number.isFinite(v))) throw new Error("input");
    return { thicknessM: parts[0]!, sideKpa: parts[1]!, tipKpa: parts[2]! };
  });
}

const view = computed<{ result: PileResult | null; error: string }>(() => {
  const d = readNumber(form.d);
  const l = readNumber(form.l);
  const n = readNumber(form.n);
  const load = readNumber(form.load);
  const fc = readNumber(form.fc);
  if ([d, l, n, load, fc].some((v) => v === null)) return { result: null, error: t("tools.pile-lab.invalid") };
  try {
    const input: PileInput = {
      diameterMm: d!,
      lengthM: l!,
      layers: parseStrata(form.strata),
      pileCount: n!,
      loadKn: load!,
      concreteFcMpa: fc!,
    };
    return { result: solvePile(input), error: "" };
  } catch {
    return { result: null, error: t("tools.pile-lab.invalid") };
  }
});

const PROFILE = { W: 560, H: 320, left: 140, right: 140, top: 18, bottom: 24 };
const LAYER_FILLS = ["#e7e5e4", "#d6d3d1", "#e5e7eb", "#f3f4f6"];

const plot = computed(() => {
  const r = view.value.result;
  if (!r) return null;
  const plotW = PROFILE.W - PROFILE.left - PROFILE.right;
  const plotH = PROFILE.H - PROFILE.top - PROFILE.bottom;
  const total = r.maxDepthM;
  const yOf = (depth: number): number => PROFILE.top + (depth / total) * plotH;
  const x0 = PROFILE.left;
  const layers: {
    index: number;
    y: number;
    h: number;
    fill: string;
    label: string;
    tipLabel: string | null;
  }[] = [];
  let depth = 0;
  r.layerResults.forEach((lr, idx) => {
    const y = yOf(depth);
    const h = yOf(depth + lr.thicknessM) - y;
    layers.push({
      index: lr.index + 1,
      y,
      h,
      fill: LAYER_FILLS[idx % LAYER_FILLS.length]!,
      label: `L${lr.index + 1}  h=${fmt(lr.thicknessM, 1)}m  qs=${fmt(lr.sideKpa, 0)}`,
      tipLabel: lr.index === r.tipLayerIndex ? `qpk=${fmt(lr.tipKpa, 0)}` : null,
    });
    depth += lr.thicknessM;
  });
  const pileW = Math.min(46, Math.max(22, r.diameterM * 60));
  const pileX = x0 + plotW / 2 - pileW / 2;
  const tipY = yOf(r.embedM);
  return {
    x0,
    w: plotW,
    layers,
    pile: { x: pileX, y: PROFILE.top, w: pileW, h: tipY - PROFILE.top },
    tipY,
    tipLayer: (() => {
      let d0 = 0;
      for (const l of r.input.layers) {
        if (d0 + l.thicknessM >= r.embedM - 1e-9) return { yTop: yOf(d0), yBot: yOf(d0 + l.thicknessM) };
        d0 += l.thicknessM;
      }
      return { yTop: PROFILE.top, yBot: yOf(total) };
    })(),
    labelX: x0 + plotW + 10,
  };
});
</script>

<template>
  <div class="tool-stack">
    <section class="hy-panel">
      <div class="hy-panel__head">
        <h2>{{ t("tools.pile-lab.name") }}</h2>
        <div class="hy-chips">
          <button
            v-for="preset in PRESETS"
            :id="`pi-preset-${preset.key}`"
            :key="preset.key"
            type="button"
            class="hy-chip hy-chip--btn"
            :class="{ 'hy-chip--active': activePreset === preset.key }"
            @click="applyPreset(preset)"
          >
            {{ t(`tools.pile-lab.presets.${preset.key}`) }}
          </button>
        </div>
      </div>
      <p class="hy-note">{{ t("tools.pile-lab.hint") }}</p>

      <div class="hy-form-row">
        <div class="hy-field hy-field--plain">
          <label for="pi-d">{{ t("tools.pile-lab.fields.diameter") }}</label>
          <input id="pi-d" v-model="form.d" class="hy-input pi-mono" type="text" inputmode="numeric" autocomplete="off" />
        </div>
        <div class="hy-field hy-field--plain">
          <label for="pi-l">{{ t("tools.pile-lab.fields.length") }}</label>
          <input id="pi-l" v-model="form.l" class="hy-input pi-mono" type="text" inputmode="decimal" autocomplete="off" spellcheck="false" />
        </div>
        <div class="hy-field hy-field--plain">
          <label for="pi-n">{{ t("tools.pile-lab.fields.pileCount") }}</label>
          <input id="pi-n" v-model="form.n" class="hy-input pi-mono" type="text" inputmode="numeric" autocomplete="off" />
        </div>
        <div class="hy-field hy-field--plain">
          <label for="pi-load">{{ t("tools.pile-lab.fields.load") }}</label>
          <input id="pi-load" v-model="form.load" class="hy-input pi-mono" type="text" inputmode="decimal" autocomplete="off" spellcheck="false" />
        </div>
        <div class="hy-field hy-field--plain">
          <label for="pi-fc">{{ t("tools.pile-lab.fields.concreteFc") }}</label>
          <input id="pi-fc" v-model="form.fc" class="hy-input pi-mono" type="text" inputmode="decimal" autocomplete="off" spellcheck="false" />
        </div>
      </div>
      <div class="pi-inputs">
        <div class="hy-field hy-field--plain pi-strata-field">
          <label for="pi-strata">{{ t("tools.pile-lab.fields.strata") }}</label>
          <textarea id="pi-strata" v-model="form.strata" class="hy-textarea pi-mono" rows="3" spellcheck="false" />
        </div>
      </div>

      <p v-if="view.error" id="pi-error" class="hy-error" role="alert">{{ view.error }}</p>

      <template v-else-if="view.result && plot">
        <div class="pi-layout">
          <div class="pi-main">
            <div class="pi-chart-head">
              <span class="pi-sub">{{ t("tools.pile-lab.labels.chartProfile") }}</span>
              <span class="pi-legend">
                <span><i class="pi-swatch pi-swatch--pile" />{{ t("tools.pile-lab.labels.legendPile") }}</span>
                <span><i class="pi-swatch pi-swatch--tip" />{{ t("tools.pile-lab.labels.legendTip") }}</span>
              </span>
            </div>
            <svg id="pi-svg-profile" class="pi-svg" :viewBox="`0 0 ${PROFILE.W} ${PROFILE.H}`" role="img" :aria-label="t('tools.pile-lab.labels.chartProfile')">
              <g v-for="l in plot.layers" :key="l.index">
                <rect :x="plot.x0" :y="l.y" :width="plot.w" :height="l.h" :fill="l.fill" stroke="#a8a29e" stroke-width="0.8" />
                <text :x="plot.x0 + 6" :y="l.y + l.h / 2 + 3.5" class="pi-layer-text">{{ l.label }}</text>
                <text v-if="l.tipLabel" :x="plot.labelX" :y="l.y + l.h / 2 + 3.5" class="pi-tip-text">{{ l.tipLabel }}</text>
              </g>
              <rect :x="plot.pile.x" :y="plot.pile.y" :width="plot.pile.w" :height="plot.pile.h" class="pi-pile" />
              <line :x1="plot.x0" :y1="plot.tipY" :x2="plot.x0 + plot.w" :y2="plot.tipY" class="pi-tip-line" />
              <text :x="plot.x0 + plot.w / 2" :y="PROFILE.H - 6" class="pi-ax" text-anchor="middle">{{ t("tools.pile-lab.labels.axisDepth") }}</text>
              <text :x="plot.labelX" :y="PROFILE.top + 10" class="pi-ax">{{ t("tools.pile-lab.labels.tipTag") }}</text>
            </svg>
            <p class="hy-note">{{ t("tools.pile-lab.notes.profile") }}</p>
          </div>

          <div class="pi-side">
            <h3 class="pi-sub">{{ t("tools.pile-lab.labels.groupBearing") }}</h3>
            <dl class="hy-kv pi-kv">
              <dt>{{ t("tools.pile-lab.labels.shaft") }}</dt>
              <dd><span id="pi-shaft" class="hy-code">{{ fmt(view.result.shaftTotalKn, 2) }} kN</span></dd>
              <dt>{{ t("tools.pile-lab.labels.tip") }}</dt>
              <dd><span id="pi-tip" class="hy-code">{{ fmt(view.result.tipTotalKn, 2) }} kN</span></dd>
              <dt>{{ t("tools.pile-lab.labels.quk") }}</dt>
              <dd><span id="pi-quk" class="hy-code">{{ fmt(view.result.ultimateKn, 2) }} kN</span></dd>
              <dt>{{ t("tools.pile-lab.labels.ra") }}</dt>
              <dd><span id="pi-ra" class="hy-code">{{ fmt(view.result.characteristicKn, 2) }} kN</span></dd>
              <dt>{{ t("tools.pile-lab.labels.concrete") }}</dt>
              <dd><span id="pi-conc" class="hy-code">{{ fmt(view.result.concreteCapacityKn, 1) }} kN</span></dd>
              <dt>{{ t("tools.pile-lab.labels.design") }}</dt>
              <dd><span id="pi-design" class="hy-code">{{ fmt(view.result.designCapacityKn, 2) }} kN</span></dd>
              <dt>{{ t("tools.pile-lab.labels.governing") }}</dt>
              <dd>
                <span id="pi-gov" class="hy-code">{{ t(`tools.pile-lab.labels.gov${view.result.governing === "concrete" ? "Concrete" : view.result.governing === "tip" ? "Tip" : "Shaft"}`) }}</span>
              </dd>
            </dl>
            <h3 class="pi-sub">{{ t("tools.pile-lab.labels.groupGeom") }}</h3>
            <dl class="hy-kv pi-kv">
              <dt>{{ t("tools.pile-lab.labels.ap") }}</dt>
              <dd><span id="pi-ap" class="hy-code">{{ fmt(view.result.areaM2, 3) }} m²</span></dd>
              <dt>{{ t("tools.pile-lab.labels.up") }}</dt>
              <dd><span id="pi-up" class="hy-code">{{ fmt(view.result.perimeterM, 3) }} m</span></dd>
              <dt>{{ t("tools.pile-lab.labels.tipLayer") }}</dt>
              <dd><span id="pi-tipidx" class="hy-code">{{ view.result.tipLayerIndex + 1 }}</span></dd>
            </dl>
            <h3 class="pi-sub">{{ t("tools.pile-lab.labels.groupGroup") }}</h3>
            <dl class="hy-kv pi-kv">
              <dt>{{ t("tools.pile-lab.labels.perPile") }}</dt>
              <dd><span id="pi-per" class="hy-code">{{ fmt(view.result.perPileKn, 1) }} kN</span></dd>
              <dt>{{ t("tools.pile-lab.labels.totalCap") }}</dt>
              <dd><span id="pi-total" class="hy-code">{{ fmt(view.result.totalCapacityKn, 1) }} kN</span></dd>
              <dt>{{ t("tools.pile-lab.labels.util") }}</dt>
              <dd>
                <span id="pi-util" class="hy-code" :class="view.result.passes ? 'pi-ok' : 'pi-bad'">{{ fmt(view.result.util, 3) }}</span>
              </dd>
              <dt>{{ t("tools.pile-lab.labels.status") }}</dt>
              <dd>
                <span id="pi-pass" class="hy-code" :class="view.result.passes ? 'pi-ok' : 'pi-bad'">{{ t(view.result.passes ? "tools.pile-lab.labels.passes" : "tools.pile-lab.labels.fails") }}</span>
              </dd>
            </dl>
            <p class="hy-note">{{ t("tools.pile-lab.notes.readout") }}</p>
          </div>
        </div>
      </template>
    </section>
  </div>
</template>

<style scoped>
.pi-mono {
  font-family: var(--hy-mono);
}
.pi-inputs {
  display: flex;
  flex-wrap: wrap;
  gap: 12px;
  margin: 8px 0;
}
.pi-strata-field {
  flex: 1 1 380px;
  min-width: 240px;
}
.pi-strata-field textarea {
  width: 100%;
  min-height: 68px;
  resize: vertical;
}
.pi-layout {
  display: flex;
  flex-wrap: wrap;
  gap: 18px;
  align-items: flex-start;
  margin-top: 8px;
}
.pi-main {
  flex: 1 1 400px;
  min-width: 280px;
}
.pi-side {
  flex: 0 0 246px;
  min-width: 214px;
}
.pi-chart-head {
  display: flex;
  flex-wrap: wrap;
  align-items: baseline;
  justify-content: space-between;
  gap: 8px;
  margin: 0 0 5px;
}
.pi-sub {
  font-size: 14px;
  font-weight: 600;
  margin: 10px 0 4px;
}
.pi-svg {
  width: 100%;
  height: auto;
  border: 1px solid var(--hy-border);
  border-radius: 10px;
  background: var(--hy-surface-2);
  display: block;
}
.pi-pile {
  fill: #475569;
  stroke: #1e293b;
  stroke-width: 1;
  opacity: 0.92;
}
.pi-tip-line {
  stroke: #dc2626;
  stroke-width: 1.4;
  stroke-dasharray: 4 3;
}
.pi-layer-text {
  font-size: 9.5px;
  fill: #44403c;
  font-family: var(--hy-mono);
}
.pi-tip-text {
  font-size: 9.5px;
  fill: #b91c1c;
  font-family: var(--hy-mono);
}
.pi-ax {
  font-size: 10px;
  fill: var(--hy-muted);
}
.pi-legend {
  display: inline-flex;
  flex-wrap: wrap;
  gap: 10px;
  font-size: 12px;
  color: var(--hy-muted);
  align-items: center;
}
.pi-swatch {
  display: inline-block;
  width: 12px;
  height: 10px;
  border-radius: 2px;
  margin-right: 4px;
  vertical-align: middle;
}
.pi-swatch--pile {
  background: #475569;
}
.pi-swatch--tip {
  background: transparent;
  border-top: 2px dashed #dc2626;
  height: 0;
  width: 16px;
}
.pi-kv {
  min-width: 0;
  margin: 0 0 8px;
}
.pi-kv dt {
  font-size: 12.5px;
}
.pi-kv dd {
  font-size: 13px;
}
.pi-kv dt,
.pi-kv dd {
  white-space: nowrap;
}
.pi-ok {
  color: #047857;
}
.pi-bad {
  color: #b91c1c;
}
</style>
