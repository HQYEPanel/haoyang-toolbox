<script setup lang="ts">
import { ref } from "vue";
import { useI18n } from "vue-i18n";
import { CopyButton } from "@haoyang/ui";
import { hmacHex, type HmacAlgorithm } from "@haoyang/file-tools";

const { t } = useI18n();

const ALGOS: HmacAlgorithm[] = ["SHA-1", "SHA-256", "SHA-512"];

const algo = ref<HmacAlgorithm>("SHA-256");
const key = ref("secret");
const message = ref("hello");
const output = ref("");
const error = ref("");

async function run(): Promise<void> {
  try {
    output.value = await hmacHex(algo.value, key.value, message.value);
    error.value = "";
  } catch {
    output.value = "";
    error.value = t("tools.hmac.failed");
  }
}

function clearAll(): void {
  key.value = "";
  message.value = "";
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
          <button
            type="button"
            class="hy-btn hy-btn--ghost"
            :disabled="key === '' && message === '' && output === ''"
            @click="clearAll"
          >
            {{ t("common.tool.actions.clear") }}
          </button>
        </div>
      </div>
      <div class="hy-field hy-field--plain">
        <label for="hmac-algo">{{ t("tools.hmac.algo") }}</label>
        <select id="hmac-algo" v-model="algo" class="hy-select">
          <option v-for="item in ALGOS" :key="item" :value="item">{{ item }}</option>
        </select>
      </div>
      <div class="hy-field hy-field--plain">
        <label for="hmac-key">{{ t("tools.hmac.key") }}</label>
        <input
          id="hmac-key"
          v-model="key"
          class="hy-input"
          type="text"
          autocomplete="off"
          spellcheck="false"
        />
      </div>
      <div class="hy-field hy-field--plain">
        <label for="hmac-message">{{ t("tools.hmac.message") }}</label>
        <textarea
          id="hmac-message"
          v-model="message"
          class="hy-textarea hy-textarea--short"
          spellcheck="false"
        />
      </div>
      <div class="hy-seg">
        <button
          type="button"
          class="hy-btn hy-btn--primary"
          :disabled="message === ''"
          @click="run"
        >
          {{ t("common.tool.actions.convert") }}
        </button>
      </div>
      <p v-if="error" class="hy-error" role="alert">{{ error }}</p>
    </section>

    <section class="hy-panel">
      <div class="hy-panel__head">
        <h2>{{ t("tools.hmac.output") }}</h2>
        <CopyButton
          :text="output"
          :label="t('common.tool.actions.copy')"
          :copied-label="t('common.tool.actions.copied')"
          :failed-label="t('common.tool.actions.copyFailed')"
          :disabled="output === ''"
        />
      </div>
      <textarea
        class="hy-textarea"
        :value="output"
        :aria-label="t('tools.hmac.output')"
        readonly
        spellcheck="false"
      />
    </section>
  </div>
</template>
