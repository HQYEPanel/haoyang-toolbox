<script setup lang="ts">
import { computed, ref } from "vue";
import { useI18n } from "vue-i18n";
import { solvePunch, type ColumnPosition, type PunchInput, type PunchMode, type PunchResult } from "@haoyang/science-tools";

const { t } = useI18n();

interface PuForm {
  mode: PunchMode;
  c1: string;
  c2: string;
  colType: ColumnPosition;
  slab: string;
  h0: string;
  ft: string;
  load: string;
  b: string;
  h: string;
  fc: string;
  shear: string;
  conc: boolean;
  lambda: string;
  legs: string;
  asv: string;
  spacing: string;
  fyv: string;
}

const BASE: PuForm = {
  mode: "punching",
  c1: "500",
  c2: "500",
  colType: "middle",
  slab: "200",
  h0: "180",
  ft: "1.43",
  load: "380",
  b: "250",
  h: "500",
  fc: "14.3",
  shear: "180",
  conc: false,
  lambda: "2",
  legs: "2",
  asv: "50.3",
  spacing: "150",
  fyv: "270",
};

interface PuPreset {
  key: "punchMiddle" | "punchEdge" | "punchCorner" | "beamGeneral" | "beamConc" | "beamOver";
  data: Partial<PuForm>;
}

const PRESETS: PuPreset[] = [
  { key: "punchMiddle", data: {} },
  { key: "punchEdge", data: { mode: "punching", c1: "600", c2: "400", colType: "edge", slab: "220", h0: "200", ft: "1.57", load: "560" } },
  { key: "punchCorner", data: { mode: "punching", c1: "800", c2: "400", colType: "corner", slab: "220", h0: "200", ft: "1.43", load: "600" } },
  { key: "beamGeneral", data: { mode: "beam", b: "250", h: "500", h0: "460", fc: "14.3", ft: "1.43", shear: "180", conc: false, lambda: "2", legs: "2", asv: "50.3", spacing: "150", fyv: "270" } },
  { key: "beamConc", data: { mode: "beam", b: "250", h: "500", h0: "460", fc: "14.3", ft: "1.43", shear: "160", conc: true, lambda: "2", legs: "2", asv: "50.3", spacing: "150", fyv: "270" } },
  { key: "beamOver", data: { mode: "beam", b: "250", h: "500", h0: "460", fc: "14.3", ft: "1.43", shear: "260", conc: false, lambda: "2", legs: "2", asv: "50.3", spacing: "200", fyv: "270" } },
];

const form = ref<PuForm>({ ...BASE });

function applyPreset(p: PuPreset): void {
  // 回到基准值后覆盖预设字段，避免旧模式残留影响隐藏字段
  const mode = p.data.mode ?? "punching";
  const base = mode === "beam" ? { ...BASE, mode: "beam" as PunchMode } : { ...BASE };
  form.value = { ...base, ...p.data };
}

const activePreset = computed(() => {
  const f = form.value;
  const hit = PRESETS.find((p) => {
    const merged: PuForm = { ...BASE, ...p.data };
    return (
      merged.mode === f.mode &&
      merged.c1 === f.c1 &&
      merged.c2 === f.c2 &&
      merged.colType === f.colType &&
      merged.slab === f.slab &&
      merged.h0 === f.h0 &&
      merged.ft === f.ft &&
      merged.load === f.load &&
      merged.b === f.b &&
      merged.h === f.h &&
      merged.fc === f.fc &&
      merged.shear === f.shear &&
      merged.conc === f.conc &&
      merged.lambda === f.lambda &&
      merged.legs === f.legs &&
      merged.asv === f.asv &&
      merged.spacing === f.spacing &&
      merged.fyv === f.fyv
    );
  });
  return hit?.key ?? "";
});

function readNumber(text: string): number | null {
  const v = String(text).trim();
  if (!v) return null;
  const n = Number(v);
  return Number.isFinite(n) ? n : null;
}

function fmt(value: number | null, digits = 3): string {
  if (value === null || !Number.isFinite(value)) return "—";
  const fixed = value.toFixed(digits);
  return fixed.startsWith("-0.") && Number(fixed) === 0 ? (0).toFixed(digits) : fixed;
}

