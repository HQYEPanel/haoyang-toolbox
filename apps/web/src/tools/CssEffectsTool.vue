<script setup lang="ts">
import { computed, reactive, ref } from "vue";
import { useI18n } from "vue-i18n";
import { CopyButton } from "@haoyang/ui";
import { buildCssEffect, CSS_EFFECT_KINDS, type CssEffectKind } from "@haoyang/dev-tools";

const { t } = useI18n();

interface EffectParams {
  color: string;
  radius: number;
  blur: number;
  opacity: number;
  distance: number;
  intensity: number;
  angle: number;
}

const DEFAULTS: Record<CssEffectKind, EffectParams> = {
  glass: { color: "#5b8cff", radius: 18, blur: 16, opacity: 0.22, distance: 14, intensity: 1, angle: 18 },
  neumorph: { color: "#e6e9f0", radius: 18, blur: 16, opacity: 0.22, distance: 14, intensity: 1, angle: 18 },
  neon: { color: "#22d3ee", radius: 18, blur: 8, opacity: 0.22, distance: 14, intensity: 1, angle: 18 },
  card3d: { color: "#6366f1", radius: 18, blur: 16, opacity: 0.22, distance: 800, intensity: 1, angle: 18 },
};

const kind = ref<CssEffectKind>("glass");
const params = reactive<EffectParams>({ ...DEFAULTS.glass });

const result = computed(() =>
  buildCssEffect({
    kind: kind.value,
    color: params.color,
    radius: params.radius,
    blur: params.blur,
    opacity: params.opacity,
    distance: params.distance,
    intensity: params.intensity,
    angle: params.angle,
  })
);

function selectKind(next: CssEffectKind): void {
  kind.value = next;
  Object.assign(params, DEFAULTS[next]);
}

function reset(): void {
  Object.assign(params, DEFAULTS[kind.value]);
}
</script>

