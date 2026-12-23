<script setup lang="ts">
import { computed, ref } from "vue";
import { useI18n } from "vue-i18n";
import { domainToAscii, domainToUnicode } from "@haoyang/file-tools";

const { t } = useI18n();

const input = ref("例子.测试");
const mode = ref<"ascii" | "unicode">("ascii");

const parsed = computed<{ output: string; error: string }>(() => {
  try {
    return { output: mode.value === "ascii" ? domainToAscii(input.value) : domainToUnicode(input.value), error: "" };
  } catch {
    return { output: "", error: t("tools.punycode.invalid") };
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
        <label for="punycode-input">{{ t("tools.punycode.ascii") }} / {{ t("tools.punycode.unicode") }}</label>
        <input id="punycode-input" v-model="input" class="hy-input hy-result--mono" type="text" spellcheck="false" />
      </div>
      <div class="hy-seg">
        <button type="button" class="hy-btn" :class="{ 'hy-btn--active': mode === 'ascii' }" @click="mode = 'ascii'">
          {{ t("tools.punycode.ascii") }}
        </button>
        <button type="button" class="hy-btn" :class="{ 'hy-btn--active': mode === 'unicode' }" @click="mode = 'unicode'">
          {{ t("tools.punycode.unicode") }}
        </button>
      </div>
    </section>

    <section class="hy-panel">
      <div class="hy-panel__head">
        <h2>{{ t("common.tool.output") }}</h2>
      </div>
      <p v-if="parsed.error" class="hy-error" role="alert">{{ parsed.error }}</p>
      <p v-else class="hy-result hy-code">{{ parsed.output }}</p>
    </section>
  </div>
</template>
