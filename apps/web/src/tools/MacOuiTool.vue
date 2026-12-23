<script setup lang="ts">
import { computed, ref } from "vue";
import { useI18n } from "vue-i18n";
import { lookupMacVendor, ouiCount } from "@haoyang/file-tools";

const { t } = useI18n();

const input = ref("00:1A:2B:3C:4D:5E");

const parsed = computed<{ rows: { label: string; value: string }[]; error: string }>(() => {
  const raw = input.value.trim();
  if (!raw) return { rows: [], error: "" };
  try {
    const info = lookupMacVendor(raw);
    return {
      rows: [
        { label: t("tools.macoui.vendor"), value: info.vendor || t("tools.macoui.unknown") },
        { label: t("tools.macoui.mac"), value: info.formatted },
        { label: t("tools.macoui.oui"), value: (info.oui.match(/.{1,2}/g) || [info.oui]).join(":") },
      ],
      error: "",
    };
  } catch {
    return { rows: [], error: t("tools.macoui.invalid") };
  }
});
</script>

<template>
  <div class="tool-stack">
    <section class="hy-panel">
      <div class="hy-panel__head">
        <h2>{{ t("common.tool.input") }}</h2>
      </div>
      <p class="hy-note">{{ t("tools.macoui.hint", { count: ouiCount() }) }}</p>
      <div class="hy-field hy-field--plain">
        <label for="macoui-input">{{ t("tools.macoui.mac") }}</label>
        <input
          id="macoui-input"
          v-model="input"
          class="hy-input hy-code"
          type="text"
          :placeholder="t('tools.macoui.placeholder')"
          autocomplete="off"
          spellcheck="false"
        />
      </div>
    </section>

    <section class="hy-panel">
      <div class="hy-panel__head">
        <h2>{{ t("common.tool.output") }}</h2>
      </div>
      <p v-if="parsed.error" class="hy-error" role="alert">{{ parsed.error }}</p>
      <dl v-else-if="parsed.rows.length" class="hy-kv">
        <template v-for="row in parsed.rows" :key="row.label">
          <dt>{{ row.label }}</dt>
          <dd class="hy-code">{{ row.value }}</dd>
        </template>
      </dl>
      <p v-else class="hy-note">—</p>
      <p class="hy-note">{{ t("tools.macoui.note") }}</p>
    </section>
  </div>
</template>
