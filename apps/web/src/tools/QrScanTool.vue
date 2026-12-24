<script setup lang="ts">
import { ref } from "vue";
import { useI18n } from "vue-i18n";
import jsQR from "jsqr";
import { CopyButton } from "@haoyang/ui";
import { IMAGE_LIMITS } from "@haoyang/image-tools";
import { useImageTool } from "./useImageTool";

const { t } = useI18n();

const result = ref("");

const { fileInput, image, preview, error, pick, onFile, reset, showBlob } = useImageTool({
  limit: IMAGE_LIMITS.compress,
  tooLarge: () => t("tools.qrscan.tooLarge"),
  bad: () => t("common.tool.badImage"),
  onImage: async (loaded, file) => {
    result.value = "";
    showBlob(file);
    const W = loaded.naturalWidth || loaded.width;
    const H = loaded.naturalHeight || loaded.height;
    if (!W || !H) {
      error.value = t("tools.qrscan.empty");
      return;
    }
    const scale = Math.min(1, 1200 / Math.max(W, H));
    const tw = Math.max(1, Math.round(W * scale));
    const th = Math.max(1, Math.round(H * scale));
    const canvas = document.createElement("canvas");
    canvas.width = tw;
    canvas.height = th;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    ctx.drawImage(loaded, 0, 0, tw, th);
    const pixels = ctx.getImageData(0, 0, tw, th);
    const code = jsQR(pixels.data, pixels.width, pixels.height);
    if (code?.data) {
      result.value = code.data;
    } else {
      error.value = t("tools.qrscan.empty");
    }
  },
});
// 模板中的 ref="fileInput" 会写入这个 ref；这里显式引用一次，避免被判定为未使用
void fileInput;
</script>

<template>
  <div class="tool-grid">
    <section class="hy-panel">
      <div class="hy-panel__head">
        <h2>{{ t("common.tool.input") }}</h2>
        <div class="hy-panel__actions">
          <button type="button" class="hy-btn hy-btn--ghost" :disabled="!image && !error" @click="reset">
            {{ t("common.tool.actions.clear") }}
          </button>
        </div>
      </div>
      <input ref="fileInput" class="hy-hidden-input" type="file" accept="image/*" tabindex="-1" @change="onFile" />
      <div class="hy-file-row">
        <button type="button" class="hy-btn hy-btn--primary" @click="pick">
          {{ image ? t("common.tool.actions.rechoose") : t("common.tool.actions.choose") }}
        </button>
      </div>
      <p v-if="error" class="hy-error" role="alert">{{ error }}</p>
      <img v-if="preview" class="hy-preview" :src="preview" :alt="t('tools.qrscan.name')" />
    </section>

    <section class="hy-panel">
      <div class="hy-panel__head">
        <h2>{{ t("common.tool.output") }}</h2>
        <CopyButton
          :text="result"
          :label="t('common.tool.actions.copy')"
          :copied-label="t('common.tool.actions.copied')"
          :failed-label="t('common.tool.actions.copyFailed')"
        />
      </div>
      <textarea
        class="hy-textarea"
        :value="result"
        :placeholder="t('tools.qrscan.placeholder')"
        :aria-label="t('tools.qrscan.placeholder')"
        readonly
        spellcheck="false"
      />
    </section>
  </div>
</template>
