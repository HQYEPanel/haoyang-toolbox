<script setup lang="ts">
import { ref } from "vue";
import { useI18n } from "vue-i18n";
import { CopyButton } from "@haoyang/ui";
import { randomPorts } from "@haoyang/net-tools";

const { t } = useI18n();

type PortRange = "ephemeral" | "user" | "all";

const RANGES: Record<PortRange, [number, number]> = {
  ephemeral: [49152, 65535],
  user: [1024, 49151],
  all: [1, 65535],
};

const range = ref<PortRange>("ephemeral");
const count = ref(8);
const output = ref("");

function generate(): void {
  const n = Math.min(50, Math.max(1, Math.trunc(Number(count.value) || 1)));
  count.value = n;
  const [lo, hi] = RANGES[range.value];
  output.value = randomPorts(n, lo, hi).join("\n");
}
</script>

<template>
  <div class="tool-grid">
    <section class="hy-panel">
      <div class="hy-panel__head">
        <h2>{{ t("common.tool.input") }}</h2>
      </div>
      <div class="hy-field hy-field--plain">
        <label for="randport-range">{{ t("tools.randport.range") }}</label>
        <select id="randport-range" v-model="range" class="hy-select">
          <option value="ephemeral">{{ t("tools.randport.ephemeral") }}</option>
          <option value="user">{{ t("tools.randport.user") }}</option>
          <option value="all">{{ t("tools.randport.all") }}</option>
        </select>
      </div>
      <div class="hy-field hy-field--plain">
        <label for="randport-count">{{ t("tools.randport.count") }}</label>
        <input
          id="randport-count"
          v-model.number="count"
          class="hy-input"
          type="number"
          min="1"
          max="50"
          inputmode="numeric"
        />
      </div>
      <div class="hy-seg">
        <button type="button" class="hy-btn hy-btn--primary" @click="generate">
          {{ t("common.tool.actions.generate") }}
        </button>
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
      <textarea
        class="hy-textarea"
        :value="output"
        :aria-label="t('common.tool.output')"
        readonly
        spellcheck="false"
      />
    </section>
  </div>
</template>
