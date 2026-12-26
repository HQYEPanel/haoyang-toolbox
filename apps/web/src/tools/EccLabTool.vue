<script setup lang="ts">
import { computed, ref } from "vue";
import { useI18n } from "vue-i18n";
import {
  ECC_MAX_PRIME,
  addFinite,
  addReal,
  curveDiscriminant,
  isOnCurveFinite,
  isOnCurveReal,
  listCurvePoints,
  mulFinite,
  pointOrder,
  type EccPoint,
} from "@haoyang/science-tools";

const { t } = useI18n();
const mode = ref<"real" | "finite">("real");

// 实数域输入
const ra = ref("-1");
const rb = ref("1");
const rpx = ref("0");
const rpy = ref("1");
const rqx = ref("1");
const rqy = ref("1");

// 有限域输入
const fp = ref("17");
const fa = ref("2");
const fb = ref("3");
const fpx = ref("2");
const fpy = ref("7");
const fqx = ref("5");
const fqy = ref("6");
const scalar = ref("3");

function readReal(text: string): number | null {
  const value = text.trim();
  if (!value) return null;
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : null;
}

function readInt(text: string): number | null {
  const value = text.trim();
  if (!/^-?\d+$/.test(value)) return null;
  return Number(value);
}

function fmt(value: number): string {
  return String(Number(value.toFixed(6)));
}

function pointText(point: EccPoint | null): string {
  return point ? `(${fmt(point.x)}, ${fmt(point.y)})` : "∞";
}

// ---- 实数域坐标映射：x∈[-3,3] → [20,420]，y∈[-3,3] → [340,20] ----
const RX = (x: number): number => 220 + (x / 3) * 200;
const RY = (y: number): number => 180 - (y / 3) * 160;

const realResult = computed(() => {
  const a = readReal(ra.value);
  const b = readReal(rb.value);
  const px = readReal(rpx.value);
  const py = readReal(rpy.value);
  const qx = readReal(rqx.value);
  const qy = readReal(rqy.value);
  const empty = {
    error: "",
    valid: false,
    P: null as EccPoint | null,
    Q: null as EccPoint | null,
    sum: null as EccPoint | null,
    double: null as EccPoint | null,
    disc: 0,
    upper: [] as string[],
    lower: [] as string[],
  };
  if ([a, b, px, py, qx, qy].some((value) => value === null)) {
    return { ...empty, error: t("tools.ecc.realError") };
  }
  const av = a as number;
  const bv = b as number;
  const P: EccPoint = { x: px as number, y: py as number };
  const Q: EccPoint = { x: qx as number, y: qy as number };
  const disc = curveDiscriminant(av, bv);
  if (disc === 0) return { ...empty, error: t("tools.ecc.singular") };
  if (!isOnCurveReal(P, av, bv) || !isOnCurveReal(Q, av, bv)) {
    return { ...empty, disc, error: t("tools.ecc.realError") };
  }
  let sum: EccPoint | null = null;
  let double: EccPoint | null = null;
  try {
    sum = addReal(P, Q, av, bv);
    double = addReal(P, P, av, bv);
  } catch {
    return { ...empty, disc, error: t("tools.ecc.realError") };
  }
  // 采样曲线上下两支（rhs = x³ + ax + b ≥ 0 处），rhs < 0 时断开路径
  const upper: string[] = [];
  const lower: string[] = [];
  let upperCurrent: string[] = [];
  let lowerCurrent: string[] = [];
  const flush = (): void => {
    if (upperCurrent.length > 1) upper.push(`M${upperCurrent.join("L")}`);
    if (lowerCurrent.length > 1) lower.push(`M${lowerCurrent.join("L")}`);
    upperCurrent = [];
    lowerCurrent = [];
  };
  const steps = 280;
  for (let i = 0; i <= steps; i += 1) {
    const x = -3 + (6 * i) / steps;
    const rhs = x * x * x + av * x + bv;
    if (rhs < -1e-12) {
      flush();
      continue;
    }
    const y = Math.sqrt(Math.max(0, rhs));
    upperCurrent.push(`${RX(x).toFixed(2)},${RY(y).toFixed(2)}`);
    lowerCurrent.push(`${RX(x).toFixed(2)},${RY(-y).toFixed(2)}`);
  }
  flush();
  return { error: "", valid: true, P, Q, sum, double, disc, upper, lower };
});

