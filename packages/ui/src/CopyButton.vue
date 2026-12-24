<script setup lang="ts">
import { computed, onBeforeUnmount, ref } from "vue";

const props = defineProps<{
  text: string;
  label: string;
  copiedLabel: string;
  failedLabel?: string;
  disabled?: boolean;
}>();

const state = ref<"idle" | "copied" | "failed">("idle");
let resetTimer = 0;
onBeforeUnmount(() => window.clearTimeout(resetTimer));
const buttonText = computed(() =>
  state.value === "copied"
    ? props.copiedLabel
    : state.value === "failed"
      ? (props.failedLabel ?? props.label)
      : props.label
);
const liveText = computed(() => (state.value === "idle" ? "" : buttonText.value));

function legacyCopy(text: string): boolean {
  // 非安全上下文（例如局域网 http 预览）没有 navigator.clipboard，退回到 execCommand
  const helper = document.createElement("textarea");
  helper.value = text;
  helper.setAttribute("readonly", "");
  helper.setAttribute("aria-hidden", "true");
  helper.style.position = "fixed";
  helper.style.top = "0";
  helper.style.left = "-9999px";
  helper.style.opacity = "0";
  document.body.appendChild(helper);
  helper.select();
  let ok = false;
  try {
    ok = document.execCommand("copy");
  } catch {
    ok = false;
  }
  document.body.removeChild(helper);
  return ok;
}

async function copy(): Promise<void> {
  if (!props.text) return;
  let ok = false;
  try {
    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(props.text);
      ok = true;
    }
  } catch {
    ok = false;
  }
  if (!ok) ok = legacyCopy(props.text);
  state.value = ok ? "copied" : "failed";
  window.clearTimeout(resetTimer);
  resetTimer = window.setTimeout(() => {
    state.value = "idle";
  }, 1600);
}
</script>

<template>
  <button type="button" class="hy-btn hy-btn--ghost" :disabled="disabled || !text" @click="copy">
    {{ buttonText }}
  </button>
  <span class="hy-sr-only" role="status" aria-live="polite">{{ liveText }}</span>
</template>
