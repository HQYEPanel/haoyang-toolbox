<script setup lang="ts">
import { computed, ref } from "vue";
import { useI18n } from "vue-i18n";
import { CopyButton } from "@haoyang/ui";
import { expandIpv4Range } from "@haoyang/net-tools";

const { t } = useI18n();

const from = ref("192.168.1.0");
const to = ref("192.168.1.255");

const evaluated = computed<{ cidrs: string[]; error: string }>(() => {
  if (from.value.trim() === "" || to.value.trim() === "") return { cidrs: [], error: "" };
  try {
    return { cidrs: expandIpv4Range(from.value, to.value), error: "" };
  } catch (err) {
    return {
      cidrs: [],
      error: err instanceof Error && err.message === "order" ? t("tools.iprange.order") : t("tools.iprange.invalid"),
    };
  }
});

const output = computed(() => evaluated.value.cidrs.join("\n"));
</script>

<template>
  <div class="tool-grid">
    <section class="hy-panel">
      <div class="hy-panel__head">
        <h2>{{ t("common.tool.input") }}</h2>
      </div>
      <div class="hy-field hy-field--plain">
        <label for="iprange-from">{{ t("tools.iprange.from") }}</label>
        <input
          id="iprange-from"
          v-model="from"
          class="hy-input"
          style="font-family: var(--hy-mono)"
          type="text"
          autocomplete="off"
          spellcheck="false"
        />
      </div>
      <div class="hy-field hy-field--plain">
        <label for="iprange-to">{{ t("tools.iprange.to") }}</label>
        <input
          id="iprange-to"
          v-model="to"
          class="hy-input"
          style="font-family: var(--hy-mono)"
          type="text"
          autocomplete="off"
          spellcheck="false"
        />
      </div>
      <p v-if="evaluated.error" class="hy-error" role="alert">{{ evaluated.error }}</p>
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
      <ol v-if="evaluated.cidrs.length" class="hy-hits">
        <li v-for="cidr in evaluated.cidrs" :key="cidr">{{ cidr }}</li>
      </ol>
      <p v-else class="hy-note">—</p>
    </section>
  </div>
</template>