const NUM_KEYS = ["c1", "c2", "slab", "h0", "ft", "load", "b", "h", "fc", "shear", "lambda", "legs", "asv", "spacing", "fyv"] as const;
type NumKey = (typeof NUM_KEYS)[number];

const view = computed<{ result: PunchResult | null; error: string }>(() => {
  const parsed: Partial<Record<NumKey, number>> = {};
  for (const key of NUM_KEYS) {
    const n = readNumber(form.value[key]);
    if (n === null) return { result: null, error: t("tools.punching-lab.invalid") };
    parsed[key] = n;
  }
  try {
    const input: PunchInput = {
      mode: form.value.mode,
      colC1Mm: parsed.c1!,
      colC2Mm: parsed.c2!,
      colType: form.value.colType,
      slabThicknessMm: parsed.slab!,
      effectiveDepthMm: parsed.h0!,
      ftMpa: parsed.ft!,
      loadKn: parsed.load!,
      beamWidthMm: parsed.b!,
      beamHeightMm: parsed.h!,
      fcMpa: parsed.fc!,
      shearKn: parsed.shear!,
      concentrated: form.value.conc,
      shearSpanRatio: parsed.lambda!,
      stirrupLegs: parsed.legs!,
      stirrupAreaMm2: parsed.asv!,
      stirrupSpacingMm: parsed.spacing!,
      fyvMpa: parsed.fyv!,
    };
    return { result: solvePunch(input), error: "" };
  } catch {
    return { result: null, error: t("tools.punching-lab.invalid") };
  }
});

const punchGeom = computed(() => {
  const r = view.value.result;
  if (!r || r.mode !== "punching") return null;
  const f = form.value;
  const c1 = Number(f.c1);
  const c2 = Number(f.c2);
  const h0 = Number(f.h0);
  const maxSpan = Math.max(c1, c2) + h0;
  const s = 170 / maxSpan;
  const cx = 160;
  const cy = 116;
  return {
    colX: cx - (c1 * s) / 2,
    colY: cy - (c2 * s) / 2,
    colW: c1 * s,
    colH: c2 * s,
    perX: cx - ((c1 + h0) * s) / 2,
    perY: cy - ((c2 + h0) * s) / 2,
    perW: (c1 + h0) * s,
    perH: (c2 + h0) * s,
  };
});

const beamGeom = computed(() => {
  const r = view.value.result;
  if (!r || r.mode !== "beam") return null;
  const concentrated = form.value.conc;
  const stirrups = Array.from({ length: 9 }, (_, i) => 48 + i * 28);
  const loads = concentrated
    ? [{ x: 100 }, { x: 160 }, { x: 220 }]
    : [64, 112, 160, 208, 256].map((x) => ({ x }));
  return { stirrups, loads, concentrated };
});
</script>

