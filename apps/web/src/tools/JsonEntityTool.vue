<script setup lang="ts">
import { computed, ref } from "vue";
import { useI18n } from "vue-i18n";
import { CopyButton } from "@haoyang/ui";
import { MODEL_LANGUAGES, jsonToModel, type ModelLanguage } from "@haoyang/dev-tools";

const { t } = useI18n();

const SAMPLE = [
  "{",
  '  "id": 1,',
  '  "user_name": "Ada",',
  '  "active": true,',
  '  "score": 9.5,',
  '  "tags": ["a", "b"],',
  '  "items": [',
  '    { "id": 1, "title": "hello" },',
  '    { "id": 2, "extra": null }',
  "  ]",
  "}",
].join("\n");

const LANG_NAMES: Record<ModelLanguage, string> = {
  csharp: "C#",
  java: "Java",
  go: "Go",
};

const input = ref("");
const language = ref<ModelLanguage>("csharp");
const rootName = ref("Root");

const parsed = computed<{ code: string; error: string }>(() => {
  if (!input.value.trim()) return { code: "", error: "" };
  try {
    return { code: jsonToModel(input.value, { language: language.value, rootName: rootName.value }), error: "" };
  } catch (err) {
    const code = err instanceof Error ? err.message : "";
    return {
      code: "",
      error: code === "tooLarge" ? t("tools.json-entity.tooLarge") : t("tools.json-entity.invalid"),
    };
  }
});

function fillSample(): void {
  input.value = SAMPLE;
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
      <p class="hy-note">{{ t("tools.json-entity.hint") }}</p>
      <div class="hy-form-row">
        <div class="hy-field hy-field--plain">
          <label for="json-entity-lang">{{ t("tools.json-entity.language") }}</label>
          <select id="json-entity-lang" v-model="language" class="hy-select">
            <option v-for="item in MODEL_LANGUAGES" :key="item" :value="item">{{ LANG_NAMES[item] }}</option>
          </select>
        </div>
        <div class="hy-field hy-field--plain">
          <label for="json-entity-root">{{ t("tools.json-entity.rootName") }}</label>
          <input id="json-entity-root" v-model="rootName" class="hy-input" type="text" spellcheck="false" placeholder="Root" />
        </div>
      </div>
      <textarea
        id="json-entity-input"
        v-model="input"
        class="hy-textarea hy-result--mono"
        rows="11"
        spellcheck="false"
        :placeholder="t('tools.json-entity.placeholder')"
      />
    </section>

    <section class="hy-panel">
      <div class="hy-panel__head">
        <h2>{{ t("common.tool.output") }}</h2>
        <CopyButton
          :text="parsed.code"
          :label="t('common.tool.actions.copy')"
          :copied-label="t('common.tool.actions.copied')"
          :failed-label="t('common.tool.actions.copyFailed')"
          :disabled="!parsed.code"
        />
      </div>
      <p v-if="parsed.error" id="json-entity-error" class="hy-error" role="alert">{{ parsed.error }}</p>
      <textarea
        v-else
        id="json-entity-output"
        class="hy-textarea hy-result--mono"
        :value="parsed.code"
        readonly
        rows="18"
        spellcheck="false"
        :aria-label="t('common.tool.output')"
      />
      <p v-if="!input.trim()" class="hy-note">{{ t("tools.json-entity.empty") }}</p>
      <p v-else class="hy-note">{{ t(`tools.json-entity.notes.${language}`) }}</p>
    </section>
  </div>
</template>
