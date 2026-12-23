<script setup lang="ts">
import { ref } from "vue";
import { useI18n } from "vue-i18n";
import { formatBytes, imageAspect, IMAGE_LIMITS, type ImageAspect } from "@haoyang/image-tools";
import { useImageTool } from "./useImageTool";

const { t } = useI18n();

const info = ref<(ImageAspect & { name: string; size: number; type: string }) | null>(null);

const { fileInput, image, preview, error, pick, onFile, reset } = useImageTool({
  limit: IMAGE_LIMITS.convert,
  tooLarge: () => t("tools.imginfo.tooLarge"),
  bad: () => t("tools.imginfo.bad"),
  onImage: async (loaded, file) => {
    const aspect = imageAspect(loaded.naturalWidth || loaded.width, loaded.naturalHeight || loaded.height);
    info.value = {
      name: file.name,
      size: file.size,
      type: file.type || "image",
      ...aspect,
    };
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
      <p class="hy-note">{{ t("tools.imginfo.hint") }}</p>
      <input ref="fileInput" class="hy-hidden-input" type="file" accept="image/*" tabindex="-1" @change="onFile" />
      <div class="hy-file-row">
        <button type="button" class="hy-btn hy-btn--primary" @click="pick">
          {{ image ? t("common.tool.actions.rechoose") : t("common.tool.actions.choose") }}
        </button>
      </div>
      <p v-if="error" class="hy-error" role="alert">{{ error }}</p>
      <img v-if="preview" class="hy-preview" :src="preview" :alt="info?.name ?? ''" />
    </section>

    <section class="hy-panel">
      <div class="hy-panel__head">
        <h2>{{ t("common.tool.output") }}</h2>
      </div>
      <dl v-if="info" class="hy-kv">
        <dt>{{ t("tools.imginfo.name") }}</dt>
        <dd>{{ info.name }}</dd>
        <dt>{{ t("tools.imginfo.size") }}</dt>
        <dd>{{ formatBytes(info.size) }}</dd>
        <dt>{{ t("tools.imginfo.type") }}</dt>
        <dd>{{ info.type }}</dd>
        <dt>{{ t("tools.imginfo.px") }}</dt>
        <dd class="hy-code">{{ info.width }} × {{ info.height }}</dd>
        <dt>{{ t("tools.imginfo.ratio") }}</dt>
        <dd class="hy-code">{{ info.ratio }}</dd>
        <dt>{{ t("tools.imginfo.mp") }}</dt>
        <dd class="hy-code">{{ info.mp.toFixed(2) }}</dd>
      </dl>
      <p v-else class="hy-note">—</p>
    </section>
  </div>
</template>
