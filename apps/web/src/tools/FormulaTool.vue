<script setup lang="ts">
import { computed, reactive, watch } from "vue";
import { useRoute } from "vue-router";
import { useI18n } from "vue-i18n";
import { getFormulaSpec, type FormulaOutput } from "@haoyang/science-tools";
import { formatSci } from "./scienceFormat";

const route = useRoute();
const { t } = useI18n();

const spec = computed(() => getFormulaSpec(String(route.params.id)));
const values = reactive<Record<string, string>>({});

watch(
  spec,
  (current) => {
    if (!current) return;
    for (const field of current.fields) values[field.key] = field.defaultValue;
  },
  { immediate: true }
);

const result = computed<{ data: Record<string, number | string> | null; error: string }>(() => {
  const current = spec.value;
  if (!current) return { data: null, error: "" };
  try {
    return { data: current.compute({ ...values }), error: "" };
  } catch (err) {
    const code = err instanceof Error ? err.message : "";
    return {
      data: null,
      error: code === "toolarge" ? t("common.formula.errToolarge") : t("common.formula.errInput"),
    };
  }
});

function fieldLabel(key: string): string {
  const current = spec.value;
  return current ? t(`tools.${current.id}.fields.${key}`) : "";
}

function outputLabel(key: string): string {
  const current = spec.value;
  return current ? t(`tools.${current.id}.outputs.${key}`) : "";
}

function outputValue(key: string): number | string | undefined {
  return result.value.data?.[key];
}

function formatValue(output: FormulaOutput, value: number | string | undefined): string {
  if (value === undefined) return "—";
  if (typeof value === "string") return value;
  if (!Number.isFinite(value)) return "—";
  if (output.format === "integer") return String(Math.round(value));
  return formatSci(value, output.digits ?? 6);
}
</script>

<template>
  <div class="tool-stack">
    <section v-if="spec" class="hy-panel">
      <div class="hy-panel__head">
        <h2>{{ t(`tools.${spec.id}.name`) }}</h2>
      </div>
      <p class="hy-note">{{ t(`tools.${spec.id}.hint`) }}</p>
      <div class="hy-form-row">
        <div v-for="field in spec.fields" :key="field.key" class="hy-field hy-field--plain">
          <label :for="`fx-${field.key}`">{{ fieldLabel(field.key) }}</label>
          <input
            :id="`fx-${field.key}`"
            v-model="values[field.key]"
            class="hy-input hy-result--mono"
            type="text"
            :inputmode="field.kind === 'text' ? undefined : (field.inputMode ?? 'decimal')"
            autocomplete="off"
            spellcheck="false"
          />
        </div>
      </div>
      <p v-if="result.error" id="formula-error" class="hy-error" role="alert">{{ result.error }}</p>
      <dl v-else-if="result.data" id="formula-result" class="hy-kv formula-result">
        <template v-for="out in spec.outputs" :key="out.key">
          <dt>{{ outputLabel(out.key) }}</dt>
          <dd>
            <span :id="`fx-out-${out.key}`" class="formula-num hy-code">{{ formatValue(out, outputValue(out.key)) }}</span>
            <span v-if="out.unit" class="formula-unit">{{ out.unit }}</span>
          </dd>
        </template>
      </dl>
    </section>
  </div>
</template>

<style scoped>
.formula-result {
  margin-top: 10px;
  max-width: 560px;
}
.formula-num {
  font-size: 18px;
  font-weight: 700;
}
.formula-unit {
  margin-left: 4px;
  font-size: 13px;
  opacity: 0.75;
}
</style>
