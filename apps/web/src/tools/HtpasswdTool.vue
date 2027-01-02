<script setup lang="ts">
import { computed, onBeforeUnmount, ref, watch } from "vue";
import { useI18n } from "vue-i18n";
import { CopyButton } from "@haoyang/ui";
import {
  generateHtpasswd,
  HTPASSWD_BCRYPT_COST_DEFAULT,
  HTPASSWD_BCRYPT_COST_MAX,
  HTPASSWD_BCRYPT_COST_MIN,
  HTPASSWD_BCRYPT_SALT_LENGTH,
  type HtpasswdScheme,
  type HtpasswdResult,
} from "@haoyang/file-tools";

const { t } = useI18n();

const SCHEMES: HtpasswdScheme[] = ["apr1", "bcrypt", "sha1", "plain"];

const user = ref("");
const password = ref("");
const scheme = ref<HtpasswdScheme>("apr1");
const salt = ref("");
const cost = ref<number | string>(HTPASSWD_BCRYPT_COST_DEFAULT);
const result = ref<HtpasswdResult | null>(null);

let timer: ReturnType<typeof setTimeout> | undefined;

const errorText = computed(() => {
  const r = result.value;
  if (!r || r.ok) return "";
  if (r.error === "user") return t("tools.htpasswd.errors.user");
  if (r.error === "empty-password") return t("tools.htpasswd.errors.emptyPassword");
  if (r.error === "invalid-salt") return t("tools.htpasswd.errors.invalidSalt");
  if (r.error === "invalid-cost") return t("tools.htpasswd.errors.invalidCost");
  return t("tools.htpasswd.errors.generic");
});

const saltMaxLength = computed(() => (scheme.value === "bcrypt" ? HTPASSWD_BCRYPT_SALT_LENGTH : 8));

function generate(): void {
  if (timer !== undefined) {
    clearTimeout(timer);
    timer = undefined;
  }
  const trimmedSalt = salt.value.trim();
  const rawCost = String(cost.value).trim();
  const parsedCost = rawCost === "" ? Number.NaN : Number(rawCost);
  result.value = generateHtpasswd(
    user.value,
    password.value,
    scheme.value,
    trimmedSalt === "" ? undefined : trimmedSalt,
    scheme.value === "bcrypt" ? parsedCost : undefined
  );
}

function scheduleGenerate(): void {
  result.value = null;
  if (timer !== undefined) clearTimeout(timer);
  timer = setTimeout(() => {
    timer = undefined;
    generate();
  }, 120);
}

watch([user, password, scheme, salt, cost], scheduleGenerate);
watch(scheme, () => {
  salt.value = "";
});

onBeforeUnmount(() => {
  if (timer !== undefined) clearTimeout(timer);
});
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
      <div v-if="scheme === 'apr1' || scheme === 'bcrypt'" class="hy-field hy-field--plain">
        <label for="hp-salt">{{ t(scheme === "bcrypt" ? "tools.htpasswd.bcryptSalt" : "tools.htpasswd.salt") }}</label>
        <input
          id="hp-salt"
          v-model="salt"
          class="hy-input hy-code"
          type="text"
          autocomplete="off"
          spellcheck="false"
          :maxlength="saltMaxLength"
          :placeholder="t(scheme === 'bcrypt' ? 'tools.htpasswd.bcryptSaltPlaceholder' : 'tools.htpasswd.saltPlaceholder')"
        />
      </div>
      <div v-if="scheme === 'bcrypt'" class="hy-field hy-field--plain">
        <label for="hp-cost">{{ t("tools.htpasswd.cost") }}</label>
        <input
          id="hp-cost"
          v-model="cost"
          class="hy-input"
          type="number"
          inputmode="numeric"
          :min="HTPASSWD_BCRYPT_COST_MIN"
          :max="HTPASSWD_BCRYPT_COST_MAX"
          step="1"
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
        <p v-if="result.cost" class="hy-note" id="hp-cost-used">{{ t("tools.htpasswd.costUsed", { cost: result.cost }) }}</p>
        <p v-if="result.truncated" class="hy-note" id="hp-truncated">{{ t("tools.htpasswd.truncatedNote") }}</p>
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
