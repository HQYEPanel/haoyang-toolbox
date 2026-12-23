<script setup lang="ts">
import { computed, ref } from "vue";
import { useI18n } from "vue-i18n";
import { parseBankCard } from "@haoyang/life-tools";

const { t } = useI18n();

const input = ref("");

const result = computed(() => {
  const raw = input.value.trim();
  if (!raw) return null;
  const parsed = parseBankCard(raw);
  const formatOk = /^\d{12,19}$/.test(parsed.number);
  return {
    ...parsed,
    formatOk,
    brandLabel: t(`tools.bankcard.${parsed.brand}`),
    checkLabel: !formatOk ? t("tools.bankcard.invalid") : parsed.valid ? t("tools.usci.ok") : t("tools.bankcard.badLuhn"),
  };
});
</script>

<template>
  <div class="tool-grid">
    <section class="hy-panel">
      <div class="hy-panel__head">
        <h2>{{ t("common.tool.input") }}</h2>
        <div class="hy-panel__actions">
          <button type="button" class="hy-btn hy-btn--ghost" :disabled="!input" @click="input = ''">
            {{ t("common.tool.actions.clear") }}
          </button>
        </div>
      </div>
      <p class="hy-note">{{ t("tools.bankcard.hint") }}</p>
      <div class="hy-field hy-field--plain">
        <label for="bankcard-input">{{ t("tools.bankcard.placeholder") }}</label>
        <input
          id="bankcard-input"
          v-model="input"
          class="hy-input"
          type="text"
          inputmode="numeric"
          autocomplete="off"
          spellcheck="false"
          :placeholder="t('tools.bankcard.placeholder')"
        />
      </div>
    </section>

    <section class="hy-panel">
      <div class="hy-panel__head">
        <h2>{{ t("common.tool.output") }}</h2>
      </div>
      <template v-if="result">
        <dl class="hy-kv">
          <dt>{{ t("tools.bankcard.brand") }}</dt>
          <dd>{{ result.brandLabel }}</dd>
          <dt>{{ t("tools.bankcard.length") }}</dt>
          <dd class="hy-code">{{ result.length }}</dd>
          <dt>{{ t("tools.bankcard.check") }}</dt>
          <dd :class="result.valid ? '' : 'hy-error'">{{ result.checkLabel }}</dd>
        </dl>
      </template>
      <p v-else class="hy-note">—</p>
    </section>
  </div>
</template>
