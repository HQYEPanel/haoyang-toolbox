<script setup lang="ts">
import { computed, ref } from "vue";
import { useI18n } from "vue-i18n";
import { RSA_MAX_PRIME, rsaLab, type RsaLabResult } from "@haoyang/science-tools";

const { t } = useI18n();

const pInput = ref("61");
const qInput = ref("53");
const eInput = ref("17");
const mInput = ref("65");

function readInt(text: string): number | null {
  const value = text.trim();
  if (!/^-?\d+$/.test(value)) return null;
  return Number(value);
}

const ERROR_CODES = [
  "notPrimeP",
  "notPrimeQ",
  "samePrime",
  "primeTooLarge",
  "expRange",
  "expCoprime",
  "messageRange",
] as const;

const result = computed<{ error: string; data: RsaLabResult | null }>(() => {
  const p = readInt(pInput.value);
  const q = readInt(qInput.value);
  const e = readInt(eInput.value);
  const m = readInt(mInput.value);
  if (p === null || q === null || e === null || m === null) {
    return { error: t("tools.rsa-lab.errors.input"), data: null };
  }
  try {
    return { error: "", data: rsaLab(p, q, e, m) };
  } catch (err) {
    const code = err instanceof Error ? err.message : "";
    if ((ERROR_CODES as readonly string[]).includes(code)) {
      return { error: t(`tools.rsa-lab.errors.${code}`, { max: RSA_MAX_PRIME }), data: null };
    }
    return { error: t("tools.rsa-lab.errors.input"), data: null };
  }
});
</script>

<template>
  <div class="tool-stack">
    <section class="hy-panel">
      <div class="hy-panel__head">
        <h2>{{ t("tools.rsa-lab.name") }}</h2>
      </div>
      <p class="hy-note">{{ t("tools.rsa-lab.hint") }}</p>
      <div class="hy-form-row">
        <div class="hy-field hy-field--plain">
          <label for="rsa-p">{{ t("tools.rsa-lab.fields.p") }}</label>
          <input id="rsa-p" v-model="pInput" class="hy-input" type="text" inputmode="numeric" autocomplete="off" spellcheck="false" />
        </div>
        <div class="hy-field hy-field--plain">
          <label for="rsa-q">{{ t("tools.rsa-lab.fields.q") }}</label>
          <input id="rsa-q" v-model="qInput" class="hy-input" type="text" inputmode="numeric" autocomplete="off" spellcheck="false" />
        </div>
        <div class="hy-field hy-field--plain">
          <label for="rsa-e">{{ t("tools.rsa-lab.fields.e") }}</label>
          <input id="rsa-e" v-model="eInput" class="hy-input" type="text" inputmode="numeric" autocomplete="off" spellcheck="false" />
        </div>
        <div class="hy-field hy-field--plain">
          <label for="rsa-m">{{ t("tools.rsa-lab.fields.m") }}</label>
          <input id="rsa-m" v-model="mInput" class="hy-input" type="text" inputmode="numeric" autocomplete="off" spellcheck="false" />
        </div>
      </div>
      <p v-if="result.error" id="rsa-error" class="hy-error" role="alert">{{ result.error }}</p>
      <dl v-else-if="result.data" id="rsa-result" class="hy-kv rsa-kv">
        <dt>{{ t("tools.rsa-lab.outputs.n") }}</dt>
        <dd><code id="rsa-n" class="hy-code">{{ result.data.n }}</code></dd>
        <dt>{{ t("tools.rsa-lab.outputs.phi") }}</dt>
        <dd><code id="rsa-phi" class="hy-code">{{ result.data.phi }}</code></dd>
        <dt>{{ t("tools.rsa-lab.outputs.d") }}</dt>
        <dd><code id="rsa-d" class="hy-code">{{ result.data.d }}</code></dd>
        <dt>{{ t("tools.rsa-lab.outputs.ciphertext") }}</dt>
        <dd><code id="rsa-c" class="hy-code">{{ result.data.ciphertext }}</code></dd>
        <dt>{{ t("tools.rsa-lab.outputs.decrypted") }}</dt>
        <dd><code id="rsa-dec" class="hy-code">{{ result.data.decrypted }}</code></dd>
        <dt>{{ t("tools.rsa-lab.outputs.product") }}</dt>
        <dd><code id="rsa-prod" class="hy-code">{{ result.data.productMod }}</code></dd>
        <dt>{{ t("tools.rsa-lab.outputs.consistent") }}</dt>
        <dd>
          <span id="rsa-check" class="rsa-badge" :class="result.data.consistent ? 'rsa-badge--ok' : 'rsa-badge--bad'">
            {{ result.data.consistent ? t("tools.rsa-lab.consistentYes") : t("tools.rsa-lab.consistentNo") }}
          </span>
        </dd>
      </dl>
      <p class="hy-note">{{ t("tools.rsa-lab.note") }}</p>
    </section>
  </div>
</template>

<style scoped>
.rsa-kv {
  margin-top: 10px;
  max-width: 520px;
}
.rsa-badge {
  display: inline-block;
  padding: 2px 10px;
  border-radius: 999px;
  font-size: 13px;
  font-weight: 600;
}
.rsa-badge--ok {
  background: var(--hy-add-bg);
  color: var(--hy-add-text);
}
.rsa-badge--bad {
  background: var(--hy-danger-soft);
  color: var(--hy-danger);
}
</style>
