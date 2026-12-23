<script setup lang="ts">
import { computed, ref } from "vue";
import { useI18n } from "vue-i18n";
import { CopyButton } from "@haoyang/ui";
import { buildMailto } from "@haoyang/file-tools";

const { t } = useI18n();

const to = ref("hello@example.com");
const cc = ref("");
const bcc = ref("");
const subject = ref(t("tools.mailto.sampleSubject"));
const body = ref(t("tools.mailto.sampleBody"));

const parsed = computed<{ output: string; error: string }>(() => {
  try {
    return {
      output: buildMailto({ to: to.value, cc: cc.value, bcc: bcc.value, subject: subject.value, body: body.value }),
      error: "",
    };
  } catch {
    return { output: "", error: t("tools.mailto.empty") };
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
        <label for="mailto-to">{{ t("tools.mailto.to") }}</label>
        <input id="mailto-to" v-model="to" class="hy-input" type="email" spellcheck="false" autocomplete="off" />
      </div>
      <div class="hy-form-row">
        <div class="hy-field hy-field--plain">
          <label for="mailto-cc">Cc</label>
          <input id="mailto-cc" v-model="cc" class="hy-input" type="text" spellcheck="false" autocomplete="off" />
        </div>
        <div class="hy-field hy-field--plain">
          <label for="mailto-bcc">Bcc</label>
          <input id="mailto-bcc" v-model="bcc" class="hy-input" type="text" spellcheck="false" autocomplete="off" />
        </div>
      </div>
      <div class="hy-field hy-field--plain">
        <label for="mailto-subject">{{ t("tools.mailto.subject") }}</label>
        <input id="mailto-subject" v-model="subject" class="hy-input" type="text" />
      </div>
      <div class="hy-field hy-field--plain">
        <label for="mailto-body">{{ t("tools.mailto.body") }}</label>
        <textarea id="mailto-body" v-model="body" class="hy-textarea hy-textarea--short" rows="4" />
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
        rows="7"
        spellcheck="false"
        :aria-label="t('common.tool.output')"
      />
    </section>
  </div>
</template>
