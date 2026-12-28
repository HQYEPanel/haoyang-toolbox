<script setup lang="ts">
import { computed, ref } from "vue";
import { useI18n } from "vue-i18n";
import { solveTorsion, type TorsionInput, type TorsionMode, type TorsionResult } from "@haoyang/science-tools";

const { t } = useI18n();

interface ToForm {
  mode: TorsionMode;
  b: string;
  h: string;
  cover: string;
  h0: string;
  ft: string;
  fc: string;
  fyv: string;
  fy: string;
  ast1: string;
  spacing: string;
  astl: string;
  torque: string;
  shear: string;
}

interface ToPreset {
  key: "pureOk" | "pureOver" | "stShear" | "stBalanced" | "stFail";
  data: ToForm;
}

const PRESETS: ToPreset[] = [
  { key: "pureOk", data: { mode: "pure", b: "300", h: "500", cover: "30", h0: "460", ft: "1.43", fc: "14.3", fyv: "270", fy: "360", ast1: "78.5", spacing: "150", astl: "804", torque: "22", shear: "0" } },
  { key: "pureOver", data: { mode: "pure", b: "300", h: "500", cover: "30", h0: "460", ft: "1.43", fc: "14.3", fyv: "270", fy: "360", ast1: "78.5", spacing: "150", astl: "804", torque: "36", shear: "0" } },
  { key: "stShear", data: { mode: "shearTorsion", b: "300", h: "500", cover: "30", h0: "460", ft: "1.43", fc: "14.3", fyv: "270", fy: "360", ast1: "78.5", spacing: "120", astl: "1256", torque: "25", shear: "180" } },
  { key: "stBalanced", data: { mode: "shearTorsion", b: "300", h: "500", cover: "30", h0: "460", ft: "1.43", fc: "14.3", fyv: "270", fy: "360", ast1: "78.5", spacing: "100", astl: "804", torque: "15", shear: "260" } },
  { key: "stFail", data: { mode: "shearTorsion", b: "300", h: "500", cover: "30", h0: "460", ft: "1.43", fc: "14.3", fyv: "270", fy: "360", ast1: "50.3", spacing: "200", astl: "402", torque: "60", shear: "320" } },
];

const form = ref<ToForm>({ ...PRESETS[0]!.data });
const numKeys = ["b", "h", "cover", "h0", "ft", "fc", "fyv", "fy", "ast1", "spacing", "astl", "torque", "shear"] as const;
type NumKey = (typeof numKeys)[number];

function applyPreset(p: ToPreset): void {
  form.value = { ...p.data };
}

