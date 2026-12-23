<script setup lang="ts">
import { computed, ref } from "vue";
import { useI18n } from "vue-i18n";
import { CopyButton } from "@haoyang/ui";
import { gradientCss, gradientPoints } from "@haoyang/image-tools";

const { t } = useI18n();

const FROM_DEFAULT = "#16baaa";
const TO_DEFAULT = "#0f766e";

const from = ref(FROM_DEFAULT);
const to = ref(TO_DEFAULT);
const angle = ref<string | number>(135);

function safeHex(value: string, fallback: string): string {
  const raw = value.trim();
  return /^#([0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/.test(raw) ? raw : fallback;
}

const fromHex = computed(() => safeHex(from.value, FROM_DEFAULT));
const toHex = computed(() => safeHex(to.value, TO_DEFAULT));
const angleNum = computed(() => {
  const n = Number(String(angle.value ?? "").trim());
  return Number.isFinite(n) ? Math.min(360, Math.max(0, n)) : 0;
});
const css = computed(() => gradientCss(angleNum.value, fromHex.value, toHex.value));

function pick(target: "from" | "to", event: Event): void {
  const value = (event.target as HTMLInputElement).value;
  if (target === "from") from.value = value;
  else to.value = value;
}

function download(): void {
  const canvas = document.createElement("canvas");
  canvas.width = 1200;
  canvas.height = 630;
  const ctx = canvas.getContext("2d");
  if (!ctx) return;
  const pts = gradientPoints(angleNum.value, canvas.width, canvas.height);
  const fill = ctx.createLinearGradient(pts.x0, pts.y0, pts.x1, pts.y1);
  fill.addColorStop(0, fromHex.value);
  fill.addColorStop(1, toHex.value);
  ctx.fillStyle = fill;
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  const link = document.createElement("a");
  link.href = canvas.toDataURL("image/png");
  link.download = "gradient.png";
  link.click();
}
</script>

<template>
  <div class="tool-stack">
    <section class="hy-panel">
      <div class="hy-panel__head">
        <h2>{{ t("common.tool.input") }}</h2>
      </div>
      <p class="hy-note">{{ t("tools.gradient.hint") }}</p>
      <div class="grad-fields">
        <div class="hy-field hy-field--plain">
          <label for="gradient-from">{{ t("tools.gradient.from") }}</label>
          <div class="grad-color">
            <input type="color" class="grad-swatch" :value="fromHex" :aria-label="t('tools.gradient.from')" @input="pick('from', $event)" />
            <input id="gradient-from" v-model="from" class="hy-input hy-code" type="text" autocomplete="off" spellcheck="false" />
          </div>
        </div>
        <div class="hy-field hy-field--plain">
          <label for="gradient-to">{{ t("tools.gradient.to") }}</label>
          <div class="grad-color">
            <input type="color" class="grad-swatch" :value="toHex" :aria-label="t('tools.gradient.to')" @input="pick('to', $event)" />
            <input id="gradient-to" v-model="to" class="hy-input hy-code" type="text" autocomplete="off" spellcheck="false" />
          </div>
        </div>
        <div class="hy-field hy-field--plain">
          <label for="gradient-angle">{{ t("tools.gradient.angle") }}</label>
          <div class="grad-angle">
            <input id="gradient-angle" v-model="angle" class="hy-range" type="range" min="0" max="360" step="1" />
            <span class="grad-deg hy-code">{{ angleNum }}°</span>
          </div>
        </div>
      </div>
    </section>

    <section class="hy-panel">
      <div class="hy-panel__head">
        <h2>{{ t("common.tool.output") }}</h2>
        <div class="hy-panel__actions">
          <CopyButton
            :text="css"
            :label="t('common.tool.actions.copy')"
            :copied-label="t('common.tool.actions.copied')"
            :failed-label="t('common.tool.actions.copyFailed')"
          />
          <button type="button" class="hy-btn hy-btn--ghost" @click="download">{{ t("common.tool.actions.download") }}</button>
        </div>
      </div>
      <div id="gradient-preview" class="grad-preview" :style="{ background: css }" />
      <p id="gradient-css" class="hy-code grad-css">{{ css }}</p>
    </section>
  </div>
</template>

<style scoped>
.grad-fields {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 12px;
}
.grad-color {
  display: flex;
  align-items: center;
  gap: 8px;
}
.grad-swatch {
  width: 44px;
  height: 38px;
  padding: 0;
  border: 1px solid var(--hy-border);
  border-radius: 8px;
  background: none;
  cursor: pointer;
}
.grad-angle {
  display: flex;
  align-items: center;
  gap: 8px;
}
.grad-deg {
  min-width: 44px;
  text-align: right;
  font-weight: 700;
}
.grad-preview {
  height: 150px;
  border: 1px solid var(--hy-border);
  border-radius: 12px;
}
.grad-css {
  margin-top: 10px;
  padding: 10px 12px;
  border: 1px solid var(--hy-border);
  border-radius: 10px;
  background: var(--hy-surface-2);
  font-size: 13px;
  word-break: break-all;
}
@media (max-width: 720px) {
  .grad-fields {
    grid-template-columns: 1fr;
  }
}
</style>
