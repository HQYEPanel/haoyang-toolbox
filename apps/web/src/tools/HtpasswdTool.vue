<script setup lang="ts">
import { computed, ref, watch } from "vue";
import { useI18n } from "vue-i18n";
import { CopyButton } from "@haoyang/ui";
import { generateHtpasswd, type HtpasswdScheme, type HtpasswdResult } from "@haoyang/file-tools";

const { t } = useI18n();

const SCHEMES: HtpasswdScheme[] = ["apr1", "sha1", "plain"];

const user = ref("");
const password = ref("");
const scheme = ref<HtpasswdScheme>("apr1");
const salt = ref("");
const result = ref<HtpasswdResult | null>(null);

watch([user, password, scheme, salt], () => {
  result.value = null;
});

const errorText = computed(() => {
  const r = result.value;
  if (!r || r.ok) return "";
  if (r.error === "user") return t("tools.htpasswd.errors.user");
  if (r.error === "empty-password") return t("tools.htpasswd.errors.emptyPassword");
  if (r.error === "invalid-salt") return t("tools.htpasswd.errors.invalidSalt");
  return t("tools.htpasswd.errors.generic");
});

function generate(): void {
  const trimmedSalt = salt.value.trim();
  result.value = generateHtpasswd(user.value, password.value, scheme.value, trimmedSalt === "" ? undefined : trimmedSalt);
}
</script>

<template>
  <div class="tool-grid">
    <section class="hy-panel">
      <div class="hy-panel__head">
        <h2>{{ t("tools.htpasswd.title") }}</h2>
      </div>
      <div class="hy-seg" role="group" :aria-label="t('tools.htpasswd.schemeLabel')">
        <button
          v-for="item in SCHEMES"
          :id="`hp-scheme-${item}`"
          :key="item"
          type="button"
          class="hy-btn"
          :class="{ 'hy-btn--active': scheme === item }"
          :aria-pressed="scheme === item"
          @click="scheme = item"
        >
          {{ t(`tools.htpasswd.schemes.${item}`) }}
        </button>
      </div>
      <p class="hy-note" id="hp-scheme-note">{{ t(`tools.htpasswd.schemeNotes.${scheme}`) }}</p>

      <div class="hy-field hy-field--plain">
        <label for="hp-user">{{ t("tools.htpasswd.user") }}</label>
        <input
          id="hp-user"
          v-model="user"
          class="hy-input"
          type="text"
          autocomplete="off"
          spellcheck="false"
          :placeholder="t('tools.htpasswd.userPlaceholder')"
        />
      </div>
      <div class="hy-field hy-field--plain">
        <label for="hp-pass">{{ t("tools.htpasswd.password") }}</label>
        <input
          id="hp-pass"
          v-model="password"
          class="hy-input"
          type="text"
          autocomplete="off"
          spellcheck="false"
          :placeholder="t('tools.htpasswd.passwordPlaceholder')"
        />
      </div>
      <div v-if="scheme === 'apr1'" class="hy-field hy-field--plain">
        <label for="hp-salt">{{ t("tools.htpasswd.salt") }}</label>
        <input
          id="hp-salt"
          v-model="salt"
          class="hy-input hy-code"
          type="text"
          autocomplete="off"
          spellcheck="false"
          maxlength="8"
          :placeholder="t('tools.htpasswd.saltPlaceholder')"
        />
      </div>
      <button type="button" class="hy-btn" id="hp-generate" @click="generate">{{ t("common.tool.actions.generate") }}</button>
    </section>

    <section class="hy-panel">
      <div class="hy-panel__head">
        <h2>{{ t("common.tool.output") }}</h2>
        <CopyButton
          :text="result?.ok ? result.line : ''"
          :label="t('common.tool.actions.copy')"
          :copied-label="t('common.tool.actions.copied')"
          :failed-label="t('common.tool.actions.copyFailed')"
        />
      </div>
      <p v-if="!result" class="hy-note" id="hp-empty">{{ t("tools.htpasswd.empty") }}</p>
      <p v-else-if="!result.ok" class="hy-error" role="alert" id="hp-error">{{ errorText }}</p>
      <template v-else>
        <pre id="hp-output" class="hy-code hp-output">{{ result.line }}</pre>
        <p v-if="result.salt" class="hy-note" id="hp-salt-used">{{ t("tools.htpasswd.saltUsed", { salt: result.salt }) }}</p>
        <p class="hy-note">{{ t("tools.htpasswd.usage") }}</p>
      </template>
    </section>
  </div>
</template>

<style scoped>
.hp-output {
  margin: 0;
  padding: 14px 16px;
  white-space: pre-wrap;
  word-break: break-all;
  font-size: 13px;
  line-height: 1.65;
}
</style>
