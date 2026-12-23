<script setup lang="ts">
import { computed, ref } from "vue";
import { useI18n } from "vue-i18n";
import { CopyButton } from "@haoyang/ui";
import { buildMetaTags } from "@haoyang/seo-tools";

const { t } = useI18n();

const title = ref(t("tools.meta.sampleTitle"));
const description = ref(t("tools.meta.sampleDescription"));
const url = ref("https://example.com/page");
const image = ref("");
const site = ref("Example");

const output = computed(() =>
  buildMetaTags({
    title: title.value,
    description: description.value,
    url: url.value,
    image: image.value,
    site: site.value,
  }),
);
</script>

<template>
  <div class="tool-grid">
    <section class="hy-panel">
      <div class="hy-panel__head">
        <h2>{{ t("common.tool.input") }}</h2>
      </div>
      <div class="hy-field hy-field--plain">
        <label for="meta-title">{{ t("tools.meta.pageTitle") }}</label>
        <input id="meta-title" v-model="title" class="hy-input" type="text" />
      </div>
      <div class="hy-field hy-field--plain">
        <label for="meta-desc">{{ t("tools.meta.description") }}</label>
        <textarea id="meta-desc" v-model="description" class="hy-textarea hy-textarea--short" rows="3" />
      </div>
      <div class="hy-field hy-field--plain">
        <label for="meta-url">{{ t("tools.meta.url") }}</label>
        <input id="meta-url" v-model="url" class="hy-input" type="url" spellcheck="false" />
      </div>
      <div class="hy-field hy-field--plain">
        <label for="meta-image">{{ t("tools.meta.image") }}</label>
        <input id="meta-image" v-model="image" class="hy-input" type="url" spellcheck="false" />
      </div>
      <div class="hy-field hy-field--plain">
        <label for="meta-site">{{ t("tools.meta.site") }}</label>
        <input id="meta-site" v-model="site" class="hy-input" type="text" />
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
      <textarea
        class="hy-textarea hy-result--mono"
        :value="output"
        readonly
        rows="16"
        spellcheck="false"
        :aria-label="t('common.tool.output')"
      />
    </section>
  </div>
</template>
