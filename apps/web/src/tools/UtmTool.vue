<script setup lang="ts">
import { computed, ref } from "vue";
import { useI18n } from "vue-i18n";
import { CopyButton } from "@haoyang/ui";
import { buildUtm } from "@haoyang/seo-tools";

const { t } = useI18n();

const base = ref("https://example.com/");
const source = ref("wechat");
const medium = ref("social");
const campaign = ref("spring");
const term = ref("");
const content = ref("");

const parsed = computed<{ output: string; error: string }>(() => {
  try {
    return {
      output: buildUtm(base.value, {
        source: source.value,
        medium: medium.value,
        campaign: campaign.value,
        term: term.value,
        content: content.value,
      }),
      error: "",
    };
  } catch {
    return { output: "", error: t("tools.utm.invalid") };
  }
});
</script>

<template>
  <div class="tool-grid">
    <section class="hy-panel">
      <div class="hy-panel__head">
        <h2>{{ t("common.tool.input") }}</h2>
      </div>
      <div class="hy-field hy-field--plain">
        <label for="utm-url">{{ t("tools.utm.url") }}</label>
        <input id="utm-url" v-model="base" class="hy-input" type="url" spellcheck="false" autocomplete="off" />
      </div>
      <div class="hy-form-row">
        <div class="hy-field hy-field--plain">
          <label for="utm-source">utm_source</label>
          <input id="utm-source" v-model="source" class="hy-input" type="text" spellcheck="false" autocomplete="off" />
        </div>
        <div class="hy-field hy-field--plain">
          <label for="utm-medium">utm_medium</label>
          <input id="utm-medium" v-model="medium" class="hy-input" type="text" spellcheck="false" autocomplete="off" />
        </div>
        <div class="hy-field hy-field--plain">
          <label for="utm-campaign">utm_campaign</label>
          <input id="utm-campaign" v-model="campaign" class="hy-input" type="text" spellcheck="false" autocomplete="off" />
        </div>
        <div class="hy-field hy-field--plain">
          <label for="utm-term">utm_term</label>
          <input id="utm-term" v-model="term" class="hy-input" type="text" spellcheck="false" autocomplete="off" />
        </div>
        <div class="hy-field hy-field--plain">
          <label for="utm-content">utm_content</label>
          <input id="utm-content" v-model="content" class="hy-input" type="text" spellcheck="false" autocomplete="off" />
        </div>
      </div>
    </section>

    <section class="hy-panel">
      <div class="hy-panel__head">
        <h2>{{ t("common.tool.output") }}</h2>
        <CopyButton
          :text="parsed.output"
          :label="t('common.tool.actions.copy')"
          :copied-label="t('common.tool.actions.copied')"
          :failed-label="t('common.tool.actions.copyFailed')"
          :disabled="parsed.error !== ''"
        />
      </div>
      <p v-if="parsed.error" class="hy-error" role="alert">{{ parsed.error }}</p>
      <textarea
        v-else
        class="hy-textarea hy-result--mono"
        :value="parsed.output"
        readonly
        rows="5"
        spellcheck="false"
        :aria-label="t('common.tool.output')"
      />
    </section>
  </div>
</template>
