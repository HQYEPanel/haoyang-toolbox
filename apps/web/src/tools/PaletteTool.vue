<script setup lang="ts">
import { computed, ref } from "vue";
import { useI18n } from "vue-i18n";
import { CopyButton } from "@haoyang/ui";
import { colorHarmony, type ColorHarmony } from "@haoyang/file-tools";

const { t } = useI18n();

const hex = ref("#2aa88f");

const parsed = computed<{ harmony: ColorHarmony | null; error: string }>(() => {
  try {
    return { harmony: colorHarmony(hex.value), error: "" };
  } catch {
    return { harmony: null, error: t("tools.palette.invalid") };
  }
});

const swatches = computed(() => {
  const h = parsed.value.harmony;
  if (!h) return [];
  return [
    { label: t("tools.palette.base"), value: h.base },
    { label: t("tools.palette.complementary"), value: h.complementary },
    { label: t("tools.palette.analogous"), value: h.analogous[0] },
    { label: t("tools.palette.analogous"), value: h.analogous[1] },
    { label: t("tools.palette.triadic"), value: h.triadic[0] },
    { label: t("tools.palette.triadic"), value: h.triadic[1] },
    { label: t("tools.palette.split"), value: h.split[0] },
    { label: t("tools.palette.split"), value: h.split[1] },
  ];
});

const copyText = computed(() => swatches.value.map((row) => `${row.label} ${row.value}`).join("\n"));

function onPick(event: Event): void {
  hex.value = (event.target as HTMLInputElement).value;
}
</script>

<template>
  <div class="tool-stack">
    <section class="hy-panel">
      <div class="hy-panel__head">
        <h2>{{ t("common.tool.input") }}</h2>
      </div>
      <div class="hy-field hy-field--plain">
        <label for="palette-hex">{{ t("tools.palette.color") }}</label>
        <div class="pal-row">
          <input
            type="color"
            class="pal-picker"
            :value="parsed.harmony?.base ?? '#2aa88f'"
            :aria-label="t('tools.palette.color')"
            @input="onPick"
          />
          <input id="palette-hex" v-model="hex" class="hy-input hy-code" type="text" spellcheck="false" autocomplete="off" />
        </div>
      </div>
      <p v-if="parsed.error" class="hy-error" role="alert">{{ parsed.error }}</p>
    </section>

    <section class="hy-panel">
      <div class="hy-panel__head">
        <h2>{{ t("common.tool.output") }}</h2>
        <CopyButton
          :text="copyText"
          :label="t('common.tool.actions.copy')"
          :copied-label="t('common.tool.actions.copied')"
          :failed-label="t('common.tool.actions.copyFailed')"
          :disabled="swatches.length === 0"
        />
      </div>
      <div v-if="swatches.length" class="pal-grid">
        <div v-for="(row, index) in swatches" :key="`${row.value}-${index}`" class="pal-swatch">
          <div class="pal-block" :style="{ background: row.value }"></div>
          <div class="pal-meta">
            <span class="pal-label">{{ row.label }}</span>
            <span class="hy-code">{{ row.value }}</span>
          </div>
        </div>
      </div>
      <p v-else class="hy-note">—</p>
    </section>
  </div>
</template>

<style scoped>
.pal-row {
  display: flex;
  gap: 10px;
}
.pal-picker {
  width: 56px;
  height: 40px;
  padding: 0;
  border: 1px solid var(--hy-border);
  border-radius: 8px;
  background: transparent;
  cursor: pointer;
}
.pal-row .hy-input {
  flex: 1;
}
.pal-grid {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 10px;
}
.pal-swatch {
  overflow: hidden;
  border: 1px solid var(--hy-border);
  border-radius: 10px;
  background: var(--hy-surface);
}
.pal-block {
  height: 62px;
}
.pal-meta {
  display: flex;
  flex-direction: column;
  gap: 2px;
  padding: 7px 9px;
  font-size: 12px;
}
.pal-label {
  color: var(--hy-muted);
}
@media (max-width: 640px) {
  .pal-grid {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}
</style>
