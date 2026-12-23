<script setup lang="ts">
import { computed, ref } from "vue";
import { useI18n } from "vue-i18n";
import { CopyButton } from "@haoyang/ui";
import { parseSubnet } from "@haoyang/net-tools";

const { t } = useI18n();

const INFO_KEYS = [
  "cidr",
  "ip",
  "network",
  "broadcast",
  "mask",
  "wildcard",
  "prefix",
  "first",
  "last",
  "hosts",
] as const;

const input = ref("192.168.1.10/24");

const parsed = computed<{ rows: { labelKey: string; value: string }[]; error: string }>(() => {
  if (input.value.trim() === "") return { rows: [], error: "" };
  try {
    const info = parseSubnet(input.value);
    return {
      rows: INFO_KEYS.map((key) => ({ labelKey: `tools.subnet.${key}`, value: String(info[key]) })),
      error: "",
    };
  } catch {
    return { rows: [], error: t("tools.subnet.invalid") };
  }
});

const summary = computed(() =>
  parsed.value.rows.map((row) => `${t(row.labelKey)}: ${row.value}`).join("\n"),
);
</script>

<template>
  <div class="tool-grid">
    <section class="hy-panel">
      <div class="hy-panel__head">
        <h2>{{ t("common.tool.input") }}</h2>
      </div>
      <div class="hy-field hy-field--plain">
        <label for="subnet-input">{{ t("tools.subnet.input") }}</label>
        <input
          id="subnet-input"
          v-model="input"
          class="hy-input"
          style="font-family: var(--hy-mono)"
          type="text"
          autocomplete="off"
          spellcheck="false"
          :placeholder="t('tools.subnet.placeholder')"
        />
      </div>
      <p v-if="parsed.error" class="hy-error" role="alert">{{ parsed.error }}</p>
    </section>

    <section class="hy-panel">
      <div class="hy-panel__head">
        <h2>{{ t("common.tool.output") }}</h2>
        <CopyButton
          :text="summary"
          :label="t('common.tool.actions.copy')"
          :copied-label="t('common.tool.actions.copied')"
          :failed-label="t('common.tool.actions.copyFailed')"
          :disabled="parsed.rows.length === 0"
        />
      </div>
      <dl v-if="parsed.rows.length" class="hy-kv">
        <template v-for="row in parsed.rows" :key="row.labelKey">
          <dt>{{ t(row.labelKey) }}</dt>
          <dd class="hy-code">{{ row.value }}</dd>
        </template>
      </dl>
      <p v-else class="hy-note">—</p>
    </section>
  </div>
</template>