<template>
  <div class="tool-stack">
    <section class="hy-panel">
      <div class="hy-panel__head">
        <h2>{{ t("tools.punching-lab.name") }}</h2>
        <div class="hy-chips">
          <button
            v-for="preset in PRESETS"
            :id="`pu-preset-${preset.key}`"
            :key="preset.key"
            type="button"
            class="hy-chip hy-chip--btn"
            :class="{ 'hy-chip--active': activePreset === preset.key }"
            @click="applyPreset(preset)"
          >
            {{ t(`tools.punching-lab.presets.${preset.key}`) }}
          </button>
        </div>
      </div>
      <p class="hy-note">{{ t("tools.punching-lab.hint") }}</p>

      <template v-if="form.mode === 'punching'">
        <div class="hy-form-row">
          <div class="hy-field hy-field--plain">
            <label for="pu-c1">{{ t("tools.punching-lab.fields.c1") }}</label>
            <input id="pu-c1" v-model="form.c1" class="hy-input pu-mono" type="text" inputmode="decimal" autocomplete="off" spellcheck="false" />
          </div>
          <div class="hy-field hy-field--plain">
            <label for="pu-c2">{{ t("tools.punching-lab.fields.c2") }}</label>
            <input id="pu-c2" v-model="form.c2" class="hy-input pu-mono" type="text" inputmode="decimal" autocomplete="off" spellcheck="false" />
          </div>
          <div class="hy-field hy-field--plain">
            <label for="pu-type">{{ t("tools.punching-lab.fields.colType") }}</label>
            <select id="pu-type" v-model="form.colType" class="hy-input pu-mono">
              <option value="middle">{{ t("tools.punching-lab.labels.colMiddle") }}</option>
              <option value="edge">{{ t("tools.punching-lab.labels.colEdge") }}</option>
              <option value="corner">{{ t("tools.punching-lab.labels.colCorner") }}</option>
            </select>
          </div>
          <div class="hy-field hy-field--plain">
            <label for="pu-slab">{{ t("tools.punching-lab.fields.slab") }}</label>
            <input id="pu-slab" v-model="form.slab" class="hy-input pu-mono" type="text" inputmode="decimal" autocomplete="off" spellcheck="false" />
          </div>
          <div class="hy-field hy-field--plain">
            <label for="pu-h0">{{ t("tools.punching-lab.fields.h0Punch") }}</label>
            <input id="pu-h0" v-model="form.h0" class="hy-input pu-mono" type="text" inputmode="decimal" autocomplete="off" spellcheck="false" />
          </div>
          <div class="hy-field hy-field--plain">
            <label for="pu-ft">{{ t("tools.punching-lab.fields.ft") }}</label>
            <input id="pu-ft" v-model="form.ft" class="hy-input pu-mono" type="text" inputmode="decimal" autocomplete="off" spellcheck="false" />
          </div>
          <div class="hy-field hy-field--plain">
            <label for="pu-load">{{ t("tools.punching-lab.fields.load") }}</label>
            <input id="pu-load" v-model="form.load" class="hy-input pu-mono" type="text" inputmode="decimal" autocomplete="off" spellcheck="false" />
          </div>
        </div>
      </template>
      <template v-else>
        <div class="hy-form-row">
          <div class="hy-field hy-field--plain">
            <label for="pu-b">{{ t("tools.punching-lab.fields.b") }}</label>
            <input id="pu-b" v-model="form.b" class="hy-input pu-mono" type="text" inputmode="decimal" autocomplete="off" spellcheck="false" />
          </div>
          <div class="hy-field hy-field--plain">
            <label for="pu-h">{{ t("tools.punching-lab.fields.h") }}</label>
            <input id="pu-h" v-model="form.h" class="hy-input pu-mono" type="text" inputmode="decimal" autocomplete="off" spellcheck="false" />
          </div>
          <div class="hy-field hy-field--plain">
            <label for="pu-h0">{{ t("tools.punching-lab.fields.h0Beam") }}</label>
            <input id="pu-h0" v-model="form.h0" class="hy-input pu-mono" type="text" inputmode="decimal" autocomplete="off" spellcheck="false" />
          </div>
          <div class="hy-field hy-field--plain">
            <label for="pu-fc">{{ t("tools.punching-lab.fields.fc") }}</label>
            <input id="pu-fc" v-model="form.fc" class="hy-input pu-mono" type="text" inputmode="decimal" autocomplete="off" spellcheck="false" />
          </div>
          <div class="hy-field hy-field--plain">
            <label for="pu-ft">{{ t("tools.punching-lab.fields.ft") }}</label>
            <input id="pu-ft" v-model="form.ft" class="hy-input pu-mono" type="text" inputmode="decimal" autocomplete="off" spellcheck="false" />
          </div>
          <div class="hy-field hy-field--plain">
            <label for="pu-v">{{ t("tools.punching-lab.fields.shear") }}</label>
            <input id="pu-v" v-model="form.shear" class="hy-input pu-mono" type="text" inputmode="decimal" autocomplete="off" spellcheck="false" />
          </div>
          <div class="hy-field hy-field--plain">
            <label for="pu-legs">{{ t("tools.punching-lab.fields.legs") }}</label>
            <input id="pu-legs" v-model="form.legs" class="hy-input pu-mono" type="text" inputmode="decimal" autocomplete="off" spellcheck="false" />
          </div>
          <div class="hy-field hy-field--plain">
            <label for="pu-asv">{{ t("tools.punching-lab.fields.asv") }}</label>
            <input id="pu-asv" v-model="form.asv" class="hy-input pu-mono" type="text" inputmode="decimal" autocomplete="off" spellcheck="false" />
          </div>
          <div class="hy-field hy-field--plain">
            <label for="pu-s">{{ t("tools.punching-lab.fields.spacing") }}</label>
            <input id="pu-s" v-model="form.spacing" class="hy-input pu-mono" type="text" inputmode="decimal" autocomplete="off" spellcheck="false" />
          </div>
          <div class="hy-field hy-field--plain">
            <label for="pu-fyv">{{ t("tools.punching-lab.fields.fyv") }}</label>
            <input id="pu-fyv" v-model="form.fyv" class="hy-input pu-mono" type="text" inputmode="decimal" autocomplete="off" spellcheck="false" />
          </div>
          <div class="hy-field hy-field--plain">
            <label for="pu-lambda">{{ t("tools.punching-lab.fields.lambda") }}</label>
            <input id="pu-lambda" v-model="form.lambda" class="hy-input pu-mono" type="text" inputmode="decimal" autocomplete="off" spellcheck="false" />
          </div>
          <label class="pu-check" for="pu-conc">
            <input id="pu-conc" v-model="form.conc" type="checkbox" />
            <span>{{ t("tools.punching-lab.fields.concentrated") }}</span>
          </label>
        </div>
      </template>

      <p v-if="view.error" id="pu-error" class="hy-error" role="alert">{{ view.error }}</p>

      <template v-else-if="view.result">
        <div class="pu-layout">
          <div class="pu-main">
            <span class="pu-sub">{{ t(view.result.mode === "punching" ? "tools.punching-lab.labels.chartPunch" : "tools.punching-lab.labels.chartBeam") }}</span>
            <svg
              v-if="view.result.mode === 'punching' && punchGeom"
              id="pu-svg-punch"
              class="pu-svg"
              viewBox="0 0 320 232"
              role="img"
              :aria-label="t('tools.punching-lab.labels.chartPunch')"
            >
              <rect x="18" y="18" width="284" height="196" rx="8" class="pu-slab" />
              <rect id="pu-perim-rect" :x="punchGeom.perX" :y="punchGeom.perY" :width="punchGeom.perW" :height="punchGeom.perH" class="pu-perim" />
              <rect id="pu-col-rect" :x="punchGeom.colX" :y="punchGeom.colY" :width="punchGeom.colW" :height="punchGeom.colH" class="pu-col" />
              <text :x="160" :y="punchGeom.colY - 6" class="pu-label" text-anchor="middle">{{ t("tools.punching-lab.labels.legendColumn") }}</text>
              <text :x="punchGeom.perX + punchGeom.perW / 2" :y="punchGeom.perY - 5" class="pu-label pu-label--dash" text-anchor="middle">{{ t("tools.punching-lab.labels.legendPerim") }}</text>
              <text x="160" y="224" class="pu-ax" text-anchor="middle">Um = {{ fmt(view.result.um, 0) }} mm</text>
            </svg>
            <svg
              v-else-if="beamGeom"
              id="pu-svg-beam"
              class="pu-svg"
              viewBox="0 0 320 232"
              role="img"
              :aria-label="t('tools.punching-lab.labels.chartBeam')"
            >
              <line x1="8" y1="132" x2="312" y2="132" class="pu-ground" />
              <polygon points="44,132 34,148 54,148" class="pu-support" />
              <polygon points="276,132 266,148 286,148" class="pu-support" />
              <rect x="34" y="74" width="252" height="58" rx="3" class="pu-beam" />
              <line v-for="(x, i) in beamGeom.stirrups" :key="`st${i}`" :x1="x" :y1="80" :x2="x" :y2="126" class="pu-stirrup" />
              <g v-for="(l, i) in beamGeom.loads" :key="`ld${i}`">
                <line :x1="l.x" :y1="28" :x2="l.x" :y2="68" class="pu-arrow" />
                <polygon :points="`${l.x},72 ${l.x - 4},62 ${l.x + 4},62`" class="pu-arrow-head" />
              </g>
              <text x="160" y="164" class="pu-ax" text-anchor="middle">{{ t("tools.punching-lab.labels.beamNote") }}</text>
              <text x="160" y="186" class="pu-ax" text-anchor="middle">b × h = {{ form.b }} × {{ form.h }} mm</text>
              <text x="160" y="206" class="pu-ax" text-anchor="middle">s = {{ form.spacing }} mm, {{ form.legs }} × {{ form.asv }} mm²</text>
            </svg>
            <p class="hy-note">{{ t(view.result.mode === "punching" ? "tools.punching-lab.notes.methodPunch" : "tools.punching-lab.notes.methodBeam") }}</p>
          </div>

          <div class="pu-side">
            <h3 class="pu-sub">{{ t("tools.punching-lab.labels.groupCheck") }}</h3>
            <dl class="hy-kv pu-kv">
              <dt>{{ t("tools.punching-lab.labels.capacity") }}</dt>
              <dd><span id="pu-cap" class="hy-code">{{ fmt(view.result.capacityKn, 2) }} kN</span></dd>
              <dt>{{ t("tools.punching-lab.labels.demand") }}</dt>
              <dd><span id="pu-loadout" class="hy-code">{{ fmt(view.result.loadKn, 2) }} kN</span></dd>
              <dt>{{ t("tools.punching-lab.labels.util") }}</dt>
              <dd><span id="pu-util" class="hy-code">{{ fmt(view.result.util, 3) }}</span></dd>
              <dt>{{ t("tools.punching-lab.labels.verdict") }}</dt>
              <dd>
                <span id="pu-pass" class="hy-code" :class="view.result.passes ? 'pu-ok' : 'pu-bad'">{{ t(view.result.passes ? "tools.punching-lab.labels.pass" : "tools.punching-lab.labels.fail") }}</span>
              </dd>
            </dl>

            <template v-if="view.result.mode === 'punching'">
              <h3 class="pu-sub">{{ t("tools.punching-lab.labels.groupPunch") }}</h3>
              <dl class="hy-kv pu-kv">
                <dt>{{ t("tools.punching-lab.labels.um") }}</dt>
                <dd><span id="pu-um" class="hy-code">{{ fmt(view.result.um, 0) }} mm</span></dd>
                <dt>{{ t("tools.punching-lab.labels.betaS") }}</dt>
                <dd><span id="pu-betas" class="hy-code">{{ fmt(view.result.betaS, 3) }}</span></dd>
                <dt>{{ t("tools.punching-lab.labels.alphaS") }}</dt>
                <dd><span id="pu-alphas" class="hy-code">{{ fmt(view.result.alphaS, 0) }}</span></dd>
                <dt>{{ t("tools.punching-lab.labels.eta1") }}</dt>
                <dd><span id="pu-eta1" class="hy-code">{{ fmt(view.result.eta1, 4) }}</span></dd>
                <dt>{{ t("tools.punching-lab.labels.eta2") }}</dt>
                <dd><span id="pu-eta2" class="hy-code">{{ fmt(view.result.eta2, 4) }}</span></dd>
                <dt>{{ t("tools.punching-lab.labels.eta") }}</dt>
                <dd><span id="pu-eta" class="hy-code">{{ fmt(view.result.eta, 4) }}</span></dd>
                <dt>{{ t("tools.punching-lab.labels.betaH") }}</dt>
                <dd><span id="pu-bh" class="hy-code">{{ fmt(view.result.betaH, 4) }}</span></dd>
              </dl>
            </template>
            <template v-else>
              <h3 class="pu-sub">{{ t("tools.punching-lab.labels.groupBeam") }}</h3>
              <dl class="hy-kv pu-kv">
                <dt>{{ t("tools.punching-lab.labels.alphaCv") }}</dt>
                <dd><span id="pu-acv" class="hy-code">{{ fmt(view.result.alphaCv, 4) }}</span></dd>
                <dt>{{ t("tools.punching-lab.labels.concrete") }}</dt>
                <dd><span id="pu-conc-out" class="hy-code">{{ fmt(view.result.concreteKn, 2) }} kN</span></dd>
                <dt>{{ t("tools.punching-lab.labels.stirrup") }}</dt>
                <dd><span id="pu-stir" class="hy-code">{{ fmt(view.result.stirrupKn, 2) }} kN</span></dd>
                <dt>{{ t("tools.punching-lab.labels.limit") }}</dt>
                <dd><span id="pu-limit" class="hy-code">{{ fmt(view.result.sectionLimitKn, 2) }} kN</span></dd>
                <dt>{{ t("tools.punching-lab.labels.ratio") }}</dt>
                <dd><span id="pu-ratio" class="hy-code">{{ fmt(view.result.stirrupRatio, 5) }}</span></dd>
                <dt>{{ t("tools.punching-lab.labels.minRatio") }}</dt>
                <dd><span id="pu-minratio" class="hy-code">{{ fmt(view.result.minStirrupRatio, 5) }}</span></dd>
                <dt>{{ t("tools.punching-lab.labels.ratioOk") }}</dt>
                <dd>
                  <span id="pu-ratio-ok" class="hy-code" :class="view.result.ratioOk ? 'pu-ok' : 'pu-bad'">{{ t(view.result.ratioOk ? "tools.punching-lab.labels.yes" : "tools.punching-lab.labels.no") }}</span>
                </dd>
                <dt>{{ t("tools.punching-lab.labels.secOk") }}</dt>
                <dd>
                  <span id="pu-sec-ok" class="hy-code" :class="view.result.sectionOk ? 'pu-ok' : 'pu-bad'">{{ t(view.result.sectionOk ? "tools.punching-lab.labels.yes" : "tools.punching-lab.labels.no") }}</span>
                </dd>
              </dl>
            </template>
            <p class="hy-note">{{ t("tools.punching-lab.notes.readout") }}</p>
          </div>
        </div>
      </template>
    </section>
  </div>
