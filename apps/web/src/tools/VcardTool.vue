<script setup lang="ts">
import { computed, ref } from "vue";
import { useI18n } from "vue-i18n";
import { CopyButton } from "@haoyang/ui";
import { buildVcard } from "@haoyang/file-tools";
import { triggerDownload } from "./imageRuntime";

const { t } = useI18n();

const name = ref("Ada");
const org = ref("HAOYANG");
const tel = ref("");
const email = ref("ada@example.com");
const url = ref("https://example.com/");

const parsed = computed<{ output: string; error: string }>(() => {
  try {
    return {
      output: buildVcard({ name: name.value, org: org.value, tel: tel.value, email: email.value, url: url.value }),
      error: "",
    };
  } catch {
    return { output: "", error: t("tools.vcard.empty") };
  }
});

function download(): void {
  if (!parsed.value.output) return;
  const blob = new Blob([parsed.value.output], { type: "text/vcard;charset=utf-8" });
  const href = URL.createObjectURL(blob);
  triggerDownload(href, "contact.vcf");
  window.setTimeout(() => URL.revokeObjectURL(href), 2000);
}
</script>

<template>
  <div class="tool-grid">
    <section class="hy-panel">
      <div class="hy-panel__head">
        <h2>{{ t("common.tool.input") }}</h2>
      </div>
      <p class="hy-note">{{ t("tools.vcard.hint") }}</p>
      <div class="hy-field hy-field--plain">
        <label for="vcard-name">{{ t("tools.vcard.name") }}</label>
        <input id="vcard-name" v-model="name" class="hy-input" type="text" />
      </div>
      <div class="hy-field hy-field--plain">
        <label for="vcard-org">{{ t("tools.vcard.org") }}</label>
        <input id="vcard-org" v-model="org" class="hy-input" type="text" />
      </div>
      <div class="hy-form-row">
        <div class="hy-field hy-field--plain">
          <label for="vcard-tel">{{ t("tools.vcard.tel") }}</label>
          <input id="vcard-tel" v-model="tel" class="hy-input" type="tel" spellcheck="false" />
        </div>
        <div class="hy-field hy-field--plain">
          <label for="vcard-email">{{ t("tools.vcard.email") }}</label>
          <input id="vcard-email" v-model="email" class="hy-input" type="email" spellcheck="false" />
        </div>
      </div>
      <div class="hy-field hy-field--plain">
        <label for="vcard-url">{{ t("tools.vcard.url") }}</label>
        <input id="vcard-url" v-model="url" class="hy-input" type="url" spellcheck="false" />
      </div>
    </section>

    <section class="hy-panel">
      <div class="hy-panel__head">
        <h2>{{ t("common.tool.output") }}</h2>
        <div class="hy-panel__actions">
          <CopyButton
            :text="parsed.output"
            :label="t('common.tool.actions.copy')"
            :copied-label="t('common.tool.actions.copied')"
            :failed-label="t('common.tool.actions.copyFailed')"
            :disabled="parsed.error !== ''"
          />
          <button type="button" class="hy-btn hy-btn--primary" :disabled="parsed.error !== ''" @click="download">
            {{ t("common.tool.actions.download") }}
          </button>
        </div>
      </div>
      <p v-if="parsed.error" class="hy-error" role="alert">{{ parsed.error }}</p>
      <textarea
        v-else
        class="hy-textarea hy-result--mono"
        :value="parsed.output"
        readonly
        rows="10"
        spellcheck="false"
        :aria-label="t('common.tool.output')"
      />
    </section>
  </div>
</template>
