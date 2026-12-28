<script setup lang="ts">
import { computed, ref } from "vue";
import { useI18n } from "vue-i18n";
import { solveBiElliptic, type BiEllipticInput, type BiEllipticResult } from "@haoyang/science-tools";

const { t } = useI18n();

interface BiForm {
  mu: string;
  r1: string;
  r2: string;
  rb: string;
}

type FieldKey = keyof BiForm;
const KEYS: FieldKey[] = ["mu", "r1", "r2", "rb"];

interface BiPreset {
  key: "hohmannGeo" | "geoBi80k" | "geoBi200k" | "moonBi500k" | "marsBi";
  data: BiForm;
}

const PRESETS: BiPreset[] = [
  { key: "hohmannGeo", data: { mu: "398600", r1: "6771", r2: "42164", rb: "42164" } },
  { key: "geoBi80k", data: { mu: "398600", r1: "6771", r2: "42164", rb: "80000" } },
  { key: "geoBi200k", data: { mu: "398600", r1: "6771", r2: "42164", rb: "200000" } },
  { key: "moonBi500k", data: { mu: "398600", r1: "6771", r2: "384400", rb: "500000" } },
  { key: "marsBi", data: { mu: "42828", r1: "3596", r2: "20480", rb: "50000" } },
];

const form = ref<BiForm>({ ...PRESETS[0]!.data });

function applyPreset(p: BiPreset): void {
  form.value = { ...p.data };
}

const activePreset = computed(() => PRESETS.find((p) => KEYS.every((k) => form.value[k].trim() === p.data[k]))?.key ?? "");

function readNumber(text: string): number | null {
  const v = text.trim();
  if (!v) return null;
  const n = Number(v);
  return Number.isFinite(n) ? n : null;
}

function fmt(value: number | null, digits = 4): string {
  if (value === null || !Number.isFinite(value)) return "—";
  const fixed = value.toFixed(digits);
  return fixed.startsWith("-0.") && Number(fixed) === 0 ? (0).toFixed(digits) : fixed;
}

const view = computed<{ result: BiEllipticResult | null; error: string }>(() => {
  const nums = KEYS.map((k) => readNumber(form.value[k]));
  if (nums.some((v) => v === null)) return { result: null, error: t("tools.bielliptic-lab.invalid") };
  const [mu, r1, r2, rb] = nums as number[];
  try {
    const input: BiEllipticInput = { muKm3S2: mu!, r1Km: r1!, r2Km: r2!, rbKm: rb! };
    return { result: solveBiElliptic(input), error: "" };
  } catch {
    return { result: null, error: t("tools.bielliptic-lab.invalid") };
  }
});

const CX = 180;
const CY = 156;
const R0 = 20;
const R1 = 130;

const orbit = computed(() => {
  const r = view.value.result;
  if (!r) return null;
  const rmin = Math.min(r.input.r1Km, r.input.r2Km);
  const rmax = Math.max(r.input.rbKm, Math.max(r.input.r1Km, r.input.r2Km));
  if (!(rmax > rmin)) return null;
  const lmin = Math.log(rmin);
  const lmax = Math.log(rmax);
  const sOf = (radius: number): number => R0 + ((Math.log(radius) - lmin) / (lmax - lmin)) * (R1 - R0);
  const ellipsePath = (peri: number, apo: number): string => {
    const a = (peri + apo) / 2;
    const e = (apo - peri) / (apo + peri);
    const p = a * (1 - e * e);
    const pts: string[] = [];
    for (let i = 0; i <= 120; i += 1) {
      const th = (2 * Math.PI * i) / 120;
      const rr = p / (1 + e * Math.cos(th));
      const sr = sOf(rr);
      const x = CX + sr * Math.cos(th);
      const y = CY - sr * Math.sin(th);
      pts.push(`${i === 0 ? "M" : "L"}${x.toFixed(2)},${y.toFixed(2)}`);
    }
    return `${pts.join(" ")} Z`;
  };
  const circlePath = (radius: number): string => {
    const sr = sOf(radius);
    const pts: string[] = [];
    for (let i = 0; i <= 96; i += 1) {
      const th = (2 * Math.PI * i) / 96;
      pts.push(`${i === 0 ? "M" : "L"}${(CX + sr * Math.cos(th)).toFixed(2)},${(CY - sr * Math.sin(th)).toFixed(2)}`);
    }
    return `${pts.join(" ")} Z`;
  };
  const rb = r.input.rbKm;
  return {
    r1Path: circlePath(r.input.r1Km),
    r2Path: circlePath(r.input.r2Km),
    e1Path: rb > r.input.r1Km * (1 + 1e-9) ? ellipsePath(r.input.r1Km, rb) : null,
    e2Path: rb > r.input.r2Km * (1 + 1e-9) ? ellipsePath(r.input.r2Km, rb) : null,
    b1: { x: CX + sOf(r.input.r1Km), y: CY },
    b2: { x: CX - sOf(rb), y: CY },
    b3: { x: CX + sOf(r.input.r2Km), y: CY },
    rminPx: R0,
    rmaxPx: R1,
  };
});
</script>

