<script setup lang="ts">
import { computed, ref } from "vue";
import { useI18n } from "vue-i18n";
import { CopyButton } from "@haoyang/ui";
import {
  CHINESE_COLORS,
  CHINESE_COLOR_GROUPS,
  parseHexColor,
  rgbToHsl,
  searchChineseColors,
  type ChineseColor,
} from "@haoyang/file-tools";

const { t } = useI18n();

const FAMILY_KEYS: Record<string, string> = {
  红: "red",
  黄: "yellow",
  绿: "green",
  蓝: "blue",
  苍: "cyan",
  水: "water",
  灰白: "gray",
  黑: "black",
  金银: "gold",
};

const query = ref("");
const family = ref<string | null>(null);
const selected = ref<ChineseColor>(CHINESE_COLORS[0]!);

const filtered = computed(() => searchChineseColors(query.value, family.value));

const selectedInfo = computed(() => {
  const rgb = parseHexColor(selected.value.hex);
  if (!rgb) return null;
  const hsl = rgbToHsl(rgb.r, rgb.g, rgb.b);
  return {
    rgb: `rgb(${rgb.r}, ${rgb.g}, ${rgb.b})`,
    hsl: `hsl(${Math.round(hsl.h)}, ${Math.round(hsl.s * 100)}%, ${Math.round(hsl.l * 100)}%)`,
  };
});

function chooseFamily(name: string | null): void {
  family.value = name;
}

function select(color: ChineseColor): void {
  selected.value = color;
}

function familyLabel(name: string): string {
  const key = FAMILY_KEYS[name];
  return key ? t(`tools.chinese-colors.families.${key}`) : name;
}
</script>

<template>
  <div class="tool-stack">
    <section class="hy-panel">
      <div class="hy-panel__head">
        <h2>{{ t("tools.chinese-colors.title") }}</h2>
        <span class="hy-muted cc-count" id="cc-count">{{ t("tools.chinese-colors.count", { count: filtered.length }) }}</span>
      </div>
      <div class="cc-toolbar">
        <input
          v-model="query"
          id="cc-search"
          class="hy-input cc-search"
          type="search"
          :placeholder="t('tools.chinese-colors.searchPlaceholder')"
          :aria-label="t('tools.chinese-colors.searchPlaceholder')"
          autocomplete="off"
          spellcheck="false"
        />
        <div class="hy-chips cc-families" role="group" :aria-label="t('tools.chinese-colors.familyLabel')">
          <button
            type="button"
            id="cc-family-all"
            class="hy-chip hy-chip--btn"
            :class="{ 'hy-chip--active': family === null }"
            :aria-pressed="family === null"
            @click="chooseFamily(null)"
          >
            {{ t("tools.chinese-colors.allFamilies", { count: CHINESE_COLORS.length }) }}
          </button>
          <button
            v-for="group in CHINESE_COLOR_GROUPS"
            :id="`cc-family-${FAMILY_KEYS[group.name] ?? group.name}`"
            :key="group.name"
            type="button"
            class="hy-chip hy-chip--btn cc-family"
            :data-family="group.name"
            :class="{ 'hy-chip--active': family === group.name }"
            :aria-pressed="family === group.name"
            @click="chooseFamily(group.name)"
          >
            <i class="cc-dot" :style="{ background: group.hex }"></i>
            {{ familyLabel(group.name) }}
            <span class="cc-family-n">{{ group.count }}</span>
          </button>
        </div>
      </div>
    </section>

    <div class="cc-layout">
      <section class="hy-panel cc-grid-panel">
        <div v-if="filtered.length" id="cc-grid" class="cc-grid">
          <button
            v-for="color in filtered"
            :key="color.family + color.name"
            type="button"
            class="cc-swatch"
            :class="{ 'is-active': selected.name === color.name && selected.hex === color.hex }"
            :data-hex="color.hex"
            :data-family="color.family"
            :title="`${color.name} ${color.hex}`"
            @click="select(color)"
          >
            <span class="cc-chip" :style="{ background: color.hex }"></span>
            <span class="cc-swatch__name">{{ color.name }}</span>
            <span class="cc-swatch__hex">{{ color.hex }}</span>
          </button>
        </div>
        <p v-else class="hy-note" id="cc-empty">{{ t("tools.chinese-colors.empty") }}</p>
      </section>

      <aside class="hy-panel cc-detail" id="cc-detail">
        <div class="cc-preview" :style="{ background: selected.hex }"></div>
        <h2 class="cc-detail__name" id="cc-name">{{ selected.name }}</h2>
        <p class="cc-detail__meta">
          <span class="hy-chip" id="cc-family-name">{{ familyLabel(selected.family) }}</span>
          <span class="hy-chip hy-chip--ghost" id="cc-hex">{{ selected.hex }}</span>
        </p>
        <dl class="hy-kv">
          <dt>HEX</dt>
          <dd class="hy-code" id="cc-hex-value">{{ selected.hex }}</dd>
          <dt>RGB</dt>
          <dd class="hy-code" id="cc-rgb">{{ selectedInfo?.rgb }}</dd>
          <dt>HSL</dt>
          <dd class="hy-code" id="cc-hsl">{{ selectedInfo?.hsl }}</dd>
        </dl>
        <p v-if="selected.intro" class="cc-intro" id="cc-intro">{{ selected.intro }}</p>
        <div class="cc-actions">
          <CopyButton
            :text="selected.hex"
            :label="t('tools.chinese-colors.copyHex')"
            :copied-label="t('common.tool.actions.copied')"
            :failed-label="t('common.tool.actions.copyFailed')"
          />
          <CopyButton
            :text="selectedInfo?.rgb ?? ''"
            :label="t('tools.chinese-colors.copyRgb')"
            :copied-label="t('common.tool.actions.copied')"
            :failed-label="t('common.tool.actions.copyFailed')"
          />
        </div>
      </aside>
    </div>
  </div>
