<script setup lang="ts">
import { computed, ref } from "vue";
import { useI18n } from "vue-i18n";
import { CopyButton } from "@haoyang/ui";
import {
  generateRsaKeyPair,
  maxPlaintextBytes,
  rsaDecrypt,
  rsaEncrypt,
  type RsaModulusBits,
} from "@haoyang/file-tools";

const { t } = useI18n();

const BITS: RsaModulusBits[] = [2048, 3072, 4096];

const bits = ref<RsaModulusBits>(2048);
const busy = ref<"none" | "key" | "encrypt" | "decrypt">("none");
const keyError = ref("");
const publicKey = ref("");
const privateKey = ref("");
const plain = ref("你好，RSA 加密！");
const cipher = ref("");
const encryptError = ref("");
const decryptInput = ref("");
const decryptError = ref("");
const decryptOut = ref("");
const decryptDone = ref(false);

const maxBytes = computed(() => maxPlaintextBytes(Number(bits.value)));
const plainBytes = computed(() => new TextEncoder().encode(plain.value).length);
const busyAny = computed(() => busy.value !== "none");

async function generate(): Promise<void> {
  if (busy.value !== "none") return;
  busy.value = "key";
  keyError.value = "";
  encryptError.value = "";
  decryptError.value = "";
  try {
    const pair = await generateRsaKeyPair(bits.value);
    publicKey.value = pair.publicKeyPem;
    privateKey.value = pair.privateKeyPem;
    cipher.value = "";
    decryptOut.value = "";
  } catch (err) {
    const code = err instanceof Error ? err.message : "";
    keyError.value = code === "unsupported" ? t("tools.rsa-crypt.errUnsupported") : t("tools.rsa-crypt.errGenerate");
  } finally {
    busy.value = "none";
  }
}

async function encrypt(): Promise<void> {
  if (busy.value !== "none") return;
  encryptError.value = "";
  cipher.value = "";
  if (!publicKey.value.trim()) {
    encryptError.value = t("tools.rsa-crypt.errNoPublic");
    return;
  }
  busy.value = "encrypt";
  try {
    cipher.value = await rsaEncrypt(plain.value, publicKey.value);
  } catch (err) {
    const code = err instanceof Error ? err.message : "";
    encryptError.value =
      code === "toolarge"
        ? t("tools.rsa-crypt.errTooLarge")
        : code === "pem"
          ? t("tools.rsa-crypt.errPem")
          : t("tools.rsa-crypt.errEncrypt");
  } finally {
    busy.value = "none";
  }
}

function useCipherForDecrypt(): void {
  if (!cipher.value) return;
  decryptInput.value = cipher.value;
  decryptError.value = "";
  decryptDone.value = false;
}

async function decrypt(): Promise<void> {
  if (busy.value !== "none") return;
  decryptError.value = "";
  decryptOut.value = "";
  decryptDone.value = false;
  if (!privateKey.value.trim()) {
    decryptError.value = t("tools.rsa-crypt.errNoPrivate");
    return;
  }
  busy.value = "decrypt";
  try {
    decryptOut.value = await rsaDecrypt(decryptInput.value, privateKey.value);
    decryptDone.value = true;
  } catch (err) {
    const code = err instanceof Error ? err.message : "";
    decryptError.value =
      code === "cipher" ? t("tools.rsa-crypt.errCipher") : code === "pem" ? t("tools.rsa-crypt.errPem") : t("tools.rsa-crypt.errDecrypt");
  } finally {
    busy.value = "none";
  }
}
</script>