<template>
  <div class="tool-stack">
    <section class="hy-panel">
      <div class="hy-panel__head">
        <h2>{{ t("tools.bielliptic-lab.name") }}</h2>
        <div class="hy-chips">
          <button
            v-for="preset in PRESETS"
            :id="`bi-preset-${preset.key}`"
            :key="preset.key"
            type="button"
            class="hy-chip hy-chip--btn"
            :class="{ 'hy-chip--active': activePreset === preset.key }"
            @click="applyPreset(preset)"
          >
            {{ t(`tools.bielliptic-lab.presets.${preset.key}`) }}
          </button>
        </div>
      </div>
      <p class="hy-note">{{ t("tools.bielliptic-lab.hint") }}</p>

      <div class="hy-form-row">
        <div class="hy-field hy-field--plain">
          <label for="bi-mu">{{ t("tools.bielliptic-lab.fields.mu") }}</label>
          <input id="bi-mu" v-model="form.mu" class="hy-input bi-mono" type="text" inputmode="decimal" autocomplete="off" spellcheck="false" />
        </div>
        <div class="hy-field hy-field--plain">
          <label for="bi-r1">{{ t("tools.bielliptic-lab.fields.r1") }}</label>
          <input id="bi-r1" v-model="form.r1" class="hy-input bi-mono" type="text" inputmode="decimal" autocomplete="off" spellcheck="false" />
        </div>
        <div class="hy-field hy-field--plain">
          <label for="bi-r2">{{ t("tools.bielliptic-lab.fields.r2") }}</label>
          <input id="bi-r2" v-model="form.r2" class="hy-input bi-mono" type="text" inputmode="decimal" autocomplete="off" spellcheck="false" />
        </div>
        <div class="hy-field hy-field--plain">
          <label for="bi-rb">{{ t("tools.bielliptic-lab.fields.rb") }}</label>
          <input id="bi-rb" v-model="form.rb" class="hy-input bi-mono" type="text" inputmode="decimal" autocomplete="off" spellcheck="false" />
        </div>
      </div>

      <p v-if="view.error" id="bi-error" class="hy-error" role="alert">{{ view.error }}</p>

      <template v-else-if="view.result && orbit">
        <div class="bi-layout">
          <div class="bi-main">
            <span class="bi-sub">{{ t("tools.bielliptic-lab.labels.chartOrbit") }}</span>
            <svg id="bi-svg-orbit" class="bi-svg" viewBox="0 0 360 312" role="img" :aria-label="t('tools.bielliptic-lab.labels.chartOrbit')">
              <circle :cx="CX" :cy="CY" r="5" class="bi-body" />
              <path id="bi-path-r1" :d="orbit.r1Path" class="bi-orbit" fill="none" />
              <path id="bi-path-r2" :d="orbit.r2Path" class="bi-orbit bi-orbit--target" fill="none" />
              <path v-if="orbit.e1Path" id="bi-path-e1" :d="orbit.e1Path" class="bi-transfer" fill="none" />
              <path v-if="orbit.e2Path" id="bi-path-e2" :d="orbit.e2Path" class="bi-transfer bi-transfer--second" fill="none" />
              <circle id="bi-dot-b1" :cx="orbit.b1.x" :cy="orbit.b1.y" r="4" class="bi-burn" />
              <circle id="bi-dot-b2" :cx="orbit.b2.x" :cy="orbit.b2.y" r="4" class="bi-burn bi-burn--mid" />
              <circle id="bi-dot-b3" :cx="orbit.b3.x" :cy="orbit.b3.y" r="4" class="bi-burn" />
              <text x="180" y="302" class="bi-ax" text-anchor="middle">{{ t("tools.bielliptic-lab.labels.orbitNote") }}</text>
            </svg>
            <p class="hy-note">{{ t("tools.bielliptic-lab.notes.method") }}</p>
          </div>

          <div class="bi-side">
            <h3 class="bi-sub">{{ t("tools.bielliptic-lab.labels.groupDeltaV") }}</h3>
            <dl class="hy-kv bi-kv">
              <dt>{{ t("tools.bielliptic-lab.labels.dv1") }}</dt>
              <dd><span id="bi-dv1" class="hy-code">{{ fmt(view.result.dv1KmS, 4) }} km/s</span></dd>
              <dt>{{ t("tools.bielliptic-lab.labels.dv2") }}</dt>
              <dd><span id="bi-dv2" class="hy-code">{{ fmt(view.result.dv2KmS, 4) }} km/s</span></dd>
              <dt>{{ t("tools.bielliptic-lab.labels.dv3") }}</dt>
              <dd><span id="bi-dv3" class="hy-code">{{ fmt(view.result.dv3KmS, 4) }} km/s</span></dd>
              <dt>{{ t("tools.bielliptic-lab.labels.total") }}</dt>
              <dd><span id="bi-total" class="hy-code">{{ fmt(view.result.totalDvKmS, 4) }} km/s</span></dd>
              <dt>{{ t("tools.bielliptic-lab.labels.hohmann") }}</dt>
              <dd><span id="bi-hoh" class="hy-code">{{ fmt(view.result.hohmannDvKmS, 4) }} km/s</span></dd>
              <dt>{{ t("tools.bielliptic-lab.labels.savings") }}</dt>
              <dd><span id="bi-sav" class="hy-code">{{ fmt(view.result.savingsKmS, 4) }} km/s</span></dd>
              <dt>{{ t("tools.bielliptic-lab.labels.savingsPct") }}</dt>
              <dd><span id="bi-pct" class="hy-code">{{ fmt(view.result.savingsPct, 3) }} %</span></dd>
              <dt>{{ t("tools.bielliptic-lab.labels.verdict") }}</dt>
              <dd>
                <span id="bi-better" class="hy-code" :class="view.result.betterThanHohmann ? 'bi-ok' : 'bi-bad'">{{ t(view.result.betterThanHohmann ? "tools.bielliptic-lab.labels.better" : "tools.bielliptic-lab.labels.worse") }}</span>
              </dd>
            </dl>
            <h3 class="bi-sub">{{ t("tools.bielliptic-lab.labels.groupOrbit") }}</h3>
            <dl class="hy-kv bi-kv">
              <dt>{{ t("tools.bielliptic-lab.labels.a1") }}</dt>
              <dd><span id="bi-a1" class="hy-code">{{ fmt(view.result.a1Km, 1) }} km</span></dd>
              <dt>{{ t("tools.bielliptic-lab.labels.a2") }}</dt>
              <dd><span id="bi-a2" class="hy-code">{{ fmt(view.result.a2Km, 1) }} km</span></dd>
              <dt>{{ t("tools.bielliptic-lab.labels.e1") }}</dt>
              <dd><span id="bi-e1" class="hy-code">{{ fmt(view.result.e1, 4) }}</span></dd>
              <dt>{{ t("tools.bielliptic-lab.labels.e2") }}</dt>
              <dd><span id="bi-e2" class="hy-code">{{ fmt(view.result.e2, 4) }}</span></dd>
              <dt>{{ t("tools.bielliptic-lab.labels.vc1") }}</dt>
              <dd><span id="bi-vc1" class="hy-code">{{ fmt(view.result.vc1KmS, 4) }} km/s</span></dd>
              <dt>{{ t("tools.bielliptic-lab.labels.vc2") }}</dt>
              <dd><span id="bi-vc2" class="hy-code">{{ fmt(view.result.vc2KmS, 4) }} km/s</span></dd>
              <dt>{{ t("tools.bielliptic-lab.labels.days") }}</dt>
              <dd><span id="bi-days" class="hy-code">{{ fmt(view.result.transferTimeDays, 2) }} d</span></dd>
              <dt>{{ t("tools.bielliptic-lab.labels.ratio") }}</dt>
              <dd><span id="bi-ratio" class="hy-code">{{ fmt(view.result.rbRatio, 3) }}</span></dd>
            </dl>
            <p class="hy-note">{{ t("tools.bielliptic-lab.notes.readout") }}</p>
          </div>
        </div>
      </template>
    </section>
  </div>
