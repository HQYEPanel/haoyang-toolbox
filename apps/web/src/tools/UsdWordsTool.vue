<script setup lang="ts">
import { computed, ref } from "vue";
import { useI18n } from "vue-i18n";
import { CopyButton } from "@haoyang/ui";
import { usdToWords, type UsdWordsResult } from "@haoyang/text-tools";

const { t } = useI18n();

const EXAMPLES = ["0.01", "1", "21.05", "100", "1234.5", "1234567.89"];

const amount = ref("1234567.89");

const result = computed<{ data: UsdWordsResult | null; error: string }>(() => {
  if (!amount.value.trim()) return { data: null, error: "" };
  try {
    return { data: usdToWords(amount.value), error: "" };
  } catch (err) {
    const code = err instanceof Error ? err.message : "";
    return { data: null, error: code === "toolarge" ? t("tools.usd-words.errToolarge") : t("tools.usd-words.errAmount") };
  }
});

function pick(value: string): void {
  amount.value = value;
}
</script>

<template>
  <div class="tool-grid">
    <section class="hy-panel">
      <div class="hy-panel__head">
        <h2>{{ t("common.tool.input") }}</h2>
      </div>
      <p class="hy-note">{{ t("tools.usd-words.hint") }}</p>
      <div class="hy-field hy-field--plain">
        <label for="usd-amount">{{ t("tools.usd-words.amountLabel") }}</label>
        <input
          id="usd-amount"
          v-model="amount"
          class="hy-input hy-result--mono usd-input"
          type="text"
          inputmode="decimal"
          autocomplete="off"
          spellcheck="false"
          :placeholder="t('tools.usd-words.amountPlaceholder')"
        />
      </div>
      <div class="usd-examples">
        <span class="hy-note">{{ t("tools.usd-words.examplesLabel") }}</span>
        <button
          v-for="item in EXAMPLES"
          :key="item"
          type="button"
          class="hy-chip hy-chip--btn"
          :class="{ 'hy-chip--active': amount.trim() === item }"
          @click="pick(item)"
        >
          {{ item }}
        </button>
      </div>
      <p v-if="result.error" id="usd-error" class="hy-error" role="alert">{{ result.error }}</p>
      <p class="hy-note">{{ t("tools.usd-words.note") }}</p>
    </section>

    <section class="hy-panel">
      <div class="hy-panel__head">
        <h2>{{ t("tools.usd-words.resultTitle") }}</h2>
      </div>
      <p v-if="!result.data" id="usd-empty" class="hy-note">{{ t("tools.usd-words.empty") }}</p>
      <template v-else>
        <div class="usd-block">
          <div class="usd-block__head">
            <h3>{{ t("tools.usd-words.checkTitle") }}</h3>
            <CopyButton
              :text="result.data.checkText"
              :label="t('common.tool.actions.copy')"
              :copied-label="t('common.tool.actions.copied')"
              :failed-label="t('common.tool.actions.copyFailed')"
            />
          </div>
          <p id="usd-check" class="usd-words hy-code">{{ result.data.checkText }}</p>
        </div>
        <div class="usd-block">
          <div class="usd-block__head">
            <h3>{{ t("tools.usd-words.fractionTitle") }}</h3>
            <CopyButton
              :text="result.data.fractionText"
              :label="t('common.tool.actions.copy')"
              :copied-label="t('common.tool.actions.copied')"
              :failed-label="t('common.tool.actions.copyFailed')"
            />
          </div>
          <p id="usd-fraction" class="usd-words hy-code">{{ result.data.fractionText }}</p>
        </div>
        <p id="usd-meta" class="hy-note">{{ t("tools.usd-words.metaLabel", { dollars: result.data.dollars, cents: result.data.cents }) }}</p>
      </template>
    </section>
  </div>
</template>

<style scoped>
.usd-input {
  font-size: 18px;
  font-weight: 700;
}
.usd-examples {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 6px;
  margin: 10px 0;
}
.usd-block {
  margin-bottom: 14px;
}
.usd-block__head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  margin-bottom: 6px;
}
.usd-block__head h3 {
  margin: 0;
  font-size: 14px;
  font-weight: 600;
}
.usd-words {
  margin: 0;
  padding: 12px 14px;
  border: 1px solid var(--hy-border);
  border-radius: 10px;
  background: var(--hy-surface);
  font-size: 15px;
  font-weight: 700;
  line-height: 1.6;
  letter-spacing: 0.02em;
  word-break: break-word;
}
</style>