const realPoints = computed(() => {
  const data = realResult.value;
  if (!data.valid) return [] as Array<{ key: string; label: string; cx: number; cy: number; color: string }>;
  const items: Array<{ key: string; label: string; p: EccPoint; color: string }> = [
    { key: "P", label: "P", p: data.P as EccPoint, color: "#2563eb" },
    { key: "Q", label: "Q", p: data.Q as EccPoint, color: "#16a34a" },
  ];
  if (data.sum) items.push({ key: "sum", label: "P+Q", p: data.sum, color: "#dc2626" });
  if (data.double) items.push({ key: "double", label: "2P", p: data.double, color: "#d97706" });
  return items
    .filter((item) => Math.abs(item.p.x) <= 3 && Math.abs(item.p.y) <= 3)
    .map((item) => ({ key: item.key, label: item.label, cx: RX(item.p.x), cy: RY(item.p.y), color: item.color }));
});

// ---- 有限域 ----
const FINITE_COLORS = { P: "#2563eb", Q: "#16a34a", sum: "#dc2626", double: "#d97706", scalar: "#7c3aed" } as const;

const finiteResult = computed(() => {
  const empty = {
    error: "",
    valid: false,
    p: 0,
    points: [] as EccPoint[],
    P: null as EccPoint | null,
    Q: null as EccPoint | null,
    sum: null as EccPoint | null,
    double: null as EccPoint | null,
    kp: null as EccPoint | null,
    order: 0,
    count: 0,
  };
  const p = readInt(fp.value);
  const a = readInt(fa.value);
  const b = readInt(fb.value);
  const px = readInt(fpx.value);
  const py = readInt(fpy.value);
  const qx = readInt(fqx.value);
  const qy = readInt(fqy.value);
  const k = readInt(scalar.value);
  if ([p, a, b, px, py, qx, qy, k].some((value) => value === null) || (k as number) < 0) {
    return { ...empty, error: t("tools.ecc.finiteError") };
  }
  const pv = p as number;
  if (pv > ECC_MAX_PRIME) return { ...empty, error: t("tools.ecc.finiteTooLarge") };
  let points: EccPoint[];
  try {
    points = listCurvePoints(a as number, b as number, pv);
  } catch (err) {
    const code = err instanceof Error ? err.message : "";
    if (code === "singular") return { ...empty, error: t("tools.ecc.singular") };
    if (code === "toolarge") return { ...empty, error: t("tools.ecc.finiteTooLarge") };
    return { ...empty, error: t("tools.ecc.finiteError") };
  }
  const P: EccPoint = { x: px as number, y: py as number };
  const Q: EccPoint = { x: qx as number, y: qy as number };
  const inRange = (point: EccPoint): boolean =>
    point.x >= 0 && point.x < pv && point.y >= 0 && point.y < pv;
  if (!inRange(P) || !inRange(Q) || !isOnCurveFinite(P, a as number, b as number, pv) || !isOnCurveFinite(Q, a as number, b as number, pv)) {
    return { ...empty, error: t("tools.ecc.finiteError") };
  }
  const av = a as number;
  const bv = b as number;
  const sum = addFinite(P, Q, av, bv, pv);
  const double = addFinite(P, P, av, bv, pv);
  const kp = mulFinite(k as number, P, av, bv, pv);
  const order = pointOrder(P, av, bv, pv);
  return { error: "", valid: true, p: pv, points, P, Q, sum, double, kp, order, count: points.length + 1 };
});

