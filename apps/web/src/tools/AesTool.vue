<script setup lang="ts">
import { ref } from "vue";
import { useI18n } from "vue-i18n";
import { CopyButton } from "@haoyang/ui";
import { aesDecrypt, aesEncrypt } from "@haoyang/file-tools";

const { t } = useI18n();

const password = ref("");
const input = ref("");
const output = ref("");
const error = ref("");
const busy = ref(false);
let runSeq = 0;

async function run(action: "encrypt" | "decrypt"): Promise<void> {
  error.value = "";
  if (!password.value) {
    error.value = t("tools.aes.needPassword");
    return;
  }
  const seq = ++runSeq;
  busy.value = true;
  try {
    const next =
      action === "encrypt"
        ? await aesEncrypt(input.value, password.value)
        : await aesDecrypt(input.value, password.value);
    if (seq !== runSeq) return;
    output.value = next;
  } catch {
    if (seq !== runSeq) return;
    output.value = "";
    error.value = t("tools.aes.failed");
  } finally {
    if (seq === runSeq) busy.value = false;
  }
}

function clearAll(): void {
  runSeq += 1;
  busy.value = false;
  input.value = "";
  output.value = "";
  error.value = "";
}
</script>

<template>
  <div class="tool-stack">
    <section class="hy-panel">
      <div class="hy-field hy-field--plain">
        <label for="aes-password">{{ t("tools.aes.password") }}</label>
        <input
          id="aes-password"
          v-model="password"
          class="hy-input"
          type="password"
          autocomplete="off"
          :placeholder="t('tools.aes.password')"
        />
      </div>
      <p class="hy-note">{{ t("tools.aes.hint") }}</p>
    </section>

    <div class="tool-grid">
      <section class="hy-panel">
        <div class="hy-panel__head">
          <h2>{{ t("common.tool.input") }}</h2>
          <div class="hy-panel__actions">
            <button
              type="button"
              class="hy-btn hy-btn--ghost"
              :disabled="input === '' && output === ''"
              @click="clearAll"
            >
              {{ t("common.tool.actions.clear") }}
            </button>
          </div>
        </div>
        <textarea
          v-model="input"
          class="hy-textarea"
          :placeholder="t('tools.aes.inputPlaceholder')"
          :aria-label="t('common.tool.input')"
          spellcheck="false"
        />
        <div class="hy-seg">
          <button
            type="button"
            class="hy-btn hy-btn--primary"
            :disabled="busy || input === ''"
            @click="run('encrypt')"
          >
            {{ t("tools.aes.encrypt") }}
          </button>
          <button
            type="button"
            class="hy-btn hy-btn--primary"
            :disabled="busy || input === ''"
            @click="run('decrypt')"
          >
            {{ t("tools.aes.decrypt") }}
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
            :disabled="output === ''"
          />
        </div>
        <p v-if="error" class="hy-error" role="alert">{{ error }}</p>
        <textarea
          class="hy-textarea"
          :value="output"
          :aria-label="t('common.tool.output')"
          readonly
          spellcheck="false"
        />
      </section>
    </div>
  </div>
</template>