const activePreset = computed(() => {
  const f = form.value;
  return PRESETS.find((p) => {
    if (p.data.mode !== f.mode) return false;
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

function fmtSci(value: number | null): string {
  if (value === null || !Number.isFinite(value)) return "—";
  if (value !== 0 && Math.abs(value) < 0.001) return value.toExponential(2);
  return fmt(value, 5);
}

const view = computed<{ result: TorsionResult | null; error: string }>(() => {
  const parsed: Partial<Record<NumKey, number>> = {};
  for (const key of numKeys) {
    const n = readNumber(form.value[key]);
    if (n === null) return { result: null, error: t("tools.torsion-lab.invalid") };
    parsed[key] = n;
  }
  try {
    const input: TorsionInput = {
      mode: form.value.mode,
      bMm: parsed.b!, hMm: parsed.h!, coverMm: parsed.cover!, h0Mm: parsed.h0!,
      ftMpa: parsed.ft!, fcMpa: parsed.fc!, fyvMpa: parsed.fyv!, fyMpa: parsed.fy!,
      stirrupAreaMm2: parsed.ast1!, stirrupSpacingMm: parsed.spacing!,
      longAreaMm2: parsed.astl!, torqueKnm: parsed.torque!, shearKn: parsed.shear!,
    };
    return { result: solveTorsion(input), error: "" };
  } catch {
    return { result: null, error: t("tools.torsion-lab.invalid") };
  }
});

const PW = 420;
const PH = 330;
const M = { left: 30, right: 20, top: 18, bottom: 48 };

const section = computed(() => {
  const r = view.value.result;
  if (!r) return null;
  const b = r.input.bMm;
  const h = r.input.hMm;
  const c = r.input.coverMm;
  const plotW = PW - M.left - M.right;
  const plotH = PH - M.top - M.bottom;
  const scale = Math.min((plotW * 0.68) / b, (plotH * 0.78) / h);
  const cx = M.left + plotW / 2;
  const cy = M.top + plotH / 2;
  const w = b * scale;
  const ht = h * scale;
  const ox = cx - w / 2;
  const oy = cy - ht / 2;
  const cw = (b - 2 * c) * scale;
  const ch = (h - 2 * c) * scale;
  const cox = cx - cw / 2;
  const coy = cy - ch / 2;
  // 沿核心周边均匀布置 8 根受扭纵筋示意
  const pts: { x: number; y: number }[] = [];
  for (let i = 0; i <= 2; i += 1) {
    const px = cox + (cw * i) / 2;
    pts.push({ x: px, y: coy }, { x: px, y: coy + ch });
  }
  for (let i = 1; i <= 1; i += 1) {
    const py = coy + (ch * i) / 2;
    pts.push({ x: cox, y: py }, { x: cox + cw, y: py });
  }
  return {
    ox, oy, w, ht, cox, coy, cw, ch, pts,
    labelX: cx,
    labelY: PH - 8,
    flowX: ox + w + 18,
    flowY: cy,
  };
});
</script>

<template>
  <div class="tool-stack">
    <section class="hy-panel">
      <div class="hy-panel__head">
        <h2>{{ t("tools.torsion-lab.name") }}</h2>
        <div class="hy-chips">
          <button
            v-for="preset in PRESETS"
            :id="`to-preset-${preset.key}`"
            :key="preset.key"
            type="button"
            class="hy-chip hy-chip--btn"
            :class="{ 'hy-chip--active': activePreset === preset.key }"
            @click="applyPreset(preset)"
          >
            {{ t(`tools.torsion-lab.presets.${preset.key}`) }}
          </button>
        </div>
      </div>
      <p class="hy-note">{{ t("tools.torsion-lab.hint") }}</p>

      <div class="hy-form-row">
        <div class="hy-field hy-field--plain">
          <label for="to-mode">{{ t("tools.torsion-lab.fields.mode") }}</label>
          <select id="to-mode" v-model="form.mode" class="hy-input to-mono">
            <option value="pure">{{ t("tools.torsion-lab.labels.modePure") }}</option>
            <option value="shearTorsion">{{ t("tools.torsion-lab.labels.modeST") }}</option>
          </select>
        </div>
        <div class="hy-field hy-field--plain">
          <label for="to-b">{{ t("tools.torsion-lab.fields.b") }}</label>
          <input id="to-b" v-model="form.b" class="hy-input to-mono" type="text" inputmode="decimal" autocomplete="off" spellcheck="false" />
        </div>
        <div class="hy-field hy-field--plain">
          <label for="to-h">{{ t("tools.torsion-lab.fields.h") }}</label>
          <input id="to-h" v-model="form.h" class="hy-input to-mono" type="text" inputmode="decimal" autocomplete="off" spellcheck="false" />
        </div>
        <div class="hy-field hy-field--plain">
          <label for="to-cover">{{ t("tools.torsion-lab.fields.cover") }}</label>
          <input id="to-cover" v-model="form.cover" class="hy-input to-mono" type="text" inputmode="decimal" autocomplete="off" spellcheck="false" />
        </div>
        <div class="hy-field hy-field--plain">
          <label for="to-h0">{{ t("tools.torsion-lab.fields.h0") }}</label>
          <input id="to-h0" v-model="form.h0" class="hy-input to-mono" type="text" inputmode="decimal" autocomplete="off" spellcheck="false" />
        </div>
        <div class="hy-field hy-field--plain">
          <label for="to-ft">{{ t("tools.torsion-lab.fields.ft") }}</label>
          <input id="to-ft" v-model="form.ft" class="hy-input to-mono" type="text" inputmode="decimal" autocomplete="off" spellcheck="false" />
        </div>
        <div class="hy-field hy-field--plain">
          <label for="to-fc">{{ t("tools.torsion-lab.fields.fc") }}</label>
          <input id="to-fc" v-model="form.fc" class="hy-input to-mono" type="text" inputmode="decimal" autocomplete="off" spellcheck="false" />
        </div>
        <div class="hy-field hy-field--plain">
          <label for="to-fyv">{{ t("tools.torsion-lab.fields.fyv") }}</label>
          <input id="to-fyv" v-model="form.fyv" class="hy-input to-mono" type="text" inputmode="decimal" autocomplete="off" spellcheck="false" />
        </div>
        <div class="hy-field hy-field--plain">
          <label for="to-fy">{{ t("tools.torsion-lab.fields.fy") }}</label>
          <input id="to-fy" v-model="form.fy" class="hy-input to-mono" type="text" inputmode="decimal" autocomplete="off" spellcheck="false" />
        </div>
        <div class="hy-field hy-field--plain">
          <label for="to-ast1">{{ t("tools.torsion-lab.fields.ast1") }}</label>
          <input id="to-ast1" v-model="form.ast1" class="hy-input to-mono" type="text" inputmode="decimal" autocomplete="off" spellcheck="false" />
        </div>
        <div class="hy-field hy-field--plain">
          <label for="to-spacing">{{ t("tools.torsion-lab.fields.spacing") }}</label>
          <input id="to-spacing" v-model="form.spacing" class="hy-input to-mono" type="text" inputmode="decimal" autocomplete="off" spellcheck="false" />
        </div>
        <div class="hy-field hy-field--plain">
          <label for="to-astl">{{ t("tools.torsion-lab.fields.astl") }}</label>
          <input id="to-astl" v-model="form.astl" class="hy-input to-mono" type="text" inputmode="decimal" autocomplete="off" spellcheck="false" />
        </div>
        <div class="hy-field hy-field--plain">
          <label for="to-torque">{{ t("tools.torsion-lab.fields.torque") }}</label>
          <input id="to-torque" v-model="form.torque" class="hy-input to-mono" type="text" inputmode="decimal" autocomplete="off" spellcheck="false" />
        </div>
        <div class="hy-field hy-field--plain">
          <label for="to-shear-in">{{ t("tools.torsion-lab.fields.shear") }}</label>
          <input id="to-shear-in" v-model="form.shear" class="hy-input to-mono" type="text" inputmode="decimal" autocomplete="off" spellcheck="false" />
        </div>
      </div>

      <p v-if="view.error" id="to-error" class="hy-error" role="alert">{{ view.error }}</p>

      <template v-else-if="view.result && section">
        <div class="to-layout">
          <div class="to-main">
            <span class="to-sub">{{ t("tools.torsion-lab.labels.chartSection") }}</span>
            <svg id="to-svg-section" class="to-svg" :viewBox="`0 0 ${PW} ${PH}`" role="img" :aria-label="t('tools.torsion-lab.labels.chartSection')">
              <defs>
                <marker id="to-arrow" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="5" markerHeight="5" orient="auto-start-reverse">
                  <path d="M 0 1 L 9 5 L 0 9 z" fill="#0f766e" />
                </marker>
              </defs>
              <rect id="to-outer-rect" :x="section.ox" :y="section.oy" :width="section.w" :height="section.ht" class="to-concrete" />
              <rect id="to-core-rect" :x="section.cox" :y="section.coy" :width="section.cw" :height="section.ch" class="to-core" />
              <rect id="to-stirrup-rect" :x="section.cox - 4" :y="section.coy - 4" :width="section.cw + 8" :height="section.ch + 8" class="to-stirrup" />
              <g id="to-long-dots">
                <circle v-for="(pt, i) in section.pts" :key="`tol${i}`" :cx="pt.x" :cy="pt.y" r="3.2" class="to-long" />
              </g>
              <g id="to-flow-arrows" class="to-flow">
                <line :x1="section.cox + 10" :y1="section.coy - 12" :x2="section.cox + section.cw - 10" :y2="section.coy - 12" />
                <line :x1="section.cox + section.cw + 12" :y1="section.coy + 10" :x2="section.cox + section.cw + 12" :y2="section.coy + section.ch - 10" />
                <line :x1="section.cox + section.cw - 10" :y1="section.coy + section.ch + 12" :x2="section.cox + 10" :y2="section.coy + section.ch + 12" />
                <line :x1="section.cox - 12" :y1="section.coy + section.ch - 10" :x2="section.cox - 12" :y2="section.coy + 10" />
              </g>
              <text :x="section.labelX" :y="section.labelY" text-anchor="middle" class="to-tick">{{ t("tools.torsion-lab.labels.chartSection") }}</text>
            </svg>
            <div class="to-legend">
              <span><i class="to-swatch to-sw-core"></i>{{ t("tools.torsion-lab.labels.legendCore") }}</span>
              <span><i class="to-swatch to-sw-stirrup"></i>{{ t("tools.torsion-lab.labels.legendStirrup") }}</span>
              <span><i class="to-swatch to-sw-long"></i>{{ t("tools.torsion-lab.labels.legendLong") }}</span>
              <span><i class="to-swatch to-sw-flow"></i>{{ t("tools.torsion-lab.labels.legendFlow") }}</span>
            </div>
            <p class="hy-note">{{ t("tools.torsion-lab.notes.method") }}</p>
          </div>

          <div class="to-side">
            <h3 class="to-sub">{{ t("tools.torsion-lab.labels.groupGeom") }}</h3>
            <dl class="hy-kv to-kv">
              <dt>{{ t("tools.torsion-lab.labels.wt") }}</dt>
              <dd><span id="to-wt" class="hy-code">{{ fmtSci(view.result.wtMm3) }} mm³</span></dd>
              <dt>{{ t("tools.torsion-lab.labels.acor") }}</dt>
              <dd><span id="to-acor" class="hy-code">{{ fmt(view.result.acorMm2, 1) }} mm²</span></dd>
              <dt>{{ t("tools.torsion-lab.labels.ucor") }}</dt>
              <dd><span id="to-ucor" class="hy-code">{{ fmt(view.result.ucorMm, 1) }} mm</span></dd>
              <dt>{{ t("tools.torsion-lab.labels.zeta") }}</dt>
              <dd><span id="to-zeta" class="hy-code">{{ fmt(view.result.zeta, 4) }}</span></dd>
              <dt>{{ t("tools.torsion-lab.labels.zetaEff") }}</dt>
              <dd><span id="to-zetaeff" class="hy-code">{{ fmt(view.result.zetaEff, 4) }}</span></dd>
              <dt>{{ t("tools.torsion-lab.labels.betaT") }}</dt>
              <dd><span id="to-betat" class="hy-code">{{ view.result.betaT === null ? "—" : fmt(view.result.betaT, 4) }}</span></dd>
            </dl>

            <h3 class="to-sub">{{ t("tools.torsion-lab.labels.groupTorsion") }}</h3>
            <dl class="hy-kv to-kv">
              <dt>{{ t("tools.torsion-lab.labels.tCr") }}</dt>
              <dd><span id="to-tcr" class="hy-code">{{ fmt(view.result.tCrKnm, 3) }} kN·m</span></dd>
              <dt>{{ t("tools.torsion-lab.labels.tConcrete") }}</dt>
              <dd><span id="to-tc" class="hy-code">{{ fmt(view.result.tConcreteKnm, 3) }} kN·m</span></dd>
              <dt>{{ t("tools.torsion-lab.labels.tSteel") }}</dt>
              <dd><span id="to-ts" class="hy-code">{{ fmt(view.result.tSteelKnm, 3) }} kN·m</span></dd>
              <dt>{{ t("tools.torsion-lab.labels.tCapacity") }}</dt>
              <dd><span id="to-tcap" class="hy-code">{{ fmt(view.result.tCapacityKnm, 3) }} kN·m</span></dd>
              <dt>{{ t("tools.torsion-lab.labels.tLimit") }}</dt>
              <dd><span id="to-tlim" class="hy-code">{{ fmt(view.result.tLimitKnm, 3) }} kN·m</span></dd>
              <dt>{{ t("tools.torsion-lab.labels.tUtil") }}</dt>
              <dd><span id="to-tutil" class="hy-code">{{ fmt(view.result.tUtil, 4) }}</span></dd>
            </dl>

            <template v-if="view.result.mode === 'shearTorsion'">
              <h3 class="to-sub">{{ t("tools.torsion-lab.labels.groupShear") }}</h3>
              <dl class="hy-kv to-kv">
                <dt>{{ t("tools.torsion-lab.labels.vConcrete") }}</dt>
                <dd><span id="to-vc" class="hy-code">{{ fmt(view.result.vConcreteKn, 3) }} kN</span></dd>
                <dt>{{ t("tools.torsion-lab.labels.vSteel") }}</dt>
                <dd><span id="to-vs" class="hy-code">{{ fmt(view.result.vSteelKn, 3) }} kN</span></dd>
                <dt>{{ t("tools.torsion-lab.labels.vCapacity") }}</dt>
                <dd><span id="to-vcap" class="hy-code">{{ fmt(view.result.vCapacityKn, 3) }} kN</span></dd>
                <dt>{{ t("tools.torsion-lab.labels.vLimit") }}</dt>
                <dd><span id="to-vlim" class="hy-code">{{ fmt(view.result.vLimitKn, 3) }} kN</span></dd>
                <dt>{{ t("tools.torsion-lab.labels.vUtil") }}</dt>
                <dd><span id="to-vutil" class="hy-code">{{ fmt(view.result.vUtil, 4) }}</span></dd>
              </dl>
            </template>

            <h3 class="to-sub">{{ t("tools.torsion-lab.labels.groupCheck") }}</h3>
            <dl class="hy-kv to-kv">
              <dt>{{ t("tools.torsion-lab.labels.util") }}</dt>
              <dd><span id="to-util" class="hy-code">{{ fmt(view.result.util, 4) }}</span></dd>
              <dt>{{ t("tools.torsion-lab.labels.controlling") }}</dt>
              <dd><span id="to-ctrl" class="hy-code">{{ t(view.result.controlling === "torsion" ? "tools.torsion-lab.labels.ctrlTorsion" : "tools.torsion-lab.labels.ctrlShear") }}</span></dd>
              <dt>{{ t("tools.torsion-lab.labels.rhoSv") }}</dt>
              <dd><span id="to-rhosv" class="hy-code">{{ fmtSci(view.result.rhoSv) }}</span></dd>
              <dt>{{ t("tools.torsion-lab.labels.rhoSvMin") }}</dt>
              <dd><span id="to-rhosvmin" class="hy-code">{{ fmtSci(view.result.rhoSvMin) }}</span></dd>
              <dt>{{ t("tools.torsion-lab.labels.rhoTl") }}</dt>
              <dd><span id="to-rhotl" class="hy-code">{{ fmtSci(view.result.rhoTl) }}</span></dd>
              <dt>{{ t("tools.torsion-lab.labels.rhoTlMin") }}</dt>
              <dd><span id="to-rhotlmin" class="hy-code">{{ fmtSci(view.result.rhoTlMin) }}</span></dd>
              <dt>{{ t("tools.torsion-lab.labels.rebarOk") }}</dt>
              <dd><span id="to-rebarok" class="hy-code">{{ t(view.result.rebarOk ? "tools.torsion-lab.labels.yes" : "tools.torsion-lab.labels.no") }}</span></dd>
              <dt>{{ t("tools.torsion-lab.labels.sectionOk") }}</dt>
              <dd><span id="to-sectionok" class="hy-code">{{ t(view.result.sectionOk ? "tools.torsion-lab.labels.yes" : "tools.torsion-lab.labels.no") }}</span></dd>
              <dt>{{ t("tools.torsion-lab.labels.verdict") }}</dt>
              <dd><span id="to-verdict" class="hy-code" :class="view.result.pass ? 'to-ok' : 'to-bad'">{{ t(view.result.pass ? "tools.torsion-lab.labels.pass" : "tools.torsion-lab.labels.fail") }}</span></dd>
            </dl>
            <p class="hy-note">{{ t("tools.torsion-lab.notes.readout") }}</p>
          </div>
        </div>
      </template>
    </section>
  </div>
</template>

<style scoped>
.to-mono { font-family: var(--hy-mono); }
.to-layout { display: flex; flex-wrap: wrap; gap: 18px; align-items: flex-start; }
.to-main { flex: 1 1 380px; min-width: 270px; }
.to-side { flex: 0 0 268px; min-width: 230px; }
.to-sub { font-size: 14px; font-weight: 600; display: block; margin: 10px 0 4px; }
.to-svg { width: 100%; max-width: 450px; height: auto; border: 1px solid var(--hy-border); border-radius: 10px; background: var(--hy-surface-2); display: block; }
.to-concrete { fill: var(--hy-surface); stroke: #64748b; stroke-width: 1.6; }
.to-core { fill: #fff7ed; stroke: #f97316; stroke-width: 1.3; stroke-dasharray: 5 4; }
.to-stirrup { fill: none; stroke: #2563eb; stroke-width: 1.8; }
.to-long { fill: #dc2626; stroke: #ffffff; stroke-width: 0.8; }
.to-flow line { stroke: #0f766e; stroke-width: 1.6; marker-end: url(#to-arrow); }
.to-tick { font-size: 10px; fill: var(--hy-muted); }
.to-kv { min-width: 0; margin: 0 0 8px; }
.to-kv dt { font-size: 12.5px; }
.to-kv dd { font-size: 13px; }
.to-kv dt, .to-kv dd { white-space: nowrap; }
.to-ok { color: #047857; }
.to-bad { color: #dc2626; }
.to-legend { display: flex; flex-wrap: wrap; gap: 8px 14px; margin-top: 6px; font-size: 11.5px; color: var(--hy-muted); }
.to-legend span { display: inline-flex; align-items: center; gap: 5px; }
.to-swatch { display: inline-block; width: 12px; height: 10px; border-radius: 2px; }
.to-sw-core { background: #fff7ed; border: 1px dashed #f97316; }
.to-sw-stirrup { border: 2px solid #2563eb; }
.to-sw-long { background: #dc2626; border-radius: 50%; width: 9px; height: 9px; }
.to-sw-flow { background: #0f766e; height: 3px; }
</style>
