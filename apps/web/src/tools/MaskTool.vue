<script setup lang="ts">
import { computed, reactive, ref } from "vue";
import { useI18n } from "vue-i18n";
import { CopyButton } from "@haoyang/ui";
import { DEFAULT_MASK_TYPES, maskText, type MaskTypes } from "@haoyang/file-tools";

const { t } = useI18n();

const input = ref("");
const types = reactive<MaskTypes>({ ...DEFAULT_MASK_TYPES });

const output = computed(() => (input.value ? maskText(input.value, types) : ""));
</script>

<template>
  <div class="tool-grid">
    <section class="hy-panel">
      <div class="hy-panel__head">
        <h2>{{ t("common.tool.input") }}</h2>
      </div>
      <p class="hy-note">{{ t("tools.mask.hint") }}</p>
      <div class="hy-form-row">
        <label class="hy-check"><input v-model="types.phone" type="checkbox" /><span>{{ t("tools.mask.phone") }}</span></label>
        <label class="hy-check"><input v-model="types.idcard" type="checkbox" /><span>{{ t("tools.mask.idcard") }}</span></label>
        <label class="hy-check"><input v-model="types.bankcard" type="checkbox" /><span>{{ t("tools.mask.bankcard") }}</span></label>
        <label class="hy-check"><input v-model="types.email" type="checkbox" /><span>{{ t("tools.mask.email") }}</span></label>
      </div>
      <div class="hy-field hy-field--plain">
        <label for="mask-input">{{ t("tools.mask.input") }}</label>
        <textarea id="mask-input" v-model="input" class="hy-textarea hy-result--mono" rows="7" spellcheck="false" />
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
      <div class="hy-field hy-field--plain">
        <label for="mask-output">{{ t("tools.mask.output") }}</label>
        <textarea id="mask-output" class="hy-textarea hy-result--mono" :value="output" readonly rows="7" spellcheck="false" />
      </div>
    </section>
  </div>
</template>
