<script setup lang="ts">
import { computed, ref } from "vue";
import { useI18n } from "vue-i18n";
import { identifyExpress } from "@haoyang/life-tools";

const { t } = useI18n();

const q = ref("SF1234567890123");

const parsed = computed<{ number: string; rows: { label: string; value: string }[]; error: string }>(() => {
  const raw = q.value.trim();
  if (!raw) return { number: "", rows: [], error: "" };
  try {
    const result = identifyExpress(raw);
    if (!result.matches.length) {
      return {
        number: result.number,
        rows: [{ label: t("tools.kuaidi.carrier"), value: t("tools.kuaidi.unknown") }],
        error: "",
      };
    }
    const rows = result.matches.map((match, index) => ({
      label: index === 0 ? t("tools.kuaidi.carrier") : `${t("tools.kuaidi.alt")} ${index}`,
      value: `${t(`tools.kuaidi.${match.nameKey}`)} · ${t(`tools.kuaidi.conf.${match.confidence}`)}`,
    }));
    return { number: result.number, rows, error: "" };
  } catch {
    return { number: "", rows: [], error: t("tools.kuaidi.invalid") };
  }
});
</script>

<template>
  <div class="tool-stack">
    <section class="hy-panel">
      <div class="hy-panel__head">
        <h2>{{ t("tools.kuaidi.name") }}</h2>
      </div>
      <p class="hy-note">{{ t("tools.kuaidi.hint") }}</p>
      <div class="hy-field hy-field--plain">
        <label for="kuaidi-input">{{ t("tools.kuaidi.number") }}</label>
        <input
          id="kuaidi-input"
          v-model="q"
          class="hy-input hy-code"
          type="text"
          spellcheck="false"
          autocomplete="off"
          :placeholder="t('tools.kuaidi.placeholder')"
        />
      </div>
      <p v-if="parsed.error" class="hy-error" role="alert">{{ parsed.error }}</p>
      <dl v-else-if="parsed.number" id="kuaidi-result" class="hy-kv kuaidi-kv">
        <dt>{{ t("tools.kuaidi.number") }}</dt>
        <dd class="hy-code">{{ parsed.number }}</dd>
        <template v-for="row in parsed.rows" :key="row.label">
          <dt>{{ row.label }}</dt>
          <dd>{{ row.value }}</dd>
        </template>
      </dl>
      <p v-if="parsed.number" class="hy-note kuaidi-note">{{ t("tools.kuaidi.note") }}</p>
    </section>
  </div>
</template>

<style scoped>
.kuaidi-kv {
  margin-top: 12px;
}
.kuaidi-note {
  margin-top: 10px;
}
</style>
