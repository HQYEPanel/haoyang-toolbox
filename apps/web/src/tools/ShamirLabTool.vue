<script setup lang="ts">
import { computed, ref, watch } from "vue";
import { useI18n } from "vue-i18n";
import {
  SHAMIR_FIELD_PRIME,
  lagrangeAtZero,
  lagrangeTermsAtZero,
  shamirPolynomial,
  shamirShares,
  type LagrangeTerm,
  type ShamirShare,
} from "@haoyang/science-tools";

const { t } = useI18n();

const secretInput = ref("42");
const thresholdInput = ref("3");
const countInput = ref("5");
const selected = ref<number[]>([1, 2, 3]);

function readInt(text: string): number | null {
  const value = text.trim();
  if (!/^-?\d+$/.test(value)) return null;
  return Number(value);
}

interface SharesView {
  error: string;
  threshold: number;
  polynomial: number[];
  shares: ShamirShare[];
}

const sharesView = computed<SharesView>(() => {
  const secret = readInt(secretInput.value);
  const threshold = readInt(thresholdInput.value);
  const count = readInt(countInput.value);
  if (secret === null || threshold === null || count === null) {
    return { error: t("tools.shamir-lab.error"), threshold: 0, polynomial: [], shares: [] };
  }
  try {
    return { error: "", threshold, polynomial: shamirPolynomial(secret, threshold), shares: shamirShares(secret, threshold, count) };
  } catch {
    return { error: t("tools.shamir-lab.error"), threshold: 0, polynomial: [], shares: [] };
  }
});

watch([secretInput, thresholdInput, countInput], () => {
  const view = sharesView.value;
  if (view.error) return;
  selected.value = view.shares.slice(0, view.threshold).map((share) => share.x);
});

function toggle(x: number): void {
  if (selected.value.includes(x)) selected.value = selected.value.filter((item) => item !== x);
  else selected.value = [...selected.value, x].sort((a, b) => a - b);
}

const selectedShares = computed<ShamirShare[]>(() =>
  sharesView.value.shares.filter((share) => selected.value.includes(share.x))
);

interface ReconView {
  terms: LagrangeTerm[];
  recon: number | null;
  enough: boolean;
  match: boolean;
  statusKey: string;
  statusOk: boolean;
}

const reconView = computed<ReconView>(() => {
  const view = sharesView.value;
  if (view.error) return { terms: [], recon: null, enough: false, match: false, statusKey: "statusEmpty", statusOk: false };
  const secret = readInt(secretInput.value) ?? 0;
  const shares = selectedShares.value;
  if (shares.length === 0) {
    return { terms: [], recon: null, enough: false, match: false, statusKey: "statusEmpty", statusOk: false };
  }
  try {
    const terms = lagrangeTermsAtZero(shares);
    const recon = lagrangeAtZero(shares);
    const enough = shares.length >= view.threshold;
    const match = recon === secret;
    let statusKey = "statusMismatch";
    if (!enough) statusKey = "statusInsufficient";
    else if (match) statusKey = "statusOk";
    return { terms, recon, enough, match, statusKey, statusOk: enough && match };
  } catch {
    return { terms: [], recon: null, enough: false, match: false, statusKey: "statusEmpty", statusOk: false };
  }
});

const SUPERS = ["", "", "²", "³", "⁴"];
const polyText = computed(() => {
  const view = sharesView.value;
  if (view.error) return "";
  const parts = view.polynomial.map((coef, index) => {
    if (index === 0) return String(coef);
    if (index === 1) return `${coef}x`;
    return `${coef}x${SUPERS[index] ?? `^${index}`}`;
  });
  return `f(x) = ${parts.join(" + ")} (mod ${SHAMIR_FIELD_PRIME})`;
});

function polyRealValue(coefficients: readonly number[], x: number): number {
  let result = 0;
  for (let i = coefficients.length - 1; i >= 0; i -= 1) result = result * x + (coefficients[i] ?? 0);
  return result;
}