<template>
  <div class="tool-stack">
    <section class="hy-panel">
      <div class="hy-panel__head">
        <h2>{{ t("tools.css-effects.title") }}</h2>
        <div class="hy-panel__actions">
          <button type="button" class="hy-btn hy-btn--ghost" id="ce-reset" @click="reset">
            {{ t("common.tool.actions.reset") }}
          </button>
        </div>
      </div>
      <div class="hy-chips ce-kinds" role="group" :aria-label="t('tools.css-effects.kindsLabel')">
        <button
          v-for="item in CSS_EFFECT_KINDS"
          :id="`ce-kind-${item}`"
          :key="item"
          type="button"
          class="hy-chip hy-chip--btn"
          :class="{ 'hy-chip--active': kind === item }"
          :aria-pressed="kind === item"
          @click="selectKind(item)"
        >
          {{ t(`tools.css-effects.kinds.${item}`) }}
        </button>
      </div>

      <div class="ce-fields">
        <div class="hy-field hy-field--plain ce-color-field">
          <label for="ce-color">{{ t("tools.css-effects.fields.color") }}</label>
          <div class="ce-color-row">
            <input id="ce-color" v-model="params.color" type="color" class="ce-color" />
            <code class="hy-code" id="ce-color-value">{{ result.color }}</code>
          </div>
        </div>
        <div v-if="kind !== 'neon'" class="hy-field hy-field--plain">
          <label for="ce-radius">{{ t("tools.css-effects.fields.radius") }}</label>
          <input id="ce-radius" v-model.number="params.radius" class="hy-input ce-num" type="number" min="0" max="80" step="1" />
        </div>
        <div v-if="kind === 'glass' || kind === 'neon'" class="hy-field hy-field--plain">
          <label for="ce-blur">{{ t("tools.css-effects.fields.blur") }}</label>
          <input id="ce-blur" v-model.number="params.blur" class="hy-input ce-num" type="number" min="0" max="60" step="1" />
        </div>
        <div v-if="kind === 'glass'" class="hy-field hy-field--plain">
          <label for="ce-opacity">{{ t("tools.css-effects.fields.opacity") }}</label>
          <input id="ce-opacity" v-model.number="params.opacity" class="hy-input ce-num" type="number" min="0.02" max="0.9" step="0.02" />
        </div>
        <div v-if="kind === 'neumorph' || kind === 'card3d'" class="hy-field hy-field--plain">
          <label for="ce-distance">{{ t("tools.css-effects.fields.distance") }}</label>
          <input
            id="ce-distance"
            v-model.number="params.distance"
            class="hy-input ce-num"
            type="number"
            :min="kind === 'card3d' ? 300 : 2"
            :max="kind === 'card3d' ? 2000 : 40"
            :step="kind === 'card3d' ? 50 : 1"
          />
        </div>
        <div v-if="kind === 'neumorph' || kind === 'neon'" class="hy-field hy-field--plain">
          <label for="ce-intensity">{{ t("tools.css-effects.fields.intensity") }}</label>
          <input id="ce-intensity" v-model.number="params.intensity" class="hy-input ce-num" type="number" min="0.4" max="2.5" step="0.1" />
        </div>
        <div v-if="kind === 'card3d'" class="hy-field hy-field--plain">
          <label for="ce-angle">{{ t("tools.css-effects.fields.angle") }}</label>
          <input id="ce-angle" v-model.number="params.angle" class="hy-input ce-num" type="number" min="-60" max="60" step="1" />
        </div>
      </div>
      <p class="hy-note">{{ t(`tools.css-effects.hints.${kind}`) }}</p>
    </section>

    <section class="hy-panel">
      <div class="hy-panel__head">
        <h2>{{ t("tools.css-effects.preview") }}</h2>
      </div>
      <div id="ce-preview" class="ce-stage" :style="result.stageStyle">
        <div v-if="kind === 'neon'" id="ce-preview-card" class="ce-neon" :style="result.style">
          {{ t("tools.css-effects.previewNeon") }}
        </div>
        <div v-else id="ce-preview-card" class="ce-card" :style="result.style">
          <span>{{ t("tools.css-effects.previewCard") }}</span>
        </div>
      </div>
      <div class="hy-panel__head ce-code-head">
        <h2>{{ t("common.tool.output") }}</h2>
        <CopyButton
          :text="result.css"
          :label="t('common.tool.actions.copy')"
          :copied-label="t('common.tool.actions.copied')"
          :failed-label="t('common.tool.actions.copyFailed')"
        />
      </div>
      <pre id="ce-css" class="hy-code ce-css">{{ result.css }}</pre>
    </section>
  </div>
</template>

<style scoped>
.ce-kinds {
  margin-bottom: 14px;
}
.ce-fields {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(170px, 1fr));
  gap: 12px 18px;
  margin-bottom: 12px;
}
.ce-color-row {
  display: flex;
  align-items: center;
  gap: 10px;
}
.ce-color {
  width: 46px;
  height: 34px;
  padding: 2px;
  border: 1px solid var(--hy-border);
  border-radius: 9px;
  background: var(--hy-surface-2);
  cursor: pointer;
}
.ce-num {
  width: 100%;
}
.ce-stage {
  display: flex;
  align-items: center;
  justify-content: center;
  min-height: 260px;
  padding: 28px;
  border: 1px solid var(--hy-border);
  border-radius: 14px;
  overflow: hidden;
}
.ce-card {
  display: flex;
  align-items: center;
  justify-content: center;
  color: #fff;
  font-size: 15px;
  font-weight: 600;
  letter-spacing: 0.04em;
  text-shadow: 0 1px 2px rgba(0, 0, 0, 0.25);
}
.ce-neon {
  font-family: var(--hy-font);
}
.ce-code-head {
  margin-top: 16px;
}
.ce-css {
  margin: 0;
  padding: 14px 16px;
  overflow: auto;
  white-space: pre;
  font-size: 13px;
  line-height: 1.55;
}
</style>
