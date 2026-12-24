<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref } from "vue";
import { useI18n } from "vue-i18n";

const { t } = useI18n();

interface KeyItem {
  id: number;
  key: string;
  code: string;
  keyCode: number;
  repeat: boolean;
  alt: boolean;
  ctrl: boolean;
  meta: boolean;
  shift: boolean;
}

const pressed = ref<Set<string>>(new Set());
const history = ref<KeyItem[]>([]);
const last = ref<KeyItem | null>(null);
let seq = 0;

function modifiersOf(item: KeyItem): string[] {
  const list: string[] = [];
  if (item.ctrl) list.push("Ctrl");
  if (item.alt) list.push("Alt");
  if (item.shift) list.push("Shift");
  if (item.meta) list.push("Meta");
  return list;
}

function onKeyDown(event: KeyboardEvent): void {
  // 不拦截浏览器组合快捷键（Ctrl / Cmd / Alt 组合），其余按键阻止默认行为以便测试 Tab 等
  if (!event.ctrlKey && !event.metaKey && !event.altKey) event.preventDefault();
  pressed.value.add(event.code);
  last.value = {
    id: ++seq,
    key: event.key === " " ? "Space" : event.key,
    code: event.code,
    keyCode: event.keyCode,
    repeat: event.repeat,
    alt: event.altKey,
    ctrl: event.ctrlKey,
    meta: event.metaKey,
    shift: event.shiftKey,
  };
  if (!event.repeat) {
    history.value.unshift(last.value);
    if (history.value.length > 30) history.value.length = 30;
  }
}

function onKeyUp(event: KeyboardEvent): void {
  pressed.value.delete(event.code);
}

function onBlur(): void {
  pressed.value.clear();
}

function clearAll(): void {
  history.value = [];
  last.value = null;
  pressed.value.clear();
}

const pressedList = computed(() => [...pressed.value]);

onMounted(() => {
  window.addEventListener("keydown", onKeyDown);
  window.addEventListener("keyup", onKeyUp);
  window.addEventListener("blur", onBlur);
});

onBeforeUnmount(() => {
  window.removeEventListener("keydown", onKeyDown);
  window.removeEventListener("keyup", onKeyUp);
  window.removeEventListener("blur", onBlur);
});
</script>

<template>
  <div class="tool-grid">
    <section class="hy-panel">
      <div class="hy-panel__head">
        <h2>{{ t("tools.keyboard-test.current") }}</h2>
        <button type="button" class="hy-btn hy-btn--ghost" @click="clearAll">
          {{ t("tools.keyboard-test.clear") }}
        </button>
      </div>
      <p class="hy-note">{{ t("tools.keyboard-test.hint") }}</p>
      <div class="kt-stage" tabindex="0">
        <template v-if="last">
          <div class="kt-key" id="kbd-last-key">{{ last.key }}</div>
          <dl class="hy-kv">
            <dt>code</dt>
            <dd id="kbd-last-code" class="hy-code">{{ last.code }}</dd>
            <dt>keyCode</dt>
            <dd id="kbd-last-keycode" class="hy-code">{{ last.keyCode }}</dd>
            <dt>{{ t("tools.keyboard-test.modifiers") }}</dt>
            <dd id="kbd-last-modifiers" class="hy-code">
              {{ modifiersOf(last).join(" + ") || "—" }}
            </dd>
            <dt v-if="last.repeat">{{ t("tools.keyboard-test.repeat") }}</dt>
            <dd v-if="last.repeat">{{ t("tools.keyboard-test.yes") }}</dd>
          </dl>
        </template>
        <p v-else id="kbd-empty" class="hy-note">{{ t("tools.keyboard-test.empty") }}</p>
      </div>
      <div class="hy-field hy-field--plain">
        <label>{{ t("tools.keyboard-test.pressed") }}</label>
        <div id="kbd-pressed" class="kt-pressed">
          <span v-if="!pressedList.length" class="hy-note">{{ t("tools.keyboard-test.none") }}</span>
          <span v-for="code in pressedList" :key="code" class="hy-chip hy-code">{{ code }}</span>
        </div>
      </div>
    </section>

    <section class="hy-panel">
      <div class="hy-panel__head">
        <h2>{{ t("tools.keyboard-test.history") }}</h2>
      </div>
      <p v-if="!history.length" id="kbd-history-empty" class="hy-note">{{ t("tools.keyboard-test.historyEmpty") }}</p>
      <table v-else id="kbd-history" class="hy-table">
        <thead>
          <tr>
            <th>{{ t("tools.keyboard-test.key") }}</th>
            <th>code</th>
            <th>keyCode</th>
            <th>{{ t("tools.keyboard-test.modifiers") }}</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="item in history" :key="item.id">
            <td class="hy-code">{{ item.key }}</td>
            <td class="hy-code">{{ item.code }}</td>
            <td class="hy-code">{{ item.keyCode }}</td>
            <td class="hy-code">{{ modifiersOf(item).join(" + ") || "—" }}</td>
          </tr>
        </tbody>
      </table>
    </section>
  </div>
</template>

<style scoped>
.kt-stage {
  min-height: 120px;
  display: grid;
  gap: 10px;
  align-content: center;
  padding: 16px;
  border: 1px dashed var(--hy-border);
  border-radius: 10px;
  outline: none;
}
.kt-key {
  font-family: var(--hy-mono);
  font-size: 28px;
  font-weight: 700;
  line-height: 1.2;
  word-break: break-all;
}
.kt-pressed {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  min-height: 28px;
  align-items: center;
}
</style>