const plot = computed(() => {
  const view = sharesView.value;
  if (view.error || view.shares.length === 0) return { curve: "", points: [] as Array<{ x: number; y: number; cx: number; cy: number; selected: boolean; label: string }>, secret: null as { cx: number; cy: number } | null };
  const count = view.shares.length;
  const xMax = count + 0.5;
  const W = 440;
  const H = 260;
  const left = 42;
  const right = 14;
  const top = 14;
  const bottom = 26;
  const px = (x: number): number => left + (x / xMax) * (W - left - right);
  const py = (y: number): number => top + (1 - y / 256) * (H - top - bottom);
  const coords: string[] = [];
  for (let i = 0; i <= 120; i += 1) {
    const x = (i / 120) * xMax;
    const y = polyRealValue(view.polynomial, x);
    coords.push(`${px(x).toFixed(2)},${Math.min(H - bottom, Math.max(top, py(y))).toFixed(2)}`);
  }
  const secret = readInt(secretInput.value) ?? 0;
  return {
    curve: `M${coords.join("L")}`,
    points: view.shares.map((share) => ({
      x: share.x,
      y: share.y,
      cx: px(share.x),
      cy: py(share.y),
      selected: selected.value.includes(share.x),
      label: `x=${share.x}, y=${share.y}`,
    })),
    secret: { cx: px(0), cy: py(secret) },
  };
});
</script>

<template>
  <div class="tool-stack">
    <section class="hy-panel">
      <div class="hy-panel__head">
        <h2>{{ t("tools.shamir-lab.name") }}</h2>
      </div>
      <p class="hy-note">{{ t("tools.shamir-lab.hint") }}</p>
      <div class="hy-form-row">
        <div class="hy-field hy-field--plain">
          <label for="shamir-secret">{{ t("tools.shamir-lab.fields.secret") }}</label>
          <input id="shamir-secret" v-model="secretInput" class="hy-input" type="text" inputmode="numeric" autocomplete="off" spellcheck="false" />
        </div>
        <div class="hy-field hy-field--plain">
          <label for="shamir-threshold">{{ t("tools.shamir-lab.fields.threshold") }}</label>
          <input id="shamir-threshold" v-model="thresholdInput" class="hy-input" type="text" inputmode="numeric" autocomplete="off" spellcheck="false" />
        </div>
        <div class="hy-field hy-field--plain">
          <label for="shamir-count">{{ t("tools.shamir-lab.fields.count") }}</label>
          <input id="shamir-count" v-model="countInput" class="hy-input" type="text" inputmode="numeric" autocomplete="off" spellcheck="false" />
        </div>
      </div>
      <p v-if="sharesView.error" id="shamir-error" class="hy-error" role="alert">{{ sharesView.error }}</p>
      <template v-else>
        <p id="shamir-poly" class="hy-code sh-poly">{{ polyText }}</p>
        <div class="sh-layout">
          <svg class="sh-svg" viewBox="0 0 440 260" role="img" :aria-label="t('tools.shamir-lab.name')">
            <line x1="42" y1="234" x2="426" y2="234" class="sh-axis" />
            <line x1="42" y1="14" x2="42" y2="234" class="sh-axis" />
            <path v-if="plot.curve" :d="plot.curve" class="sh-curve" />
            <circle v-for="pt in plot.points" :key="pt.x" :cx="pt.cx" :cy="pt.cy" :r="pt.selected ? 6 : 4" :class="pt.selected ? 'sh-pt sh-pt--on' : 'sh-pt'" />
            <circle v-if="plot.secret" :cx="plot.secret.cx" :cy="plot.secret.cy" r="5" class="sh-secret" />
            <text v-if="plot.secret" :x="plot.secret.cx + 9" :y="plot.secret.cy - 7" class="sh-label">{{ t("tools.shamir-lab.secretPoint") }}</text>
          </svg>
          <div class="sh-side">
            <dl id="shamir-summary" class="hy-kv">
              <dt>{{ t("tools.shamir-lab.outputs.selected") }}</dt>
              <dd><code id="shamir-selected" class="hy-code">{{ selectedShares.length }}</code></dd>
              <dt>{{ t("tools.shamir-lab.outputs.recon") }}</dt>
              <dd><code id="shamir-recon" class="hy-code">{{ reconView.recon === null ? "—" : reconView.recon }}</code></dd>
              <dt>{{ t("tools.shamir-lab.outputs.status") }}</dt>
              <dd>
                <span id="shamir-status" class="sh-badge" :class="reconView.statusOk ? 'sh-badge--ok' : 'sh-badge--warn'">
                  {{ t(`tools.shamir-lab.${reconView.statusKey}`, { k: sharesView.threshold }) }}
                </span>
              </dd>
            </dl>
            <div id="shamir-shares" class="sh-shares">
              <label v-for="share in sharesView.shares" :key="share.x" class="sh-share">
                <input :id="`shamir-share-${share.x}`" type="checkbox" :checked="selected.includes(share.x)" @change="toggle(share.x)" />
                <code class="hy-code">x={{ share.x }}, y={{ share.y }}</code>
              </label>
            </div>
          </div>
        </div>
        <table id="shamir-terms" class="hy-table sh-table">
          <thead>
            <tr>
              <th>{{ t("tools.shamir-lab.colX") }}</th>
              <th>{{ t("tools.shamir-lab.colWeight") }}</th>
              <th>{{ t("tools.shamir-lab.colContribution") }}</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="term in reconView.terms" :key="term.x">
              <td><code class="hy-code">{{ term.x }}</code></td>
              <td><code class="hy-code">{{ term.weight }}</code></td>
              <td><code class="hy-code">{{ term.contribution }}</code></td>
            </tr>
            <tr v-if="reconView.terms.length === 0">
              <td colspan="3" class="hy-note">{{ t("tools.shamir-lab.noTerms") }}</td>
            </tr>
          </tbody>
        </table>
        <p class="hy-note">{{ t("tools.shamir-lab.note") }}</p>
      </template>
    </section>
  </div>
