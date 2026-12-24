<script setup lang="ts">
import { ref } from "vue";
import { useI18n } from "vue-i18n";
import { CopyButton } from "@haoyang/ui";
import { decryptText, encryptText, type SymAlgorithm } from "@haoyang/file-tools";

const { t } = useI18n();

type Mode = "ecb" | "cbc";
type Encoding = "base64" | "hex";
type Format = "text" | "hex";

const algorithm = ref<SymAlgorithm>("des");
const mode = ref<Mode>("ecb");
const encoding = ref<Encoding>("base64");
const keyFormat = ref<Format>("text");
const ivFormat = ref<Format>("text");
const key = ref("12345678");
const iv = ref("");
const input = ref("");
const output = ref("");
const error = ref("");

function run(action: "encrypt" | "decrypt"): void {
  output.value = "";
  error.value = "";
  if (action === "decrypt" && input.value.trim() === "") return;
  try {
    const spec = {
      algorithm: algorithm.value,
      mode: algorithm.value === "rc4" ? undefined : mode.value,
      key: key.value,
      keyFormat: keyFormat.value,
      iv: iv.value,
      ivFormat: ivFormat.value,
      encoding: encoding.value,
    };
    output.value = action === "encrypt" ? encryptText(input.value, spec) : decryptText(input.value, spec);
  } catch (err) {
    const code = err instanceof Error ? err.message : "";
    error.value =
      code === "key"
        ? t("tools.sym-cipher.errKey")
        : code === "hex"
          ? t("tools.sym-cipher.errHex")
          : t("tools.sym-cipher.errInvalid");
  }
}

function fillSample(): void {
  algorithm.value = "des";
  mode.value = "ecb";
  encoding.value = "base64";
  keyFormat.value = "text";
  ivFormat.value = "text";
  key.value = "12345678";
  iv.value = "";
  input.value = t("tools.sym-cipher.sample");
  output.value = "";
  error.value = "";
}

function clearAll(): void {
  input.value = "";
  output.value = "";
  error.value = "";
}
</script>

<template>
  <div class="tool-grid">
    <section class="hy-panel">
      <div class="hy-panel__head">
        <h2>{{ t("common.tool.input") }}</h2>
        <div class="hy-panel__actions">
          <button type="button" class="hy-btn hy-btn--ghost" @click="fillSample">{{ t("common.tool.actions.sample") }}</button>
          <button type="button" class="hy-btn hy-btn--ghost" @click="clearAll">{{ t("common.tool.actions.clear") }}</button>
        </div>
      </div>
      <p class="hy-note">{{ t("tools.sym-cipher.hint") }}</p>
      <div class="hy-form-row">
        <div class="hy-field hy-field--plain">
          <label for="sym-alg">{{ t("tools.sym-cipher.algorithm") }}</label>
          <select id="sym-alg" v-model="algorithm" class="hy-select">
            <option value="des">{{ t("tools.sym-cipher.algDes") }}</option>
            <option value="3des">{{ t("tools.sym-cipher.alg3des") }}</option>
            <option value="rc4">{{ t("tools.sym-cipher.algRc4") }}</option>
          </select>
        </div>
        <div v-if="algorithm !== 'rc4'" class="hy-field hy-field--plain">
          <label for="sym-mode">{{ t("tools.sym-cipher.mode") }}</label>
          <select id="sym-mode" v-model="mode" class="hy-select">
            <option value="ecb">{{ t("tools.sym-cipher.modeEcb") }}</option>
            <option value="cbc">{{ t("tools.sym-cipher.modeCbc") }}</option>
          </select>
        </div>
        <div class="hy-field hy-field--plain">
          <label for="sym-encoding">{{ t("tools.sym-cipher.encoding") }}</label>
          <select id="sym-encoding" v-model="encoding" class="hy-select">
            <option value="base64">{{ t("tools.sym-cipher.formatBase64") }}</option>
            <option value="hex">{{ t("tools.sym-cipher.formatHex") }}</option>
          </select>
        </div>
      </div>
      <div class="hy-form-row">
        <div class="hy-field hy-field--plain">
          <label for="sym-key-format">{{ t("tools.sym-cipher.keyFormat") }}</label>
          <select id="sym-key-format" v-model="keyFormat" class="hy-select">
            <option value="text">{{ t("tools.sym-cipher.formatText") }}</option>
            <option value="hex">{{ t("tools.sym-cipher.formatHex") }}</option>
          </select>
        </div>
        <div class="hy-field hy-field--plain">
          <label for="sym-key">{{ t("tools.sym-cipher.keyLabel") }}</label>
          <input id="sym-key" v-model="key" class="hy-input hy-result--mono" type="text" spellcheck="false" />
        </div>
      </div>
      <div v-if="algorithm !== 'rc4' && mode === 'cbc'" class="hy-form-row">
        <div class="hy-field hy-field--plain">
          <label for="sym-iv-format">{{ t("tools.sym-cipher.ivFormat") }}</label>
          <select id="sym-iv-format" v-model="ivFormat" class="hy-select">
            <option value="text">{{ t("tools.sym-cipher.formatText") }}</option>
            <option value="hex">{{ t("tools.sym-cipher.formatHex") }}</option>
          </select>
        </div>
        <div class="hy-field hy-field--plain">
          <label for="sym-iv">{{ t("tools.sym-cipher.ivLabel") }}</label>
          <input
            id="sym-iv"
            v-model="iv"
            class="hy-input hy-result--mono"
            type="text"
            spellcheck="false"
            :placeholder="t('tools.sym-cipher.ivPlaceholder')"
          />
        </div>
      </div>
      <div class="hy-field hy-field--plain">
        <label for="sym-input">{{ t("tools.sym-cipher.inputLabel") }}</label>
        <textarea
          id="sym-input"
          v-model="input"
          class="hy-textarea hy-result--mono"
          rows="7"
          spellcheck="false"
          :placeholder="t('tools.sym-cipher.placeholder')"
        />
      </div>
      <div class="sym-actions">
        <button id="sym-encrypt" type="button" class="hy-btn hy-btn--primary" @click="run('encrypt')">
          {{ t("tools.sym-cipher.encrypt") }}
        </button>
        <button id="sym-decrypt" type="button" class="hy-btn hy-btn--ghost" @click="run('decrypt')">
          {{ t("tools.sym-cipher.decrypt") }}
        </button>
      </div>
    </section>

    <section class="hy-panel">
      <div class="hy-panel__head">
        <h2>{{ t("common.tool.output") }}</h2>
        <CopyButton
          :text="output"
          :label="t('common.tool.actions.copy')"
          :copied-label="t('common.tool.actions.copied')"
          :failed-label="t('common.tool.actions.copyFailed')"
          :disabled="!output"
        />
      </div>
      <p v-if="error" id="sym-error" class="hy-error" role="alert">{{ error }}</p>
      <textarea
        v-else
        id="sym-output"
        class="hy-textarea hy-result--mono"
        readonly
        rows="10"
        spellcheck="false"
        :value="output"
        :aria-label="t('common.tool.output')"
      />
      <p class="hy-note">{{ t("tools.sym-cipher.note") }}</p>
    </section>
  </div>
</template>

<style scoped>
.sym-actions {
  display: flex;
  gap: 8px;
  margin-top: 10px;
}
</style>
