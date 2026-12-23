<script setup lang="ts">
import { ref } from "vue";
import { useI18n } from "vue-i18n";
import { CopyButton } from "@haoyang/ui";
import { randomToken, type TokenKind } from "@haoyang/file-tools";

const { t } = useI18n();

const KINDS: TokenKind[] = ["hex", "base64url", "alnum"];

const kind = ref<TokenKind>("hex");
const length = ref<string | number>(32);
const count = ref<string | number>(5);
const output = ref("");

function generate(): void {
  const n = Math.min(20, Math.max(1, Math.round(Number(count.value) || 1)));
  output.value = Array.from({ length: n }, () => randomToken(Number(length.value), kind.value)).join("\n");
}
</script>

<template>
  <div class="tool-grid">
    <section class="hy-panel">
      <div class="hy-panel__head">
        <h2>{{ t("common.tool.input") }}</h2>
      </div>
      <p class="hy-note">{{ t("tools.token.hint") }}</p>
      <div class="hy-field hy-field--plain">
        <label for="token-kind">{{ t("tools.token.kind") }}</label>
        <select id="token-kind" v-model="kind" class="hy-select">
          <option v-for="k in KINDS" :key="k" :value="k">{{ t(`tools.token.${k}`) }}</option>
        </select>
      </div>
      <div class="token-row">
        <label for="token-length">{{ t("tools.token.length") }}</label>
        <input id="token-length" v-model.number="length" class="hy-range" type="range" min="8" max="64" step="1" />
        <span class="token-val">{{ length }}</span>
      </div>
      <div class="hy-field hy-field--plain token-count-field">
        <label for="token-count">{{ t("tools.token.count") }}</label>
        <input id="token-count" v-model="count" class="hy-input" type="number" min="1" max="20" step="1" />
      </div>
      <div class="hy-file-row">
        <button type="button" class="hy-btn hy-btn--primary" @click="generate">
          {{ t("common.tool.actions.generate") }}
        </button>
      </div>
    </section>

    <section class="hy-panel">
      <div class="hy-panel__head">
        <h2>{{ t("common.tool.output") }}</h2>
        <CopyButton
          :text="output"
          :label="t('common.tool.actions.copy')"
          :copied-label="t('common.tool.actions.copied')"
          :failed-label="t('common.tool.actions.copyFailed')"
          :disabled="output === ''"
        />
      </div>
      <textarea
        class="hy-textarea hy-result--mono"
        :value="output"
        readonly
        rows="10"
        spellcheck="false"
        :aria-label="t('common.tool.output')"
      />
    </section>
  </div>
</template>

<style scoped>
.token-row {
  display: flex;
  align-items: center;
  gap: 10px;
}
.token-row label {
  font-size: 13px;
  color: var(--hy-muted);
  white-space: nowrap;
}
.token-val {
  min-width: 28px;
  text-align: center;
  font-family: var(--hy-mono);
  font-weight: 700;
  color: var(--hy-accent-strong);
}
.token-count-field {
  max-width: 140px;
}
</style>
