<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref, watch } from "vue";
import { useI18n } from "vue-i18n";
import { CopyButton } from "@haoyang/ui";
import { randomTotpSecret, totpCode, totpRemain, totpUri } from "@haoyang/file-tools";

const { t } = useI18n();

const secret = ref("JBSWY3DPEHPK3PXP");
const now = ref(Date.now());
const code = ref("");
const error = ref("");

let timer: number | undefined;
let sequence = 0;

onMounted(() => {
  timer = window.setInterval(() => {
    now.value = Date.now();
  }, 1000);
});

onUnmounted(() => {
  if (timer !== undefined) window.clearInterval(timer);
});

watch(
  [secret, now],
  async () => {
    const current = ++sequence;
    const clean = secret.value.trim();
    if (!clean) {
      code.value = "";
      error.value = "";
      return;
    }
    try {
      const next = await totpCode(clean, now.value);
      if (current !== sequence) return;
      code.value = next;
      error.value = "";
    } catch {
      if (current !== sequence) return;
      code.value = "";
      error.value = t("tools.otp.invalid");
    }
  },
  { immediate: true },
);

const remain = computed(() => totpRemain(now.value));

const uri = computed(() => {
  const clean = secret.value.trim();
  if (!clean || error.value) return "";
  try {
    return totpUri(clean);
  } catch {
    return "";
  }
});

function renewSecret(): void {
  secret.value = randomTotpSecret();
}
</script>

<template>
  <div class="tool-stack">
    <section class="hy-panel">
      <p class="hy-note">{{ t("tools.otp.hint") }}</p>
      <div class="hy-field hy-field--plain">
        <label for="otp-secret">{{ t("tools.otp.secret") }}</label>
        <input
          id="otp-secret"
          v-model="secret"
          class="hy-input"
          type="text"
          autocomplete="off"
          spellcheck="false"
        />
      </div>
      <div class="hy-seg">
        <button type="button" class="hy-btn hy-btn--ghost" @click="renewSecret">
          {{ t("tools.otp.newSecret") }}
        </button>
      </div>
      <p v-if="error" class="hy-error" role="alert">{{ error }}</p>
    </section>

    <section class="hy-panel">
      <div class="hy-panel__head">
        <h2>{{ t("common.tool.output") }}</h2>
      </div>
      <template v-if="code">
        <p class="hy-result hy-result--mono" style="font-size: 30px; letter-spacing: 0.3em; text-align: center" aria-live="polite">
          {{ code }}
        </p>
        <p class="hy-note">{{ t("tools.otp.remain", { n: remain }) }}</p>
      </template>
      <p v-else class="hy-note">—</p>
    </section>

    <section v-if="uri" class="hy-panel">
      <div class="hy-panel__head">
        <h2>{{ t("tools.otp.uri") }}</h2>
        <CopyButton
          :text="uri"
          :label="t('common.tool.actions.copy')"
          :copied-label="t('common.tool.actions.copied')"
          :failed-label="t('common.tool.actions.copyFailed')"
        />
      </div>
      <p class="hy-result hy-result--mono">{{ uri }}</p>
    </section>
  </div>
</template>
