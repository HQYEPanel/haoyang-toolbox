<script setup lang="ts">
import { ref } from "vue";
import { useI18n } from "vue-i18n";
import { appFetch } from "./nativeFetch";
import { FX_CODES, parseFxRate } from "@haoyang/life-tools";

const { t } = useI18n();

const amount = ref("100");
const from = ref("USD");
const to = ref("CNY");
const loading = ref(false);
const error = ref("");
const primary = ref("");
const rows = ref<{ label: string; value: string }[] | null>(null);
let fxSeq = 0;

function swap(): void {
  const previous = from.value;
  from.value = to.value;
  to.value = previous;
}

async function convert(): Promise<void> {
  const seq = ++fxSeq;
  loading.value = true;
  error.value = "";
  try {
    const value = Number(amount.value);
    if (!Number.isFinite(value) || value <= 0) throw new Error(t("tools.fx.invalidAmount"));
    const base = from.value.toLowerCase();
    const quote = to.value.toLowerCase();
    const fromCode = from.value;
    const toCode = to.value;
    const controller = new AbortController();
    const timer = window.setTimeout(() => controller.abort(), 10000);
    let res: Response;
    try {
      res = await appFetch(`https://cdn.jsdelivr.net/npm/@fawazahmed0/currency-api@latest/v1/currencies/${base}.json`, {
        signal: controller.signal,
      });
    } catch {
      throw new Error(t("tools.fx.fetchFailed"));
    } finally {
      window.clearTimeout(timer);
    }
    if (!res.ok) throw new Error(t("tools.fx.fetchFailed"));
    let payload: unknown;
    try {
      payload = await res.json();
    } catch {
      throw new Error(t("tools.fx.fetchFailed"));
    }
    let quoteData: ReturnType<typeof parseFxRate>;
    try {
      quoteData = parseFxRate(payload, base, quote);
    } catch {
      throw new Error(t("tools.fx.pairUnavailable"));
    }
    if (seq !== fxSeq) return;
    primary.value = `${(value * quoteData.rate).toFixed(4)} ${toCode}`;
    rows.value = [
      { label: t("tools.fx.amount"), value: `${value} ${fromCode}` },
      { label: t("tools.fx.rate"), value: `1 ${fromCode} = ${quoteData.rate} ${toCode}` },
      { label: t("tools.fx.pair"), value: `${fromCode}/${toCode}` },
      { label: t("tools.fx.dateLabel"), value: quoteData.date },
    ];
  } catch (err) {
    if (seq !== fxSeq) return;
    primary.value = "";
    rows.value = null;
    error.value = err instanceof Error ? err.message : t("tools.fx.failed");
  } finally {
    if (seq === fxSeq) loading.value = false;
  }
}
</script>

<template>
  <div class="tool-stack">
    <section class="hy-panel">
      <div class="hy-panel__head">
        <h2>{{ t("common.tool.input") }}</h2>
      </div>
      <form class="fx-form" @submit.prevent="convert">
        <div class="fx-grid">
          <div class="hy-field hy-field--plain">
            <label for="fx-amount">{{ t("tools.fx.amount") }}</label>
            <input id="fx-amount" v-model="amount" class="hy-input" type="text" inputmode="decimal" autocomplete="off" />
          </div>
          <div class="hy-field hy-field--plain">
            <label for="fx-from">{{ t("tools.fx.from") }}</label>
            <select id="fx-from" v-model="from" class="hy-select">
              <option v-for="code in FX_CODES" :key="code" :value="code">{{ code }}</option>
            </select>
          </div>
          <div class="hy-field hy-field--plain">
            <label for="fx-to">{{ t("tools.fx.to") }}</label>
            <select id="fx-to" v-model="to" class="hy-select">
              <option v-for="code in FX_CODES" :key="code" :value="code">{{ code }}</option>
            </select>
          </div>
        </div>
        <div class="fx-actions">
          <button id="fx-submit" type="submit" class="hy-btn hy-btn--primary" :disabled="loading || from === to">
            {{ loading ? t("tools.fx.loading") : t("tools.fx.submit") }}
          </button>
          <button id="fx-swap" type="button" class="hy-btn hy-btn--ghost" @click="swap">{{ t("tools.fx.swap") }}</button>
        </div>
      </form>
      <p v-if="error" class="hy-error" role="alert">{{ error }}</p>
      <template v-else-if="rows">
        <div class="fx-result">
          <p class="fx-result__label">{{ t("tools.fx.result") }}</p>
          <p id="fx-primary" class="fx-result__value hy-code">{{ primary }}</p>
        </div>
        <dl id="fx-rows" class="hy-kv fx-rows">
          <template v-for="row in rows" :key="row.label">
            <dt>{{ row.label }}</dt>
            <dd class="hy-code">{{ row.value }}</dd>
          </template>
        </dl>
      </template>
      <p class="hy-note fx-note">{{ t("tools.fx.note") }}</p>
    </section>
  </div>
</template>

<style scoped>
.fx-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(160px, 1fr));
  gap: 12px;
}
.fx-actions {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  margin-top: 12px;
}
.fx-result {
  margin-top: 14px;
  padding: 12px 14px;
  border: 1px solid var(--hy-border);
  border-radius: var(--hy-radius-sm);
  background: var(--hy-surface-2);
}
.fx-result__label {
  margin: 0;
  font-size: 12px;
  color: var(--hy-muted);
}
.fx-result__value {
  margin: 4px 0 0;
  font-size: 24px;
  font-weight: 700;
  color: var(--hy-text);
}
.fx-rows {
  margin-top: 12px;
}
.fx-note {
  margin-top: 12px;
}
</style>
