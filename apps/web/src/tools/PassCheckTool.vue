<script setup lang="ts">
import { computed, ref } from "vue";
import { useI18n } from "vue-i18n";
import { passwordStrength, type PasswordStrengthResult } from "@haoyang/life-tools";

const { t } = useI18n();

const password = ref("");

const parsed = computed<{ result: PasswordStrengthResult | null }>(() => {
  if (!password.value) return { result: null };
  return { result: passwordStrength(password.value) };
});

const rows = computed(() => {
  const r = parsed.value.result;
  if (!r) return [];
  const labels = [
    t("tools.passcheck.veryWeak"),
    t("tools.passcheck.weak"),
    t("tools.passcheck.ok"),
    t("tools.passcheck.strong"),
    t("tools.passcheck.veryStrong"),
  ];
  return [
    { label: t("tools.passcheck.level"), value: labels[r.score] ?? labels[0] },
    { label: t("tools.passcheck.entropy"), value: `${r.entropy} bits` },
    { label: t("tools.passcheck.classes"), value: String(r.classes) },
  ];
});
</script>

<template>
  <div class="tool-grid">
    <section class="hy-panel">
      <div class="hy-panel__head">
        <h2>{{ t("common.tool.input") }}</h2>
      </div>
      <div class="hy-field hy-field--plain">
        <label for="passcheck-input">{{ t("tools.passcheck.input") }}</label>
        <input id="passcheck-input" v-model="password" class="hy-input" type="password" autocomplete="off" spellcheck="false" />
      </div>
    </section>

    <section class="hy-panel">
      <div class="hy-panel__head">
        <h2>{{ t("common.tool.output") }}</h2>
      </div>
      <dl v-if="parsed.result" class="hy-kv">
        <template v-for="row in rows" :key="row.label">
          <dt>{{ row.label }}</dt>
          <dd class="hy-code">{{ row.value }}</dd>
        </template>
      </dl>
      <p v-else class="hy-note">{{ t("tools.passcheck.hint") }}</p>
    </section>
  </div>
</template>