// 有限域网格绘制：0..p−1 → 30..370（400×400）
const FSIZE = 400;
const FPAD = 30;
const finitePlot = computed(() => {
  const data = finiteResult.value;
  if (!data.valid) return { dots: [] as Array<{ cx: number; cy: number }>, marks: [] as Array<{ key: string; label: string; cx: number; cy: number; color: string }>, step: 0 };
  const p = data.p;
  const step = (FSIZE - FPAD * 2) / Math.max(1, p - 1);
  const mx = (x: number): number => FPAD + x * step;
  const my = (y: number): number => FSIZE - FPAD - y * step;
  const dots = data.points.map((point) => ({ cx: mx(point.x), cy: my(point.y) }));
  const items: Array<{ key: string; label: string; point: EccPoint | null; color: string }> = [
    { key: "P", label: "P", point: data.P, color: FINITE_COLORS.P },
    { key: "Q", label: "Q", point: data.Q, color: FINITE_COLORS.Q },
    { key: "sum", label: "P+Q", point: data.sum, color: FINITE_COLORS.sum },
    { key: "double", label: "2P", point: data.double, color: FINITE_COLORS.double },
    { key: "scalar", label: "kP", point: data.kp, color: FINITE_COLORS.scalar },
  ];
  const marks = items
    .filter((item): item is { key: string; label: string; point: EccPoint; color: string } => item.point !== null)
    .map((item) => ({ key: item.key, label: item.label, cx: mx(item.point.x), cy: my(item.point.y), color: item.color }));
  return { dots, marks, step };
});
</script>