</template>

<style scoped>
.bi-mono {
  font-family: var(--hy-mono);
}
.bi-layout {
  display: flex;
  flex-wrap: wrap;
  gap: 18px;
  align-items: flex-start;
}
.bi-main {
  flex: 1 1 360px;
  min-width: 270px;
}
.bi-side {
  flex: 0 0 252px;
  min-width: 214px;
}
.bi-sub {
  font-size: 14px;
  font-weight: 600;
  display: block;
  margin: 10px 0 4px;
}
.bi-svg {
  width: 100%;
  max-width: 420px;
  height: auto;
  border: 1px solid var(--hy-border);
  border-radius: 10px;
  background: var(--hy-surface-2);
  display: block;
}
.bi-body {
  fill: #f59e0b;
  stroke: #b45309;
  stroke-width: 1;
}
.bi-orbit {
  stroke: #2563eb;
  stroke-width: 1.8;
}
.bi-orbit--target {
  stroke: #0f766e;
  stroke-dasharray: 4 3;
}
.bi-transfer {
  stroke: #f97316;
  stroke-width: 1.8;
  stroke-dasharray: 6 3;
}
.bi-transfer--second {
  stroke: #9333ea;
}
.bi-burn {
  fill: #dc2626;
  stroke: #ffffff;
  stroke-width: 1;
}
.bi-burn--mid {
  fill: #f97316;
}
.bi-ax {
  font-size: 10px;
  fill: var(--hy-muted);
}
.bi-kv {
  min-width: 0;
  margin: 0 0 8px;
}
.bi-kv dt {
  font-size: 12.5px;
}
.bi-kv dd {
  font-size: 13px;
}
.bi-kv dt,
.bi-kv dd {
  white-space: nowrap;
}
.bi-ok {
  color: #047857;
}
.bi-bad {
  color: #b91c1c;
}
</style>
