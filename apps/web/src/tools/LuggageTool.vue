<script setup lang="ts">
import { computed, ref } from "vue";
import { useI18n } from "vue-i18n";
import { luggageFee, type LuggageResult } from "@haoyang/life-tools";

const { t } = useI18n();

const allow = ref("23");
const current = ref("26.5");
const extra = ref("200");

function num(value: string | number): number {
  const raw = String(value ?? "").trim();
  return raw === "" ? Number.NaN : Number(raw);
}

const parsed = computed<{ result: LuggageResult | null; error: string }>(() => {
  try {
    return { result: luggageFee({ allow: num(allow.value), current: num(current.value), extra: num(extra.value) }), error: "" };
  } catch {
    return { result: null, error: t("tools.luggage.invalid") };
  }
});

const rows = computed(() => {
  const r = parsed.value.result;
  if (!r) return [];
  return [
  { label: t("tools.luggage.over"), value: r.over.toFixed(1) },
  { label: t("tools.luggage.fee"), value: money(r.fee) },
  ];
});

const money = (n: number) => n.toFixed(2);
</script>

<template>
  <div class="tool-grid">
    <section class="hy-panel">
      <div class="hy-panel__head">
        <h2>{{ t("common.tool.input") }}</h2>
      </div>
      <p class="hy-note">{{ t("tools.luggage.hint") }}</p>
      <div class="hy-form-row">
        <div class="hy-field hy-field--plain">
          <label for="luggage-allow">{{ t("tools.luggage.allow") }}</label>
          <input id="luggage-allow" v-model="allow" class="hy-input" type="number" step="1" inputmode="decimal" />
        </div>
        <div class="hy-field hy-field--plain">
          <label for="luggage-current">{{ t("tools.luggage.current") }}</label>
          <input id="luggage-current" v-model="current" class="hy-input" type="number" step="0.5" inputmode="decimal" />
        </div>
        <div class="hy-field hy-field--plain">
          <label for="luggage-extra">{{ t("tools.luggage.extra") }}</label>
          <input id="luggage-extra" v-model="extra" class="hy-input" type="number" step="10" inputmode="decimal" />
        </div>
      </div>
    </section>

    <section class="hy-panel">
      <div class="hy-panel__head">
        <h2>{{ t("common.tool.output") }}</h2>
      </div>
      <p v-if="parsed.error" class="hy-error" role="alert">{{ parsed.error }}</p>
      <dl v-else-if="parsed.result" class="hy-kv">
        <template v-for="row in rows" :key="row.label">
          <dt>{{ row.label }}</dt>
          <dd class="hy-code">{{ row.value }}</dd>
        </template>
      </dl>
      <p v-else class="hy-note">—</p>
    </section>
  </div>
</template>