<template>
  <div class="tool-grid">
    <section class="hy-panel">
      <div class="hy-panel__head">
        <h2>{{ t("tools.rsa-crypt.keyTitle") }}</h2>
      </div>
      <p class="hy-note">{{ t("tools.rsa-crypt.hint") }}</p>
      <div class="rsa-row">
        <div class="hy-field hy-field--plain rsa-bits">
          <label for="rsa-bits">{{ t("tools.rsa-crypt.bitsLabel") }}</label>
          <select id="rsa-bits" v-model="bits" class="hy-select" :disabled="busyAny">
            <option v-for="n in BITS" :key="n" :value="n">{{ n }} bit</option>
          </select>
        </div>
        <button id="rsa-generate" type="button" class="hy-btn hy-btn--primary" :disabled="busyAny" @click="generate">
          {{ busy === "key" ? t("tools.rsa-crypt.generating") : t("tools.rsa-crypt.generate") }}
        </button>
      </div>
      <p v-if="keyError" id="rsa-error" class="hy-error" role="alert">{{ keyError }}</p>
      <p class="hy-note">{{ t("tools.rsa-crypt.maxNote", { n: maxBytes }) }}</p>

      <div class="rsa-key-head">
        <label for="rsa-pub">{{ t("tools.rsa-crypt.publicKeyLabel") }}</label>
        <CopyButton
          :text="publicKey"
          :label="t('common.tool.actions.copy')"
          :copied-label="t('common.tool.actions.copied')"
          :failed-label="t('common.tool.actions.copyFailed')"
          :disabled="!publicKey"
        />
      </div>
      <textarea
        id="rsa-pub"
        class="hy-textarea hy-result--mono"
        rows="5"
        readonly
        spellcheck="false"
        :placeholder="t('tools.rsa-crypt.keyPlaceholder')"
        :value="publicKey"
      />

      <div class="rsa-key-head">
        <label for="rsa-priv">{{ t("tools.rsa-crypt.privateKeyLabel") }}</label>
        <CopyButton
          :text="privateKey"
          :label="t('common.tool.actions.copy')"
          :copied-label="t('common.tool.actions.copied')"
          :failed-label="t('common.tool.actions.copyFailed')"
          :disabled="!privateKey"
        />
      </div>
      <textarea
        id="rsa-priv"
        class="hy-textarea hy-result--mono"
        rows="7"
        readonly
        spellcheck="false"
        :placeholder="t('tools.rsa-crypt.keyPlaceholder')"
        :value="privateKey"
      />
      <p class="hy-note">{{ t("tools.rsa-crypt.note") }}</p>
    </section>

    <section class="hy-panel">
      <div class="hy-panel__head">
        <h2>{{ t("tools.rsa-crypt.encryptTitle") }}</h2>
      </div>
      <div class="hy-field hy-field--plain">
        <label for="rsa-plain">{{ t("tools.rsa-crypt.plainLabel") }}</label>
        <textarea
          id="rsa-plain"
          v-model="plain"
          class="hy-textarea"
          rows="3"
          spellcheck="false"
          :placeholder="t('tools.rsa-crypt.plainPlaceholder')"
        />
      </div>
      <p id="rsa-bytes" class="hy-note hy-code">{{ t("tools.rsa-crypt.byteHint", { used: plainBytes, max: maxBytes }) }}</p>
      <button id="rsa-encrypt" type="button" class="hy-btn hy-btn--primary" :disabled="busyAny" @click="encrypt">
        {{ busy === "encrypt" ? t("tools.rsa-crypt.encrypting") : t("tools.rsa-crypt.encrypt") }}
      </button>
      <p v-if="encryptError" id="rsa-encrypt-error" class="hy-error" role="alert">{{ encryptError }}</p>
      <div class="rsa-key-head">
        <label for="rsa-cipher">{{ t("tools.rsa-crypt.cipherLabel") }}</label>
        <div class="rsa-actions">
          <CopyButton
            :text="cipher"
            :label="t('common.tool.actions.copy')"
            :copied-label="t('common.tool.actions.copied')"
            :failed-label="t('common.tool.actions.copyFailed')"
            :disabled="!cipher"
          />
          <button id="rsa-fill" type="button" class="hy-btn hy-btn--ghost" :disabled="!cipher" @click="useCipherForDecrypt">
            {{ t("tools.rsa-crypt.fillDecrypt") }}
          </button>
        </div>
      </div>
      <textarea
        id="rsa-cipher"
        class="hy-textarea hy-result--mono"
        rows="4"
        readonly
        spellcheck="false"
        :placeholder="t('tools.rsa-crypt.cipherPlaceholder')"
        :value="cipher"
      />

      <div class="hy-panel__head rsa-sub-head">
        <h2>{{ t("tools.rsa-crypt.decryptTitle") }}</h2>
      </div>
      <div class="hy-field hy-field--plain">
        <label for="rsa-decrypt-input">{{ t("tools.rsa-crypt.decryptInputLabel") }}</label>
        <textarea
          id="rsa-decrypt-input"
          v-model="decryptInput"
          class="hy-textarea hy-result--mono"
          rows="4"
          spellcheck="false"
          :placeholder="t('tools.rsa-crypt.decryptPlaceholder')"
        />
      </div>
      <button id="rsa-decrypt" type="button" class="hy-btn hy-btn--primary" :disabled="busyAny" @click="decrypt">
        {{ busy === "decrypt" ? t("tools.rsa-crypt.decrypting") : t("tools.rsa-crypt.decrypt") }}
      </button>
      <p v-if="decryptError" id="rsa-decrypt-error" class="hy-error" role="alert">{{ decryptError }}</p>
      <div v-if="decryptDone" class="hy-field hy-field--plain rsa-out-field">
        <label>{{ t("tools.rsa-crypt.decryptResultLabel") }}</label>
        <pre id="rsa-decrypt-out" class="hy-result hy-result--mono rsa-out">{{ decryptOut || t("tools.rsa-crypt.decryptEmptyResult") }}</pre>
      </div>
      <p v-else id="rsa-decrypt-empty" class="hy-note">{{ t("tools.rsa-crypt.decryptEmpty") }}</p>
    </section>
  </div>
</template>

<style scoped>
.rsa-row {
  display: flex;
  align-items: flex-end;
  flex-wrap: wrap;
  gap: 12px;
  margin-bottom: 6px;
}
.rsa-bits {
  flex: 0 0 140px;
}
.rsa-key-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  margin: 12px 0 4px;
}
.rsa-key-head label {
  font-weight: 600;
}
.rsa-actions {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 8px;
}
.rsa-sub-head {
  margin-top: 20px;
}
.rsa-out-field {
  margin-top: 10px;
}
.rsa-out {
  margin: 0;
  padding: 10px 12px;
  white-space: pre-wrap;
  word-break: break-word;
}
</style>
