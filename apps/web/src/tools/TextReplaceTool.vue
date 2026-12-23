<script setup lang="ts">
import { computed, ref } from "vue";
import { useI18n } from "vue-i18n";
import { CopyButton } from "@haoyang/ui";
import { replaceText } from "@haoyang/text-tools";

const { t } = useI18n();
const input = ref("");
const find = ref("");
const replacement = ref("");
const useRegex = ref(false);
const ignoreCase = ref(true);

const result = computed(() =>
  replaceText(input.value, {
    find: find.value,
    replace: replacement.value,
    useRegex: useRegex.value,
    ignoreCase: ignoreCase.value,
  })
);
const output = computed(() => (result.value.error ? "" : result.value.text));

function fillSample(): void {
  input.value = t("tools.text-replace.sample");
  find.value = "昊炀开源工具箱";
  replacement.value = "昊炀工具箱";
}

function reset(): void {
  input.value = "";
  find.value = "";
  replacement.value = "";
}
</script>

<template>
  <div class="tool-stack">
    <section class="hy-panel">
      <div class="hy-panel__head">
        <h2>{{ t("common.tool.input") }}</h2>
        <div class="hy-panel__actions">
          <button type="button" class="hy-btn hy-btn--ghost" @click="fillSample">
            {{ t("common.tool.actions.sample") }}
          </button>
          <button
            type="button"
            class="hy-btn hy-btn--ghost"
            :disabled="input === '' && find === '' && replacement === ''"
            @click="reset"
          >
            {{ t("common.tool.actions.clear") }}
          </button>
        </div>
      </div>
      <textarea
        v-model="input"
        class="hy-textarea"
        :placeholder="t('tools.text-replace.placeholder')"
        :aria-label="t('common.tool.input')"
        spellcheck="false"
      />
      <div class="hy-form-row">
        <div class="hy-field">
          <label for="replace-find">{{ t("tools.text-replace.find") }}</label>
          <input
            id="replace-find"
            v-model="find"
            class="hy-input"
            type="text"
            :placeholder="t('tools.text-replace.findPlaceholder')"
            spellcheck="false"
          />
        </div>
        <div class="hy-field">
          <label for="replace-with">{{ t("tools.text-replace.replace") }}</label>
          <input
            id="replace-with"
            v-model="replacement"
            class="hy-input"
            type="text"
            :placeholder="t('tools.text-replace.replacePlaceholder')"
            spellcheck="false"
          />
        </div>
      </div>
      <div class="hy-options">
        <label class="hy-option">
          <input v-model="useRegex" type="checkbox" />
          {{ t("tools.text-replace.useRegex") }}
        </label>
        <label class="hy-option">
          <input v-model="ignoreCase" type="checkbox" />
          {{ t("tools.text-replace.ignoreCase") }}
        </label>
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
        />
      </div>
      <p v-if="result.error" class="hy-error" role="alert">
        {{ t("common.tool.error", { message: result.error }) }}
      </p>
      <textarea
        class="hy-textarea"
        :value="output"
        :aria-label="t('common.tool.output')"
        readonly
        spellcheck="false"
      />
      <p class="hy-note">{{ t("tools.text-replace.count", { count: result.count }) }}</p>
    </section>
  </div>
</template>