</template>

<style scoped>
.pu-mono {
  font-family: var(--hy-mono);
}
.pu-check {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  font-size: 13px;
  color: var(--hy-muted);
  padding: 6px 4px;
}
.pu-layout {
  display: flex;
  flex-wrap: wrap;
  gap: 18px;
  align-items: flex-start;
}
.pu-main {
  flex: 1 1 400px;
  min-width: 270px;
}
.pu-side {
  flex: 0 0 250px;
  min-width: 214px;
}
.pu-sub {
  font-size: 14px;
  font-weight: 600;
  display: block;
  margin: 10px 0 4px;
}
.pu-svg {
  width: 100%;
  max-width: 420px;
  height: auto;
  border: 1px solid var(--hy-border);
  border-radius: 10px;
  background: var(--hy-surface-2);
  display: block;
}
.pu-slab {
  fill: #e2e8f0;
  stroke: #94a3b8;
  stroke-width: 1;
}
.pu-perim {
  fill: rgba(249, 115, 22, 0.12);
  stroke: #f97316;
  stroke-width: 1.8;
  stroke-dasharray: 6 4;
}
.pu-col {
  fill: #94a3b8;
  stroke: #475569;
  stroke-width: 1.2;
}
.pu-ground {
  stroke: #64748b;
  stroke-width: 2;
}
.pu-support {
  fill: #64748b;
}
.pu-beam {
  fill: #e2e8f0;
  stroke: #475569;
  stroke-width: 1.4;
}
.pu-stirrup {
  stroke: #2563eb;
  stroke-width: 1.4;
}
.pu-arrow {
  stroke: #f97316;
  stroke-width: 1.8;
}
.pu-arrow-head {
  fill: #f97316;
}
.pu-label {
  font-size: 10px;
  fill: var(--hy-muted);
}
.pu-label--dash {
  fill: #c2410c;
}
.pu-ax {
  font-size: 10px;
  fill: var(--hy-muted);
  font-family: var(--hy-mono);
}
.pu-kv {
  min-width: 0;
  margin: 0 0 8px;
}
.pu-kv dt {
  font-size: 12.5px;
}
.pu-kv dd {
  font-size: 13px;
}
.pu-kv dt,
.pu-kv dd {
  white-space: nowrap;
}
.pu-ok {
  color: #047857;
}
.pu-bad {
  color: #b91c1c;
}
</style>
