<script setup lang="ts">
import { computed, ref } from "vue";
import { useI18n } from "vue-i18n";
import { solvePrestress, type PrestressInput, type PrestressResult } from "@haoyang/science-tools";

const { t } = useI18n();

interface PsForm {
  bMm: string;
  hMm: string;
  apMm2: string;
  fpyMpa: string;
  sigmaConMpa: string;
  sigmaLossMpa: string;
  eccentricityMm: string;
  fcMpa: string;
  ftkMpa: string;
  momentKnm: string;
}

interface PsPreset {
  key: "ok" | "cracked" | "flexureFail" | "upperTendon";
  data: PsForm;
}

const BASE: PsForm = {
  bMm: "300",
  hMm: "800",
  apMm2: "800",
  fpyMpa: "1320",
  sigmaConMpa: "1200",
  sigmaLossMpa: "200",
  eccentricityMm: "200",
  fcMpa: "30",
  ftkMpa: "2.2",
  momentKnm: "350",
};

const PRESETS: PsPreset[] = [
  { key: "ok", data: { ...BASE } },
  { key: "cracked", data: { ...BASE, momentKnm: "450" } },
  { key: "flexureFail", data: { ...BASE, momentKnm: "650" } },
  { key: "upperTendon", data: { ...BASE, eccentricityMm: "-150", momentKnm: "100" } },
];

const KEYS: (keyof PsForm)[] = [
  "bMm",
  "hMm",
  "apMm2",
  "fpyMpa",
  "sigmaConMpa",
  "sigmaLossMpa",
  "eccentricityMm",
  "fcMpa",
  "ftkMpa",
  "momentKnm",
];

const form = ref<PsForm>({ ...PRESETS[0]!.data });

function applyPreset(p: PsPreset): void {
  form.value = { ...p.data };
}

