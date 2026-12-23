<script setup lang="ts">
import { computed, ref } from "vue";
import { useI18n } from "vue-i18n";
import { parseIdCard } from "@haoyang/life-tools";

const { t } = useI18n();

const input = ref("");

const info = computed(() => {
  if (!input.value.trim()) return null;
  return parseIdCard(input.value);
});
</script>

<template>
  <div class="tool-grid">
    <section class="hy-panel">
      <div class="hy-panel__head">
        <h2>{{ t("common.tool.input") }}</h2>
        <div class="hy-panel__actions">
          <button type="button" class="hy-btn hy-btn--ghost" :disabled="!input" @click="input = ''">
            {{ t("common.tool.actions.clear") }}
          </button>
        </div>
      </div>
      <p class="hy-note">{{ t("tools.idcard.hint") }}</p>
      <div class="hy-field hy-field--plain">
        <label for="idcard-input">{{ t("tools.idcard.placeholder") }}</label>
        <input
          id="idcard-input"
          v-model="input"
          class="hy-input"
          type="text"
          inputmode="text"
          autocomplete="off"
          spellcheck="false"
          :placeholder="t('tools.idcard.placeholder')"
        />
      </div>
      <p class="hy-note">{{ t("tools.idcard.note") }}</p>
    </section>

    <section class="hy-panel">
      <div class="hy-panel__head">
        <h2>{{ t("common.tool.output") }}</h2>
      </div>
      <dl v-if="info && info.valid" class="hy-kv">
        <dt>{{ t("tools.idcard.region") }}</dt>
        <dd>{{ info.region }}</dd>
        <dt>{{ t("tools.idcard.birthday") }}</dt>
        <dd class="hy-code">{{ info.birthday }}</dd>
        <dt>{{ t("tools.idcard.gender") }}</dt>
        <dd>{{ info.gender === "male" ? t("tools.idcard.male") : t("tools.idcard.female") }}</dd>
        <dt>{{ t("tools.idcard.check") }}</dt>
        <dd>{{ t("tools.idcard.ok") }}</dd>
      </dl>
      <p v-else-if="info" class="hy-error" role="alert">{{ t("tools.idcard.invalid") }}</p>
      <p v-else class="hy-note">—</p>
    </section>
  </div>
</template>
