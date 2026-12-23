<script setup lang="ts">
import { computed, ref } from "vue";
import { useI18n } from "vue-i18n";
import { CopyButton } from "@haoyang/ui";
import { toNumeronym } from "@haoyang/text-tools";

const { t } = useI18n();

const input = ref("internationalization localization");
const output = computed(() => toNumeronym(input.value));
</script>

<template>
  <div class="tool-grid">
    <section class="hy-panel">
      <div class="hy-panel__head">
        <h2>{{ t("common.tool.input") }}</h2>
      </div>
      <div class="hy-field hy-field--plain">
        <label for="numeronym-input">{{ t("tools.numeronym.placeholder") }}</label>
        <input
          id="numeronym-input"
          v-model="input"
          class="hy-input"
          type="text"
          :placeholder="t('tools.numeronym.placeholder')"
          spellcheck="false"
          autocomplete="off"
        />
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
      <p v-if="output" class="hy-result hy-result--mono">{{ output }}</p>
      <p v-else class="hy-note">—</p>
    </section>
  </div>
</template>
