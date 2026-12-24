<script setup lang="ts">
import { nextTick, onBeforeUnmount, onMounted, ref, watch } from "vue";
import { useI18n } from "vue-i18n";
import {
  SCREEN_PATTERNS,
  patternBackground,
  stepPattern,
  type ScreenPatternId,
} from "@haoyang/file-tools";

const { t } = useI18n();

const active = ref(false);
const current = ref<ScreenPatternId>("red");
const stageRef = ref<HTMLDivElement | null>(null);

async function start(id: ScreenPatternId): Promise<void> {
  current.value = id;
  active.value = true;
  await nextTick();
  const stage = stageRef.value;
  try {
    if (stage && !document.fullscreenElement && typeof stage.requestFullscreen === "function") {
      await stage.requestFullscreen();
    }
  } catch {
    /* 全屏被拒绝时退化为页面内覆盖层 */
  }
}

function exit(): void {
  active.value = false;
  try {
    if (document.fullscreenElement) void document.exitFullscreen().catch(() => undefined);
  } catch {
    /* 忽略退出全屏失败 */
  }
}

function next(delta: number): void {
  current.value = stepPattern(current.value, delta);
}

function onStageWheel(event: WheelEvent): void {
  event.preventDefault();
  next(event.deltaY >= 0 ? 1 : -1);
}

function onKeydown(event: KeyboardEvent): void {
  if (!active.value) return;
  if (event.key === "Escape") {
    event.preventDefault();
    exit();
    return;
  }
  if (event.key === "ArrowRight" || event.key === " " || event.key === "Enter") {
    event.preventDefault();
    next(1);
    return;
  }
  if (event.key === "ArrowLeft") {
    event.preventDefault();
    next(-1);
  }
}

function onFullscreenChange(): void {
  if (!document.fullscreenElement && active.value) {
    // 浏览器处理 Esc 退出全屏后，连同覆盖层一起关闭
    active.value = false;
  }
}

watch(active, (value) => {
  if (value) window.addEventListener("keydown", onKeydown);
  else window.removeEventListener("keydown", onKeydown);
});

onMounted(() => {
  document.addEventListener("fullscreenchange", onFullscreenChange);
});

onBeforeUnmount(() => {
  window.removeEventListener("keydown", onKeydown);
  document.removeEventListener("fullscreenchange", onFullscreenChange);
  try {
    if (document.fullscreenElement) void document.exitFullscreen().catch(() => undefined);
  } catch {
    /* 忽略 */
  }
});
</script>

<template>
  <div class="tool-stack">
    <section class="hy-panel">
      <div class="hy-panel__head">
        <h2>{{ t("tools.screen-test.title") }}</h2>
      </div>
      <p class="hy-note">{{ t("tools.screen-test.hint") }}</p>
      <div id="screen-grid" class="st-grid">
        <button
          v-for="item in SCREEN_PATTERNS"
          :key="item.id"
          type="button"
          class="st-thumb"
          :data-pattern="item.id"
          @click="start(item.id)"
        >
          <span class="st-swatch" :style="{ background: item.background }"></span>
          <span class="st-name">{{ t(`tools.screen-test.patterns.${item.id}`) }}</span>
        </button>
      </div>
      <p class="hy-note">{{ t("tools.screen-test.note") }}</p>
    </section>

    <div
      v-if="active"
      id="screen-stage"
      ref="stageRef"
      class="st-stage"
      :style="{ background: patternBackground(current) }"
      tabindex="0"
      @click="next(1)"
      @wheel.prevent="onStageWheel"
    >
      <div id="screen-hud" class="st-hud" @click.stop>
        <span id="screen-hud-label" class="st-hud__label">{{ t(`tools.screen-test.patterns.${current}`) }}</span>
        <span class="st-hud__hint">{{ t("tools.screen-test.keyboardHint") }}</span>
        <button id="screen-exit" type="button" class="st-exit" @click="exit">{{ t("tools.screen-test.exit") }}</button>
      </div>
    </div>
  </div>
</template>

<style scoped>
.st-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(120px, 1fr));
  gap: 10px;
  margin: 10px 0;
}
.st-thumb {
  display: flex;
  flex-direction: column;
  gap: 6px;
  padding: 8px;
  border: 1px solid var(--hy-border);
  border-radius: 10px;
  background: var(--hy-surface);
  color: inherit;
  cursor: pointer;
  transition: transform 0.12s ease, border-color 0.12s ease;
}
.st-thumb:hover {
  transform: translateY(-1px);
  border-color: var(--hy-accent, #16baaa);
}
.st-swatch {
  display: block;
  height: 72px;
  border-radius: 6px;
  border: 1px solid rgba(127, 127, 127, 0.25);
}
.st-name {
  font-size: 13px;
  text-align: center;
}
.st-stage {
  position: fixed;
  inset: 0;
  z-index: 9999;
  cursor: pointer;
  outline: none;
}
.st-hud {
  position: absolute;
  left: 50%;
  bottom: 20px;
  transform: translateX(-50%);
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  justify-content: center;
  gap: 10px;
  max-width: calc(100vw - 24px);
  padding: 8px 14px;
  border-radius: 999px;
  background: rgba(0, 0, 0, 0.72);
  color: #ffffff;
  font-size: 13px;
  cursor: default;
}
.st-hud__label {
  font-weight: 700;
}
.st-hud__hint {
  opacity: 0.85;
}
.st-exit {
  padding: 3px 10px;
  border: 1px solid rgba(255, 255, 255, 0.5);
  border-radius: 999px;
  background: transparent;
  color: #ffffff;
  font-size: 12px;
  cursor: pointer;
}
.st-exit:hover {
  background: rgba(255, 255, 255, 0.16);
}
</style>
