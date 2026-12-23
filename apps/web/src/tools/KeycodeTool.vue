<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref } from "vue";
import { useI18n } from "vue-i18n";

const { t } = useI18n();

interface KeyInfo {
  key: string;
  code: string;
  keyCode: number;
  location: number;
  alt: boolean;
  ctrl: boolean;
  meta: boolean;
  shift: boolean;
  repeat: boolean;
}

const info = ref<KeyInfo | null>(null);

function onKeyDown(event: KeyboardEvent): void {
  if (event.key === " ") event.preventDefault();
  info.value = {
    key: event.key,
    code: event.code,
    keyCode: event.keyCode,
    location: event.location,
    alt: event.altKey,
    ctrl: event.ctrlKey,
    meta: event.metaKey,
    shift: event.shiftKey,
    repeat: event.repeat,
  };
}

onMounted(() => {
  window.addEventListener("keydown", onKeyDown, true);
});
onUnmounted(() => {
  window.removeEventListener("keydown", onKeyDown, true);
});

const rows = computed(() => {
  const k = info.value;
  if (!k) return [];
  const yesNo = (flag: boolean) => (flag ? t("tools.keycode.yes") : t("tools.keycode.no"));
  return [
    { label: "key", value: k.key === " " ? "Space" : k.key },
    { label: "code", value: k.code },
    { label: "keyCode", value: String(k.keyCode) },
    { label: "location", value: String(k.location) },
    { label: "Alt", value: yesNo(k.alt) },
    { label: "Ctrl", value: yesNo(k.ctrl) },
    { label: "Meta", value: yesNo(k.meta) },
    { label: "Shift", value: yesNo(k.shift) },
    { label: t("tools.keycode.repeat"), value: yesNo(k.repeat) },
  ];
});
</script>

<template>
  <div class="tool-stack">
    <section class="hy-panel">
      <div class="kc-stage" tabindex="0">
        <p v-if="!info" class="hy-note">{{ t("tools.keycode.hint") }}</p>
        <template v-else>
          <div class="kc-key">{{ info.key === " " ? "Space" : info.key }}</div>
          <div class="kc-code">{{ info.code }} · {{ info.keyCode }}</div>
        </template>
      </div>
    </section>

    <section v-if="rows.length" class="hy-panel">
      <div class="hy-panel__head">
        <h2>{{ t("common.tool.output") }}</h2>
      </div>
      <dl class="hy-kv kc-kv">
        <template v-for="row in rows" :key="row.label">
          <dt>{{ row.label }}</dt>
          <dd class="hy-code">{{ row.value }}</dd>
        </template>
      </dl>
    </section>
  </div>
</template>

<style scoped>
.kc-stage {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 8px;
  min-height: 170px;
  padding: 20px;
  border: 1px dashed var(--hy-border);
  border-radius: var(--hy-radius-sm);
  background: var(--hy-surface-2);
  text-align: center;
}
.kc-stage:focus {
  outline: none;
}
.kc-key {
  font-family: var(--hy-mono);
  font-size: 44px;
  font-weight: 800;
  line-height: 1.1;
  color: var(--hy-accent-strong);
  word-break: break-all;
}
.kc-code {
  font-family: var(--hy-mono);
  font-size: 13px;
  color: var(--hy-muted);
}
.kc-kv {
  grid-template-columns: max-content minmax(0, 1fr);
}
</style>
