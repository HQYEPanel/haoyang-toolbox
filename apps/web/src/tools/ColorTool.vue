<script setup lang="ts">
import { computed, ref } from "vue";
import { useI18n } from "vue-i18n";
import { CopyButton } from "@haoyang/ui";
import { parseHexColor, rgbToHex, rgbToHsl } from "@haoyang/file-tools";

const { t } = useI18n();

const FALLBACK = { r: 22, g: 186, b: 170 };
const SWATCHES = [
  "#000000", "#434343", "#666666", "#999999", "#cccccc", "#ffffff",
  "#ff5722", "#ff9800", "#ffc107", "#ffeb3b", "#cddc39", "#8bc34a",
  "#4caf50", "#16baaa", "#00bcd4", "#00c1de", "#2196f3", "#3f51b5",
  "#673ab7", "#9c27b0", "#e91e63", "#f44336", "#795548", "#607d8b",
];

const hex = ref("#16baaa");
const rgb = computed(() => {
  const parsed = parseHexColor(hex.value);
  return parsed ? { r: parsed.r, g: parsed.g, b: parsed.b } : FALLBACK;
});
const hexOut = computed(() => rgbToHex(rgb.value.r, rgb.value.g, rgb.value.b));
const rgbOut = computed(() => `rgb(${rgb.value.r}, ${rgb.value.g}, ${rgb.value.b})`);
const hsl = computed(() => rgbToHsl(rgb.value.r, rgb.value.g, rgb.value.b));
const hslOut = computed(
  () => `hsl(${Math.round(hsl.value.h)}, ${Math.round(hsl.value.s * 100)}%, ${Math.round(hsl.value.l * 100)}%)`,
);

function onPicker(event: Event): void {
  hex.value = (event.target as HTMLInputElement).value;
}
</script>

<template>
  <div class="tool-grid">
    <section class="hy-panel">
      <div class="hy-panel__head">
        <h2>{{ t("common.tool.input") }}</h2>
      </div>
      <div class="hy-form-row">
        <div class="hy-field hy-field--plain">
          <label for="color-picker">{{ t("tools.rgb.picker") }}</label>
          <input
            id="color-picker"
            class="hy-input"
            type="color"
            style="width: 64px; padding: 4px"
            :value="hexOut"
            :aria-label="t('tools.rgb.picker')"
            @input="onPicker"
          />
        </div>
        <div class="hy-field">
          <label for="color-hex">{{ t("tools.rgb.hex") }}</label>
          <input
            id="color-hex"
            v-model="hex"
            class="hy-input"
            type="text"
            autocomplete="off"
            spellcheck="false"
          />
        </div>
      </div>
      <div
        :style="{
          background: hexOut,
          height: '56px',
          borderRadius: '10px',
          border: '1px solid var(--hy-border)',
        }"
      />
      <div class="hy-swatches">
        <button
          v-for="color in SWATCHES"
          :key="color"
          type="button"
          class="hy-swatch"
          :style="{ background: color }"
          :title="color"
          :aria-label="color"
          @click="hex = color"
        />
      </div>
    </section>

    <section class="hy-panel">
      <div class="hy-panel__head">
        <h2>{{ t("common.tool.output") }}</h2>
        <CopyButton
          :text="hexOut"
          :label="t('common.tool.actions.copy')"
          :copied-label="t('common.tool.actions.copied')"
          :failed-label="t('common.tool.actions.copyFailed')"
        />
      </div>
      <dl class="hy-kv">
        <dt>{{ t("tools.rgb.hex") }}</dt>
        <dd class="hy-code">{{ hexOut }}</dd>
        <dt>{{ t("tools.rgb.rgb") }}</dt>
        <dd class="hy-code">{{ rgbOut }}</dd>
        <dt>{{ t("tools.rgb.hsl") }}</dt>
        <dd class="hy-code">{{ hslOut }}</dd>
      </dl>
    </section>
  </div>
</template>