</template>

<style scoped>
.sh-poly {
  display: inline-block;
  padding: 6px 10px;
  border-radius: 8px;
  background: var(--hy-surface-2);
  font-size: 14px;
}
.sh-layout {
  display: flex;
  flex-wrap: wrap;
  gap: 16px;
  align-items: flex-start;
}
.sh-svg {
  width: 100%;
  max-width: 440px;
  height: auto;
  border: 1px solid var(--hy-border);
  border-radius: 10px;
  background: var(--hy-surface-2);
}
.sh-axis {
  stroke: var(--hy-muted);
  stroke-width: 1;
  opacity: 0.5;
}
.sh-curve {
  fill: none;
  stroke: var(--hy-accent);
  stroke-width: 2;
}
.sh-pt {
  fill: var(--hy-muted);
  opacity: 0.55;
}
.sh-pt--on {
  fill: var(--hy-accent);
  opacity: 1;
}
.sh-secret {
  fill: #dc2626;
}
.sh-label {
  font-size: 12px;
  fill: #dc2626;
  font-weight: 700;
}
.sh-side {
  flex: 1 1 240px;
  min-width: 0;
}
.sh-shares {
  display: flex;
  flex-wrap: wrap;
  gap: 8px 14px;
  margin-top: 8px;
}
.sh-share {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  font-size: 13px;
}
.sh-badge {
  display: inline-block;
  padding: 3px 10px;
  border-radius: 12px;
  font-size: 12.5px;
  font-weight: 600;
  line-height: 1.5;
  white-space: normal;
  word-break: break-word;
}
.sh-badge--ok {
  background: var(--hy-add-bg);
  color: var(--hy-add-text);
}
.sh-badge--warn {
  background: var(--hy-danger-soft);
  color: var(--hy-danger);
}
.sh-table {
  margin-top: 10px;
  max-width: 620px;
  font-size: 13px;
}
</style>