<template>
  <div class="tool-stack">
    <section class="hy-panel">
      <div class="hy-panel__head">
        <h2>{{ t("tools.ecc.name") }}</h2>
        <div class="hy-chips">
          <button id="ecc-tab-real" type="button" class="hy-chip hy-chip--btn" :class="{ 'hy-chip--active': mode === 'real' }" @click="mode = 'real'">
            {{ t("tools.ecc.tabs.real") }}
          </button>
          <button id="ecc-tab-finite" type="button" class="hy-chip hy-chip--btn" :class="{ 'hy-chip--active': mode === 'finite' }" @click="mode = 'finite'">
            {{ t("tools.ecc.tabs.finite") }}
          </button>
        </div>
      </div>
      <p class="hy-note">{{ t("tools.ecc.hint") }}</p>

      <template v-if="mode === 'real'">
        <p id="ecc-real-note" class="hy-note">{{ t("tools.ecc.realNote") }}</p>
        <div class="hy-form-row">
          <div class="hy-field hy-field--plain"><label for="ecc-ra">{{ t("tools.ecc.fields.a") }}</label><input id="ecc-ra" v-model="ra" class="hy-input" type="text" autocomplete="off" spellcheck="false" /></div>
          <div class="hy-field hy-field--plain"><label for="ecc-rb">{{ t("tools.ecc.fields.b") }}</label><input id="ecc-rb" v-model="rb" class="hy-input" type="text" autocomplete="off" spellcheck="false" /></div>
          <div class="hy-field hy-field--plain"><label for="ecc-rpx">{{ t("tools.ecc.fields.px") }}</label><input id="ecc-rpx" v-model="rpx" class="hy-input" type="text" autocomplete="off" spellcheck="false" /></div>
          <div class="hy-field hy-field--plain"><label for="ecc-rpy">{{ t("tools.ecc.fields.py") }}</label><input id="ecc-rpy" v-model="rpy" class="hy-input" type="text" autocomplete="off" spellcheck="false" /></div>
          <div class="hy-field hy-field--plain"><label for="ecc-rqx">{{ t("tools.ecc.fields.qx") }}</label><input id="ecc-rqx" v-model="rqx" class="hy-input" type="text" autocomplete="off" spellcheck="false" /></div>
          <div class="hy-field hy-field--plain"><label for="ecc-rqy">{{ t("tools.ecc.fields.qy") }}</label><input id="ecc-rqy" v-model="rqy" class="hy-input" type="text" autocomplete="off" spellcheck="false" /></div>
        </div>
        <p v-if="realResult.error" id="ecc-real-error" class="hy-error" role="alert">{{ realResult.error }}</p>
        <template v-else>
          <div class="ecc-layout">
            <svg class="ecc-svg" viewBox="0 0 440 360" role="img" :aria-label="t('tools.ecc.name')">
              <line x1="20" y1="180" x2="420" y2="180" class="ecc-axis" />
              <line x1="220" y1="20" x2="220" y2="340" class="ecc-axis" />
              <path v-for="(d, i) in realResult.upper" :key="`u${i}`" :d="d" class="ecc-curve" />
              <path v-for="(d, i) in realResult.lower" :key="`l${i}`" :d="d" class="ecc-curve" />
              <g v-for="item in realPoints" :key="item.key">
                <circle :cx="item.cx" :cy="item.cy" r="5" :fill="item.color" />
                <text :x="item.cx + 8" :y="item.cy - 6" class="ecc-label" :fill="item.color">{{ item.label }}</text>
              </g>
            </svg>
            <dl id="ecc-real-out" class="hy-kv">
              <dt>{{ t("tools.ecc.outputs.sum") }}</dt>
              <dd><code id="ecc-real-sum" class="hy-code">{{ pointText(realResult.sum) }}</code></dd>
              <dt>{{ t("tools.ecc.outputs.double") }}</dt>
              <dd><code id="ecc-real-double" class="hy-code">{{ pointText(realResult.double) }}</code></dd>
              <dt>{{ t("tools.ecc.outputs.discriminant") }}</dt>
              <dd><code id="ecc-real-disc" class="hy-code">{{ fmt(realResult.disc) }}</code></dd>
            </dl>
          </div>
        </template>
      </template>

      <template v-else>
        <p id="ecc-finite-note" class="hy-note">{{ t("tools.ecc.finiteNote") }}</p>
        <div class="hy-form-row">
          <div class="hy-field hy-field--plain"><label for="ecc-fp">{{ t("tools.ecc.fields.modP") }}</label><input id="ecc-fp" v-model="fp" class="hy-input" type="text" inputmode="numeric" autocomplete="off" spellcheck="false" /></div>
          <div class="hy-field hy-field--plain"><label for="ecc-fa">{{ t("tools.ecc.fields.a") }}</label><input id="ecc-fa" v-model="fa" class="hy-input" type="text" autocomplete="off" spellcheck="false" /></div>
          <div class="hy-field hy-field--plain"><label for="ecc-fb">{{ t("tools.ecc.fields.b") }}</label><input id="ecc-fb" v-model="fb" class="hy-input" type="text" autocomplete="off" spellcheck="false" /></div>
          <div class="hy-field hy-field--plain"><label for="ecc-fpx">{{ t("tools.ecc.fields.px") }}</label><input id="ecc-fpx" v-model="fpx" class="hy-input" type="text" inputmode="numeric" autocomplete="off" spellcheck="false" /></div>
          <div class="hy-field hy-field--plain"><label for="ecc-fpy">{{ t("tools.ecc.fields.py") }}</label><input id="ecc-fpy" v-model="fpy" class="hy-input" type="text" inputmode="numeric" autocomplete="off" spellcheck="false" /></div>
          <div class="hy-field hy-field--plain"><label for="ecc-fqx">{{ t("tools.ecc.fields.qx") }}</label><input id="ecc-fqx" v-model="fqx" class="hy-input" type="text" inputmode="numeric" autocomplete="off" spellcheck="false" /></div>
          <div class="hy-field hy-field--plain"><label for="ecc-fqy">{{ t("tools.ecc.fields.qy") }}</label><input id="ecc-fqy" v-model="fqy" class="hy-input" type="text" inputmode="numeric" autocomplete="off" spellcheck="false" /></div>
          <div class="hy-field hy-field--plain"><label for="ecc-scalar">{{ t("tools.ecc.fields.scalar") }}</label><input id="ecc-scalar" v-model="scalar" class="hy-input" type="text" inputmode="numeric" autocomplete="off" spellcheck="false" /></div>
        </div>
        <p v-if="finiteResult.error" id="ecc-finite-error" class="hy-error" role="alert">{{ finiteResult.error }}</p>
        <template v-else>
          <div class="ecc-layout">
            <svg class="ecc-svg" viewBox="0 0 400 400" role="img" :aria-label="t('tools.ecc.name')">
              <rect x="30" y="30" width="340" height="340" class="ecc-frame" />
              <circle v-for="(dot, i) in finitePlot.dots" :key="i" :cx="dot.cx" :cy="dot.cy" r="3.2" class="ecc-dot" />
              <g v-for="mark in finitePlot.marks" :key="mark.key">
                <circle :cx="mark.cx" :cy="mark.cy" r="6" :fill="mark.color" />
                <text :x="mark.cx + 8" :y="mark.cy - 5" class="ecc-label" :fill="mark.color">{{ mark.label }}</text>
              </g>
              <text x="30" y="392" class="ecc-tick">0</text>
              <text :x="370" y="392" text-anchor="end" class="ecc-tick">{{ finiteResult.p - 1 }}</text>
            </svg>
            <dl id="ecc-finite-out" class="hy-kv">
              <dt>{{ t("tools.ecc.outputs.sum") }}</dt>
              <dd><code id="ecc-sum" class="hy-code">{{ pointText(finiteResult.sum) }}</code></dd>
              <dt>{{ t("tools.ecc.outputs.double") }}</dt>
              <dd><code id="ecc-double" class="hy-code">{{ pointText(finiteResult.double) }}</code></dd>
              <dt>{{ t("tools.ecc.outputs.scalarMul") }}</dt>
              <dd><code id="ecc-kp" class="hy-code">{{ pointText(finiteResult.kp) }}</code></dd>
              <dt>{{ t("tools.ecc.outputs.order") }}</dt>
              <dd><code id="ecc-order" class="hy-code">{{ finiteResult.order }}</code></dd>
              <dt>{{ t("tools.ecc.outputs.pointCount") }}</dt>
              <dd><code id="ecc-count" class="hy-code">{{ finiteResult.count }}</code></dd>
            </dl>
          </div>
          <div class="ecc-legend">
            <span><i :style="{ background: FINITE_COLORS.P }" />P</span>
            <span><i :style="{ background: FINITE_COLORS.Q }" />Q</span>
            <span><i :style="{ background: FINITE_COLORS.sum }" />P+Q</span>
            <span><i :style="{ background: FINITE_COLORS.double }" />2P</span>
            <span><i :style="{ background: FINITE_COLORS.scalar }" />kP</span>
          </div>
          <p class="hy-note">{{ t("tools.ecc.finiteCountNote", { p: finiteResult.p, count: finiteResult.count }) }}</p>
        </template>
      </template>
    </section>
  </div>
