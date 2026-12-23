<script setup lang="ts">
import { computed, ref } from "vue";
import { useI18n } from "vue-i18n";
import { groupNumber } from "@haoyang/life-tools";

const { t } = useI18n();

const input = ref("1234567.89");

const result = computed(() => {
  try {
    return { ok: true as const, ...groupNumber(input.value) };
  } catch {
    return { ok: false as const };
  }
});
</script>

<template>
  <div class="tool-grid">
    <section class="hy-panel">
      <div class="hy-panel__head">
        <h2>{{ t("common.tool.input") }}</h2>
      </div>
      <p class="hy-note">{{ t("tools.numfmt.hint") }}</p>
      <div class="hy-field hy-field--plain">
        <label for="numfmt-input">{{ t("tools.numfmt.name") }}</label>
        <input id="numfmt-input" v-model="input" class="hy-input" type="text" inputmode="decimal" spellcheck="false" />
      </div>
      <p v-if="!result.ok" class="hy-error" role="alert">{{ t("tools.numfmt.invalid") }}</p>
    </section>

    <section class="hy-panel">
      <div class="hy-panel__head">
        <h2>{{ t("common.tool.output") }}</h2>
      </div>
      <dl v-if="result.ok" class="hy-kv">
        <dt>{{ t("tools.numfmt.name") }}</dt>
        <dd class="hy-code">{{ result.grouped }}</dd>
        <dt>{{ t("tools.numfmt.wan") }}</dt>
        <dd class="hy-code">{{ result.wan }}</dd>
      </dl>
      <p v-else class="hy-note">—</p>
    </section>
  </div>
</template>
