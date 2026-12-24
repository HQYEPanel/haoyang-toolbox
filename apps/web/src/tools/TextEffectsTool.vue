<script setup lang="ts">
import { computed, ref } from "vue";
import { useI18n } from "vue-i18n";
import { CopyButton } from "@haoyang/ui";
import { TEXT_EFFECTS, applyTextEffect, flipText, toVertical, upsideDown, type TextEffect } from "@haoyang/text-tools";

const { t } = useI18n();

const EFFECT_LABELS: Record<TextEffect, string> = {
  bold: "tools.text-effects.styles.bold",
  italic: "tools.text-effects.styles.italic",
  boldItalic: "tools.text-effects.styles.boldItalic",
  script: "tools.text-effects.styles.script",
  boldScript: "tools.text-effects.styles.boldScript",
  fraktur: "tools.text-effects.styles.fraktur",
  doubleStruck: "tools.text-effects.styles.doubleStruck",
  monospace: "tools.text-effects.styles.monospace",
  circled: "tools.text-effects.styles.circled",
  paren: "tools.text-effects.styles.paren",
  strike: "tools.text-effects.styles.strike",
  underline: "tools.text-effects.styles.underline",
  slash: "tools.text-effects.styles.slash",
};

const input = ref("");
const columns = ref<string | number>(10);

const styleRows = computed(() =>
  TEXT_EFFECTS.map((effect) => ({
    effect,
    labelKey: EFFECT_LABELS[effect],
    value: applyTextEffect(input.value, effect),
  })),
);
const flipped = computed(() => flipText(input.value));
const upside = computed(() => upsideDown(input.value));
const perColumn = computed(() => {
  const raw = String(columns.value ?? "").trim();
  return raw === "" ? 12 : Number(raw);
});
const vertical = computed(() => toVertical(input.value, perColumn.value));

function fillSample(): void {
  input.value = t("tools.text-effects.sample");
}

function clearAll(): void {
  input.value = "";
}
</script>

<template>
  <div class="tool-grid">
    <section class="hy-panel">
      <div class="hy-panel__head">
        <h2>{{ t("common.tool.input") }}</h2>
        <div class="hy-panel__actions">
          <button type="button" class="hy-btn hy-btn--ghost" @click="fillSample">{{ t("common.tool.actions.sample") }}</button>
          <button type="button" class="hy-btn hy-btn--ghost" @click="clearAll">{{ t("common.tool.actions.clear") }}</button>
        </div>
      </div>
      <p class="hy-note">{{ t("tools.text-effects.hint") }}</p>
      <textarea
        id="text-effects-input"
        v-model="input"
        class="hy-textarea hy-textarea--short"
        rows="5"
        spellcheck="false"
        :placeholder="t('tools.text-effects.placeholder')"
      />
      <div class="hy-form-row">
        <div class="hy-field hy-field--plain te-col-field">
          <label for="text-effects-columns">{{ t("tools.text-effects.columns") }}</label>
          <input
            id="text-effects-columns"
            v-model="columns"
            class="hy-input"
            type="number"
            min="1"
            max="40"
            step="1"
            inputmode="numeric"
          />
        </div>
      </div>
      <h3 class="te-title">{{ t("tools.text-effects.verticalTitle") }}</h3>
      <div id="text-effects-vertical-preview" class="te-vertical" :aria-label="t('tools.text-effects.verticalTitle')">
        {{ input || t("tools.text-effects.verticalEmpty") }}
      </div>
      <div class="hy-field hy-field--plain">
        <label for="text-effects-vertical-text">{{ t("tools.text-effects.verticalText") }}</label>
        <textarea
          id="text-effects-vertical-text"
          class="hy-textarea hy-textarea--short hy-result--mono"
          :value="vertical"
          readonly
          rows="6"
          spellcheck="false"
        />
      </div>
      <div class="te-actions">
        <CopyButton
          :text="vertical"
          :label="t('tools.text-effects.copy')"
          :copied-label="t('common.tool.actions.copied')"
          :failed-label="t('common.tool.actions.copyFailed')"
          :disabled="!vertical"
        />
      </div>
    </section>

    <section class="hy-panel">
      <div class="hy-panel__head">
        <h2>{{ t("common.tool.output") }}</h2>
      </div>
      <p class="hy-note">{{ t("tools.text-effects.stylesNote") }}</p>
      <div class="te-list" id="text-effects-styles">
        <div v-for="row in styleRows" :key="row.effect" class="te-row" :data-style="row.effect">
          <span class="te-label">{{ t(row.labelKey) }}</span>
          <code class="te-value">{{ input ? row.value : "—" }}</code>
          <CopyButton
            :text="row.value"
            :label="t('tools.text-effects.copy')"
            :copied-label="t('common.tool.actions.copied')"
            :failed-label="t('common.tool.actions.copyFailed')"
            :disabled="!input"
          />
        </div>
      </div>
      <h3 class="te-title">{{ t("tools.text-effects.flipTitle") }}</h3>
      <div class="te-list" id="text-effects-flip">
        <div class="te-row" data-style="flip">
          <span class="te-label">{{ t("tools.text-effects.flipLabel") }}</span>
          <code class="te-value">{{ input ? flipped : "—" }}</code>
          <CopyButton
            :text="flipped"
            :label="t('tools.text-effects.copy')"
            :copied-label="t('common.tool.actions.copied')"
            :failed-label="t('common.tool.actions.copyFailed')"
            :disabled="!input"
          />
        </div>
        <div class="te-row" data-style="upside">
          <span class="te-label">{{ t("tools.text-effects.upsideLabel") }}</span>
          <code class="te-value">{{ input ? upside : "—" }}</code>
          <CopyButton
            :text="upside"
            :label="t('tools.text-effects.copy')"
            :copied-label="t('common.tool.actions.copied')"
            :failed-label="t('common.tool.actions.copyFailed')"
            :disabled="!input"
          />
        </div>
      </div>
    </section>
  </div>
</template>

<style scoped>
.te-title {
  margin: 4px 0 0;
  font-size: 13px;
  font-weight: 600;
  color: var(--hy-muted);
}

.te-vertical {
  min-height: 140px;
  max-height: 260px;
  overflow: auto;
  padding: 12px 16px;
  border: 1px dashed var(--hy-border);
  border-radius: 10px;
  background: var(--hy-bg);
  writing-mode: vertical-rl;
  text-orientation: mixed;
  font-size: 18px;
  line-height: 1.8;
  white-space: pre-wrap;
}

.te-actions {
  display: flex;
  justify-content: flex-start;
}

.te-list {
  display: flex;
  flex-direction: column;
}

.te-row {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
  padding: 6px 0;
  border-bottom: 1px dashed var(--hy-border);
}

.te-row:last-child {
  border-bottom: 0;
}

.te-label {
  flex: 0 0 96px;
  font-size: 12.5px;
  color: var(--hy-muted);
}

.te-value {
  flex: 1;
  min-width: 120px;
  font-size: 15px;
  word-break: break-all;
}

.te-col-field {
  flex: 0 0 170px;
}
</style>
