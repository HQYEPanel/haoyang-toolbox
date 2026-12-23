<script setup lang="ts">
import { computed, ref } from "vue";
import { useI18n } from "vue-i18n";
import { ASPECT_PRESETS, aspectFromSize, sizeFromAspect, type AspectInfo } from "@haoyang/image-tools";

const { t } = useI18n();

const width = ref<string | number>(1920);
const height = ref<string | number>(1080);
const preset = ref<string>("16-9");

function toNumber(value: string | number): number {
  const raw = String(value ?? "").trim();
  return raw === "" ? Number.NaN : Number(raw);
}

const parsed = computed<{ info: AspectInfo | null; error: string }>(() => {
  try {
    return { info: aspectFromSize(toNumber(width.value), toNumber(height.value)), error: "" };
  } catch {
    return { info: null, error: t("tools.aspect.invalid") };
  }
});

function applyPreset(id: string): void {
  const item = ASPECT_PRESETS.find((row) => row.id === id);
  if (!item) return;
  preset.value = id;
  const w = toNumber(width.value);
  height.value = sizeFromAspect(Number.isFinite(w) && w > 0 ? w : 1920, item.w, item.h);
}

function onPresetChange(event: Event): void {
  applyPreset((event.target as HTMLSelectElement).value);
}

function onWidthInput(event: Event): void {
  const raw = (event.target as HTMLInputElement).value;
  width.value = raw;
  const item = ASPECT_PRESETS.find((row) => row.id === preset.value);
  const w = Number(raw);
  if (item && raw !== "" && Number.isFinite(w) && w > 0) height.value = sizeFromAspect(w, item.w, item.h);
}
</script>

<template>
  <div class="tool-grid">
    <section class="hy-panel">
      <div class="hy-panel__head">
        <h2>{{ t("common.tool.input") }}</h2>
      </div>
      <div class="hy-field hy-field--plain">
        <label for="aspect-preset">{{ t("tools.aspect.preset") }}</label>
        <select id="aspect-preset" class="hy-select" :value="preset" @change="onPresetChange">
          <option v-for="item in ASPECT_PRESETS" :key="item.id" :value="item.id">{{ item.w }}:{{ item.h }}</option>
        </select>
      </div>
      <div class="hy-form-row">
        <div class="hy-field hy-field--plain">
          <label for="aspect-width">{{ t("tools.aspect.width") }}</label>
          <input id="aspect-width" class="hy-input" type="number" min="1" step="1" :value="width" @input="onWidthInput" />
        </div>
        <div class="hy-field hy-field--plain">
          <label for="aspect-height">{{ t("tools.aspect.height") }}</label>
          <input id="aspect-height" v-model="height" class="hy-input" type="number" min="1" step="1" />
        </div>
      </div>
    </section>

    <section class="hy-panel">
      <div class="hy-panel__head">
        <h2>{{ t("common.tool.output") }}</h2>
      </div>
      <p v-if="parsed.error" class="hy-error" role="alert">{{ parsed.error }}</p>
      <dl v-else-if="parsed.info" class="hy-kv">
        <dt>{{ t("tools.aspect.ratio") }}</dt>
        <dd class="hy-code">{{ parsed.info.ratio }}</dd>
        <dt>{{ t("tools.aspect.decimal") }}</dt>
        <dd class="hy-code">{{ parsed.info.decimal.toFixed(4) }}</dd>
      </dl>
    </section>
  </div>
</template>
