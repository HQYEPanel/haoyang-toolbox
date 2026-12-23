<script setup lang="ts">
import { computed, ref } from "vue";
import { useI18n } from "vue-i18n";
import { CopyButton } from "@haoyang/ui";
import { evalMath } from "@haoyang/dev-tools";

const { t } = useI18n();

const KEYS = [
  ["C", "⌫", "(", ")"],
  ["7", "8", "9", "÷"],
  ["4", "5", "6", "×"],
  ["1", "2", "3", "-"],
  ["0", ".", "%", "+"],
];

const expr = ref("12 * (3 + 4)");

const parsed = computed<{ output: string; error: string }>(() => {
  const trimmed = expr.value.trim();
  const pending =
    !trimmed || /[+\-*/%^×÷(]$/.test(trimmed) || /\b(sqrt|abs|sin|cos|tan|ln|log|floor|ceil|round)$/.test(trimmed);
  if (pending) return { output: "", error: "" };
  try {
    return { output: evalMath(expr.value), error: "" };
  } catch (err) {
    const code = err instanceof Error ? err.message : "invalid";
    return { output: "", error: t(code === "divZero" ? "tools.calc.divZero" : "tools.calc.invalid") };
  }
});

function tap(key: string): void {
  if (key === "C") {
    expr.value = "";
    return;
  }
  if (key === "⌫") {
    expr.value = expr.value.slice(0, -1);
    return;
  }
  if (key === "=") return;
  expr.value += key;
}
</script>

<template>
  <div class="tool-grid">
    <section class="hy-panel">
      <div class="hy-panel__head">
        <h2>{{ t("common.tool.input") }}</h2>
      </div>
      <div class="hy-field hy-field--plain">
        <label for="calc-expr">{{ t("tools.calc.expr") }}</label>
        <input id="calc-expr" v-model="expr" class="hy-input hy-code" type="text" autocomplete="off" spellcheck="false" />
      </div>
      <div class="calc-keys">
        <button v-for="key in KEYS.flat()" :key="key" type="button" class="hy-btn hy-btn--ghost" @click="tap(key)">
          {{ key }}
        </button>
      </div>
      <p class="hy-note">{{ t("tools.calc.fns") }}</p>
    </section>

    <section class="hy-panel">
      <div class="hy-panel__head">
        <h2>{{ t("common.tool.output") }}</h2>
        <CopyButton
          :text="parsed.output"
          :label="t('common.tool.actions.copy')"
          :copied-label="t('common.tool.actions.copied')"
          :failed-label="t('common.tool.actions.copyFailed')"
          :disabled="parsed.output === ''"
        />
      </div>
      <p v-if="parsed.error" class="hy-error" role="alert">{{ parsed.error }}</p>
      <p v-else-if="parsed.output" class="calc-out hy-code">{{ parsed.output }}</p>
      <p v-else class="hy-note">—</p>
    </section>
  </div>
</template>

<style scoped>
.calc-keys {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 8px;
  margin-top: 12px;
}
.calc-keys .hy-btn {
  justify-content: center;
  font-family: var(--hy-mono);
  font-size: 15px;
}
.calc-out {
  padding: 18px 16px;
  border: 1px solid var(--hy-border);
  border-radius: 10px;
  background: var(--hy-surface-2);
  font-size: 26px;
  font-weight: 700;
  word-break: break-all;
}
</style>