</template>

<style scoped>
.ecc-layout {
  display: flex;
  flex-wrap: wrap;
  gap: 16px;
  align-items: flex-start;
}
.ecc-svg {
  width: 100%;
  max-width: 440px;
  height: auto;
  border: 1px solid var(--hy-border);
  border-radius: 10px;
  background: var(--hy-surface-2);
}
.ecc-axis {
  stroke: var(--hy-muted);
  stroke-width: 1;
  opacity: 0.5;
}
.ecc-frame {
  fill: none;
  stroke: var(--hy-border);
  stroke-width: 1.5;
}
.ecc-curve {
  fill: none;
  stroke: var(--hy-accent);
  stroke-width: 2;
}
.ecc-dot {
  fill: var(--hy-muted);
  opacity: 0.55;
}
.ecc-label {
  font-family: var(--hy-mono);
  font-size: 13px;
  font-weight: 700;
}
.ecc-tick {
  font-family: var(--hy-mono);
  font-size: 11px;
  fill: var(--hy-muted);
}
.ecc-legend {
  display: flex;
  flex-wrap: wrap;
  gap: 14px;
  margin-top: 10px;
  font-size: 12.5px;
  color: var(--hy-muted);
}
.ecc-legend span {
  display: inline-flex;
  align-items: center;
  gap: 5px;
}
.ecc-legend i {
  display: inline-block;
  width: 10px;
  height: 10px;
  border-radius: 50%;
}
</style>