const activePreset = computed(() => {
  const f = form.value;
  return PRESETS.find((p) => KEYS.every((k) => p.data[k] === f[k]))?.key ?? "";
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

const view = computed<{ result: PrestressResult | null; error: string }>(() => {
  const parsed: Partial<Record<keyof PsForm, number>> = {};
  for (const key of KEYS) {
    const n = readNumber(form.value[key]);
    if (n === null) return { result: null, error: t("tools.prestress-lab.invalid") };
    parsed[key] = n;
  }
  try {
    const input: PrestressInput = {
      bMm: parsed.bMm!,
      hMm: parsed.hMm!,
      apMm2: parsed.apMm2!,
      fpyMpa: parsed.fpyMpa!,
      sigmaConMpa: parsed.sigmaConMpa!,
      sigmaLossMpa: parsed.sigmaLossMpa!,
      eccentricityMm: parsed.eccentricityMm!,
      fcMpa: parsed.fcMpa!,
      ftkMpa: parsed.ftkMpa!,
      momentKnm: parsed.momentKnm!,
    };
    return { result: solvePrestress(input), error: "" };
  } catch {
    return { result: null, error: t("tools.prestress-lab.invalid") };
  }
});

const SVG_W = 440;
const SVG_H = 270;

const section = computed(() => {
  const r = view.value.result;
  if (!r) return null;
  const yTop = 30;
  const yBottom = 240;
  const heightPx = yBottom - yTop;
  const scale = heightPx / r.input.hMm;
  const widthPx = Math.max(24, Math.min(150, r.input.bMm * scale));
  const cxS = 140;
  const rectX = cxS - widthPx / 2;
  const yMid = (yTop + yBottom) / 2;
  const tendonY = yMid + r.input.eccentricityMm * scale;
  const axisX = 320;
  const sTop = r.serviceTopMpa;
  const sBottom = r.serviceBottomMpa;
  const maxAbs = Math.max(Math.abs(sTop), Math.abs(sBottom), 0.1);
  const k = 82 / maxAbs;
  const poly = [
    `${axisX},${yTop}`,
    `${(axisX + sTop * k).toFixed(2)},${yTop}`,
    `${(axisX + sBottom * k).toFixed(2)},${yBottom}`,
    `${axisX},${yBottom}`,
  ].join(" ");
  return {
    yTop,
    yBottom,
    widthPx,
    rectX,
    cxS,
    yMid,
    tendonY,
    axisX,
    poly,
    topX: axisX + sTop * k,
    bottomX: axisX + sBottom * k,
    sTop,
    sBottom,
  };
});
</script>

<template>
  <div class="tool-stack">
    <section class="hy-panel">
      <div class="hy-panel__head">
        <h2>{{ t("tools.prestress-lab.name") }}</h2>
        <div class="hy-chips">
          <button
            v-for="preset in PRESETS"
            :id="`ps-preset-${preset.key}`"
            :key="preset.key"
            type="button"
            class="hy-chip hy-chip--btn"
            :class="{ 'hy-chip--active': activePreset === preset.key }"
            @click="applyPreset(preset)"
          >
            {{ t(`tools.prestress-lab.presets.${preset.key}`) }}
          </button>
        </div>
      </div>
      <p class="hy-note">{{ t("tools.prestress-lab.hint") }}</p>

      <div class="hy-form-row">
        <div v-for="key in KEYS" :key="key" class="hy-field hy-field--plain">
          <label :for="`ps-${key}`">{{ t(`tools.prestress-lab.fields.${key}`) }}</label>
          <input :id="`ps-${key}`" v-model="form[key]" class="hy-input ps-mono" type="text" inputmode="decimal" autocomplete="off" spellcheck="false" />
        </div>
      </div>

      <p v-if="view.error" id="ps-error" class="hy-error" role="alert">{{ view.error }}</p>

      <template v-else-if="view.result && section">
        <div class="ps-layout">
          <div class="ps-main">
            <span class="ps-sub">{{ t("tools.prestress-lab.labels.chartSection") }}</span>
            <svg id="ps-svg" class="ps-svg" :viewBox="`0 0 ${SVG_W} ${SVG_H}`" role="img" :aria-label="t('tools.prestress-lab.labels.chartSection')">
              <rect id="ps-rect" :x="section.rectX" :y="section.yTop" :width="section.widthPx" :height="section.yBottom - section.yTop" class="ps-section" />
              <line id="ps-center" :x1="section.rectX - 12" :y1="section.yMid" :x2="section.rectX + section.widthPx + 12" :y2="section.yMid" class="ps-center" />
              <circle id="ps-tendon" :cx="section.cxS" :cy="section.tendonY" r="5.5" class="ps-tendon" />
              <line :x1="section.axisX" :y1="section.yTop" :x2="section.axisX" :y2="section.yBottom" class="ps-axis" />
              <polygon id="ps-stress" :points="section.poly" class="ps-stress" />
              <text :x="section.cxS" :y="section.yBottom + 16" class="ps-tick" text-anchor="middle">b = {{ fmt(view.result.input.bMm, 0) }} mm</text>
              <text :x="section.axisX" :y="section.yBottom + 16" class="ps-tick" text-anchor="middle">{{ t("tools.prestress-lab.labels.axisStress") }}</text>
              <text :x="section.rectX + section.widthPx + 10" :y="section.tendonY + 4" class="ps-tick">{{ t("tools.prestress-lab.labels.tendonLabel") }}</text>
              <text :x="Math.max(section.topX, section.axisX) + 4" :y="section.yTop + 4" class="ps-tick ps-tick--stress">{{ fmt(section.sTop, 2) }}</text>
              <text :x="Math.min(section.bottomX, section.axisX) - 4" :y="section.yBottom - 4" class="ps-tick ps-tick--stress" text-anchor="end">{{ fmt(section.sBottom, 2) }}</text>
            </svg>
            <p class="hy-note">{{ t("tools.prestress-lab.notes.chart") }}</p>
          </div>

          <div class="ps-side">
            <h3 class="ps-sub">{{ t("tools.prestress-lab.labels.groupPrestress") }}</h3>
            <dl class="hy-kv ps-kv">
              <dt>{{ t("tools.prestress-lab.labels.sigmaPe") }}</dt>
              <dd><span id="ps-ape" class="hy-code">{{ fmt(view.result.sigmaPeMpa, 2) }} MPa</span></dd>
              <dt>{{ t("tools.prestress-lab.labels.np") }}</dt>
              <dd><span id="ps-np" class="hy-code">{{ fmt(view.result.npKn, 2) }} kN</span></dd>
              <dt>{{ t("tools.prestress-lab.labels.pcBottom") }}</dt>
              <dd><span id="ps-pcb" class="hy-code">{{ fmt(view.result.sigmaPcBottomMpa, 4) }} MPa</span></dd>
              <dt>{{ t("tools.prestress-lab.labels.pcTop") }}</dt>
              <dd><span id="ps-pct" class="hy-code">{{ fmt(view.result.sigmaPcTopMpa, 4) }} MPa</span></dd>
              <dt>{{ t("tools.prestress-lab.labels.m0") }}</dt>
              <dd><span id="ps-m0" class="hy-code">{{ fmt(view.result.decompressionMomentKnm, 2) }} kN·m</span></dd>
              <dt>{{ t("tools.prestress-lab.labels.mcr") }}</dt>
              <dd><span id="ps-mcr" class="hy-code">{{ fmt(view.result.crackingMomentKnm, 2) }} kN·m</span></dd>
            </dl>

            <h3 class="ps-sub">{{ t("tools.prestress-lab.labels.groupService") }}</h3>
            <dl class="hy-kv ps-kv">
              <dt>{{ t("tools.prestress-lab.labels.sb") }}</dt>
              <dd><span id="ps-sb" class="hy-code">{{ fmt(view.result.serviceBottomMpa, 4) }} MPa</span></dd>
              <dt>{{ t("tools.prestress-lab.labels.st") }}</dt>
              <dd><span id="ps-st" class="hy-code">{{ fmt(view.result.serviceTopMpa, 4) }} MPa</span></dd>
              <dt>{{ t("tools.prestress-lab.labels.tension") }}</dt>
              <dd><span id="ps-tension" class="hy-code">{{ fmt(view.result.elasticTensionMpa, 4) }} MPa</span></dd>
              <dt>{{ t("tools.prestress-lab.labels.crack") }}</dt>
              <dd><span id="ps-crack" class="hy-code" :class="view.result.crackOk ? 'ps-ok' : 'ps-bad'">{{ t(view.result.crackOk ? "tools.prestress-lab.labels.yes" : "tools.prestress-lab.labels.no") }}</span></dd>
            </dl>

            <h3 class="ps-sub">{{ t("tools.prestress-lab.labels.groupFlexure") }}</h3>
            <dl class="hy-kv ps-kv">
              <dt>{{ t("tools.prestress-lab.labels.h0") }}</dt>
              <dd><span id="ps-h0" class="hy-code">{{ fmt(view.result.h0Mm, 2) }} mm</span></dd>
              <dt>{{ t("tools.prestress-lab.labels.x") }}</dt>
              <dd><span id="ps-x" class="hy-code">{{ fmt(view.result.xMm, 2) }} mm</span></dd>
              <dt>{{ t("tools.prestress-lab.labels.mu") }}</dt>
              <dd><span id="ps-mu" class="hy-code">{{ fmt(view.result.muKnm, 2) }} kN·m</span></dd>
              <dt>{{ t("tools.prestress-lab.labels.util") }}</dt>
              <dd><span id="ps-util" class="hy-code">{{ fmt(view.result.util, 4) }}</span></dd>
              <dt>{{ t("tools.prestress-lab.labels.flexure") }}</dt>
              <dd><span id="ps-flex" class="hy-code" :class="view.result.flexureOk ? 'ps-ok' : 'ps-bad'">{{ t(view.result.flexureOk ? "tools.prestress-lab.labels.yes" : "tools.prestress-lab.labels.no") }}</span></dd>
              <dt>{{ t("tools.prestress-lab.labels.verdict") }}</dt>
              <dd><span id="ps-verdict" class="hy-code" :class="view.result.pass ? 'ps-ok' : 'ps-bad'">{{ t(view.result.pass ? "tools.prestress-lab.labels.pass" : "tools.prestress-lab.labels.fail") }}</span></dd>
            </dl>
            <p class="hy-note">{{ t("tools.prestress-lab.notes.readout") }}</p>
          </div>
        </div>
      </template>
    </section>
  </div>
</template>

<style scoped>
.ps-mono { font-family: var(--hy-mono); }
.ps-layout { display: flex; flex-wrap: wrap; gap: 18px; align-items: flex-start; }
.ps-main { flex: 1 1 400px; min-width: 270px; }
.ps-side { flex: 0 0 250px; min-width: 220px; }
.ps-sub { font-size: 14px; font-weight: 600; display: block; margin: 10px 0 4px; }
.ps-svg { width: 100%; max-width: 440px; height: auto; border: 1px solid var(--hy-border); border-radius: 10px; background: var(--hy-surface-2); display: block; }
.ps-section { fill: #dbeafe; stroke: #2563eb; stroke-width: 1.4; }
.ps-center { stroke: #64748b; stroke-width: 1; stroke-dasharray: 5 4; }
.ps-tendon { fill: #dc2626; stroke: #7f1d1d; stroke-width: 1; }
.ps-axis { stroke: #94a3b8; stroke-width: 1.2; }
.ps-stress { fill: rgba(37, 99, 235, 0.28); stroke: #2563eb; stroke-width: 1.4; }
.ps-tick { font-size: 10px; fill: var(--hy-muted); font-family: var(--hy-mono); }
.ps-tick--stress { fill: #1d4ed8; }
.ps-kv { min-width: 0; margin: 0 0 8px; }
.ps-kv dt { font-size: 12.5px; }
.ps-kv dd { font-size: 13px; }
.ps-ok { color: #047857; }
.ps-bad { color: #dc2626; }
</style>
