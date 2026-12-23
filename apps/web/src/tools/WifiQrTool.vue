<script setup lang="ts">
import { ref } from "vue";
import { useI18n } from "vue-i18n";
import { CopyButton } from "@haoyang/ui";
import { wifiQrPayload, type WifiAuth } from "@haoyang/image-tools";
import { qrPngDataUrl } from "./qrRuntime";

const { t } = useI18n();

const ssid = ref("");
const password = ref("");
const auth = ref<WifiAuth>("WPA");
const hidden = ref(false);
const payload = ref("");
const src = ref("");
const error = ref("");

function generate(): void {
  try {
    const next = wifiQrPayload(ssid.value, password.value, auth.value, hidden.value);
    payload.value = next;
    src.value = qrPngDataUrl(next, "M");
    error.value = "";
  } catch (err) {
    payload.value = "";
    src.value = "";
    const message = err instanceof Error ? err.message : "";
    error.value = message === "password" ? t("tools.wifiqr.needPass") : t("tools.wifiqr.needSsid");
  }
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
            :disabled="!ssid && !password && !payload && !error"
            @click="
              ssid = '';
              password = '';
              hidden = false;
              payload = '';
              src = '';
              error = '';
            "
          >
            {{ t("common.tool.actions.clear") }}
          </button>
        </div>
      </div>
      <div class="hy-field hy-field--plain">
        <label for="wifi-ssid">{{ t("tools.wifiqr.ssid") }}</label>
        <input
          id="wifi-ssid"
          v-model="ssid"
          class="hy-input"
          type="text"
          autocomplete="off"
          spellcheck="false"
          :aria-label="t('tools.wifiqr.ssid')"
        />
      </div>
      <div class="hy-field hy-field--plain">
        <label for="wifi-auth">{{ t("tools.wifiqr.auth") }}</label>
        <select id="wifi-auth" v-model="auth" class="hy-select">
          <option value="WPA">WPA / WPA2 / WPA3</option>
          <option value="WEP">WEP</option>
          <option value="nopass">{{ t("tools.wifiqr.open") }}</option>
        </select>
      </div>
      <div v-if="auth !== 'nopass'" class="hy-field hy-field--plain">
        <label for="wifi-pass">{{ t("tools.wifiqr.password") }}</label>
        <input
          id="wifi-pass"
          v-model="password"
          class="hy-input"
          type="password"
          autocomplete="off"
          :aria-label="t('tools.wifiqr.password')"
        />
      </div>
      <label class="hy-check">
        <input v-model="hidden" type="checkbox" />
        <span>{{ t("tools.wifiqr.hidden") }}</span>
      </label>
      <div class="hy-file-row">
        <button type="button" class="hy-btn hy-btn--primary" @click="generate">
          {{ t("tools.wifiqr.submit") }}
        </button>
      </div>
      <p v-if="error" class="hy-error" role="alert">{{ error }}</p>
    </section>

    <section class="hy-panel">
      <div class="hy-panel__head">
        <h2>{{ t("common.tool.output") }}</h2>
        <div class="hy-panel__actions">
          <a
            v-if="src"
            class="hy-btn hy-btn--primary"
            :href="src"
            download="wifi-qr.png"
            style="text-decoration: none"
          >
            {{ t("common.tool.actions.download") }}
          </a>
        </div>
      </div>
      <template v-if="payload">
        <div class="hy-qr-box">
          <img class="hy-qr-img" :src="src" :alt="t('tools.wifiqr.alt')" />
        </div>
        <div class="hy-field hy-field--plain">
          <label for="wifi-payload">{{ t("tools.wifiqr.payload") }}</label>
          <textarea
            id="wifi-payload"
            class="hy-textarea hy-textarea--short"
            :value="payload"
            readonly
            spellcheck="false"
          />
        </div>
        <CopyButton
          :text="payload"
          :label="t('common.tool.actions.copy')"
          :copied-label="t('common.tool.actions.copied')"
          :failed-label="t('common.tool.actions.copyFailed')"
        />
      </template>
      <p v-else class="hy-note">—</p>
    </section>
  </div>
</template>