</template>

<style scoped>
.cc-count {
  font-size: 0.85rem;
  color: var(--hy-muted);
}
.cc-toolbar {
  display: flex;
  flex-direction: column;
  gap: 12px;
}
.cc-search {
  max-width: 360px;
}
.cc-families {
  gap: 8px;
}
.cc-dot {
  display: inline-block;
  width: 10px;
  height: 10px;
  margin-right: 5px;
  border-radius: 50%;
  border: 1px solid rgba(0, 0, 0, 0.15);
  vertical-align: -1px;
}
.cc-family-n {
  margin-left: 4px;
  opacity: 0.65;
  font-size: 0.78rem;
}
.cc-layout {
  display: grid;
  grid-template-columns: minmax(0, 1fr) 300px;
  gap: 18px;
  align-items: start;
}
.cc-grid-panel {
  max-height: 640px;
  overflow: auto;
}
.cc-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(96px, 1fr));
  gap: 10px;
}
.cc-swatch {
  display: flex;
  flex-direction: column;
  gap: 4px;
  padding: 6px;
  border: 1px solid var(--hy-border);
  border-radius: 12px;
  background: var(--hy-surface);
  color: var(--hy-text);
  text-align: left;
  cursor: pointer;
  transition: border-color 0.15s ease, transform 0.15s ease;
}
.cc-swatch:hover {
  border-color: var(--hy-accent);
  transform: translateY(-1px);
}
.cc-swatch.is-active {
  border-color: var(--hy-accent);
  box-shadow: 0 0 0 2px var(--hy-accent-soft);
}
.cc-chip {
  display: block;
  height: 52px;
  border-radius: 8px;
  border: 1px solid rgba(0, 0, 0, 0.08);
}
.cc-swatch__name {
  font-size: 0.86rem;
  font-weight: 600;
}
.cc-swatch__hex {
  font-family: var(--hy-mono);
  font-size: 0.72rem;
  color: var(--hy-muted);
}
.cc-detail {
  position: sticky;
  top: 16px;
}
.cc-preview {
  height: 128px;
  margin-bottom: 14px;
  border-radius: 12px;
  border: 1px solid rgba(0, 0, 0, 0.08);
}
.cc-detail__name {
  margin: 0 0 8px;
  font-size: 1.25rem;
}
.cc-detail__meta {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  margin: 0 0 12px;
}
.cc-intro {
  margin: 12px 0 0;
  font-size: 0.86rem;
  line-height: 1.65;
  color: var(--hy-muted);
}
.cc-actions {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  margin-top: 14px;
}
@media (max-width: 820px) {
  .cc-layout {
    grid-template-columns: 1fr;
  }
  .cc-detail {
    position: static;
  }
}
</style>
