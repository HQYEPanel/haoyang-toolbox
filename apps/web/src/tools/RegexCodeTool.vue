<script setup lang="ts">
import { computed, ref } from "vue";
import { useI18n } from "vue-i18n";
import { CopyButton } from "@haoyang/ui";
import { REGEX_CODE_LANGS, regexSnippets, type RegexCodeLang } from "@haoyang/dev-tools";

const { t } = useI18n();

const LANG_NAMES: Record<RegexCodeLang, string> = {
  javascript: "JavaScript",
  python: "Python",
  php: "PHP",
  java: "Java",
  go: "Go",
};

const pattern = ref("\\d+");
const flags = ref("gi");
const sample = ref("order 12 and 345");
const lang = ref<RegexCodeLang>("javascript");

const result = computed<{ code: string; error: string }>(() => {
  if (!pattern.value.trim()) return { code: "", error: "" };
  try {
    return {
      code: regexSnippets({ pattern: pattern.value, flags: flags.value.trim(), lang: lang.value, sample: sample.value }),
      error: "",
    };
  } catch (err) {
    const code = err instanceof Error ? err.message : "";
    return {
      code: "",
      error:
        code === "flags"
          ? t("tools.regex-code.badFlags")
          : code === "empty"
            ? t("tools.regex-code.empty")
            : t("tools.regex-code.invalid"),
    };
  }
});

function clearAll(): void {
  pattern.value = "";
  flags.value = "";
  sample.value = "";
}
</script>

<template>
  <div class="tool-grid">
    <section class="hy-panel">
      <div class="hy-panel__head">
        <h2>{{ t("common.tool.input") }}</h2>
        <div class="hy-panel__actions">
          <button type="button" class="hy-btn hy-btn--ghost" @click="clearAll">{{ t("common.tool.actions.clear") }}</button>
        </div>
      </div>
      <p class="hy-note">{{ t("tools.regex-code.hint") }}</p>
      <div class="hy-field hy-field--plain">
        <label for="regex-code-pattern">{{ t("tools.regex-code.pattern") }}</label>
        <input id="regex-code-pattern" v-model="pattern" class="hy-input hy-result--mono" type="text" spellcheck="false" />
      </div>
      <div class="hy-form-row">
        <div class="hy-field hy-field--plain">
          <label for="regex-code-flags">{{ t("tools.regex-code.flags") }}</label>
          <input id="regex-code-flags" v-model="flags" class="hy-input" type="text" spellcheck="false" placeholder="gim" />
        </div>
        <div class="hy-field hy-field--plain">
          <label for="regex-code-lang">{{ t("tools.regex-code.language") }}</label>
          <select id="regex-code-lang" v-model="lang" class="hy-select">
            <option v-for="item in REGEX_CODE_LANGS" :key="item" :value="item">{{ LANG_NAMES[item] }}</option>
          </select>
        </div>
      </div>
      <div class="hy-field hy-field--plain">
        <label for="regex-code-sample">{{ t("tools.regex-code.sample") }}</label>
        <input id="regex-code-sample" v-model="sample" class="hy-input" type="text" spellcheck="false" />
      </div>
      <p class="hy-note">{{ t("tools.regex-code.flagNote") }}</p>
      <p v-if="lang === 'go'" class="hy-note">{{ t("tools.regex-code.goNote") }}</p>
    </section>

    <section class="hy-panel">
      <div class="hy-panel__head">
        <h2>{{ t("common.tool.output") }}</h2>
        <CopyButton
          :text="result.code"
          :label="t('common.tool.actions.copy')"
          :copied-label="t('common.tool.actions.copied')"
          :failed-label="t('common.tool.actions.copyFailed')"
          :disabled="!result.code"
        />
      </div>
      <p v-if="result.error" id="regex-code-error" class="hy-error" role="alert">{{ result.error }}</p>
      <textarea
        v-else
        id="regex-code-output"
        class="hy-textarea hy-result--mono"
        :value="result.code"
        readonly
        rows="14"
        spellcheck="false"
        :aria-label="t('common.tool.output')"
      />
      <p v-if="!pattern.trim()" class="hy-note">{{ t("tools.regex-code.empty") }}</p>
    </section>
  </div>
</template>
