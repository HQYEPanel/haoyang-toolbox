<script setup lang="ts">
import { ref, watch } from "vue";
import { useI18n } from "vue-i18n";
import type { QrEcc } from "@haoyang/image-tools";
import { qrPngDataUrl } from "./qrRuntime";

const { t } = useI18n();

const ECC_LEVELS: QrEcc[] = ["L", "M", "Q", "H"];

const text = ref("");
const ecc = ref<QrEcc>("M");
const src = ref("");
const error = ref("");

function generate(): void {
  const value = text.value.trim();
  if (!value) {
    src.value = "";
    error.value = "";
    return;
  }
  try {
    src.value = qrPngDataUrl(value, ecc.value);
    error.value = "";
  } catch {
    src.value = "";
    error.value = t("tools.qr.tooLong");
  }
}

watch([text, ecc], generate);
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
            :disabled="!text && !error"
            @click="
              text = '';
              error = '';
            "
          >
            {{ t("common.tool.actions.clear") }}
          </button>
        </div>
      </div>
      <div class="hy-field hy-field--plain">
        <label for="qr-text">{{ t("tools.qr.placeholder") }}</label>
        <textarea
          id="qr-text"
          v-model="text"
          class="hy-textarea"
          rows="5"
          spellcheck="false"
          :placeholder="t('tools.qr.placeholder')"
          :aria-label="t('tools.qr.placeholder')"
        />
      </div>
      <div class="hy-field hy-field--plain">
        <label for="qr-ecc">{{ t("tools.qr.ecc") }}</label>
        <select id="qr-ecc" v-model="ecc" class="hy-select">
          <option v-for="level in ECC_LEVELS" :key="level" :value="level">{{ level }}</option>
        </select>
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
            download="qrcode.png"
            style="text-decoration: none"
          >
            {{ t("tools.qr.download") }}
          </a>
        </div>
      </div>
      <div v-if="src" class="hy-qr-box">
        <img class="hy-qr-img" :src="src" :alt="t('tools.qr.alt')" />
      </div>
      <p v-else class="hy-note">—</p>
    </section>
  </div>
</template>
