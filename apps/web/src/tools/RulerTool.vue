<script setup lang="ts">
import { computed, ref } from "vue";
import { useI18n } from "vue-i18n";
import { pxPerMm } from "@haoyang/life-tools";

const { t } = useI18n();

const CARD_MM = 85.6;
const TICKS = Array.from({ length: 21 }, (_, index) => index);

const ppi = ref<string | number>(96);

const parsed = computed<{ px: number; error: string }>(() => {
  const n = Number(String(ppi.value ?? "").trim());
  try {
    return { px: pxPerMm(n), error: "" };
  } catch {
    return { px: 0, error: t("tools.ruler.invalid") };
  }
});

const cardWidth = computed(() => parsed.value.px * CARD_MM);
</script>

<template>
  <div class="tool-stack">
    <section class="hy-panel">
      <div class="hy-panel__head">
        <h2>{{ t("common.tool.input") }}</h2>
      </div>
      <p class="hy-note">{{ t("tools.ruler.hint") }}</p>
      <div class="hy-field hy-field--plain">
        <label for="ruler-ppi">{{ t("tools.ruler.ppi") }}</label>
        <input id="ruler-ppi" v-model="ppi" class="hy-input" type="number" min="50" max="800" step="1" inputmode="numeric" />
      </div>
      <p v-if="parsed.error" class="hy-error" role="alert">{{ parsed.error }}</p>
      <template v-if="parsed.px > 0">
        <div class="hy-field hy-field--plain">
          <span>{{ t("tools.ruler.card") }}</span>
          <div
            id="ruler-card"
            class="ruler-card"
            :style="{ width: `${cardWidth}px` }"
            :title="`${CARD_MM} mm`"
          ></div>
        </div>
        <div class="ruler-scroll">
          <div id="ruler-bar" class="ruler-bar" :style="{ width: `${parsed.px * 200 + 16}px` }">
            <div
              v-for="cm in TICKS"
              :key="cm"
              class="ruler-tick"
              :class="{ 'is-major': cm % 5 === 0 }"
              :style="{ left: `${parsed.px * cm * 10 + 8}px` }"
            >
              <span v-if="cm % 5 === 0" class="ruler-label" :class="{ 'is-zero': cm === 0 }">{{ cm }}</span>
            </div>
          </div>
        </div>
      </template>
    </section>
  </div>
</template>

<style scoped>
.ruler-card {
  height: 48px;
  max-width: 100%;
  border: 1px solid var(--hy-border);
  border-radius: var(--hy-radius-sm);
  background: var(--hy-surface-2);
}
.ruler-scroll {
  margin-top: 16px;
  overflow-x: auto;
}
.ruler-bar {
  position: relative;
  height: 64px;
  border-bottom: 2px solid var(--hy-text);
  padding-left: 8px;
}
.ruler-tick {
  position: absolute;
  bottom: 0;
  height: 16px;
  border-left: 1px solid var(--hy-text);
}
.ruler-tick.is-major {
  height: 28px;
}
.ruler-label {
  position: absolute;
  top: -20px;
  left: 0;
  transform: translateX(-50%);
  font-size: 12px;
  color: var(--hy-muted);
}
.ruler-label.is-zero {
  transform: none;
}
</style>
