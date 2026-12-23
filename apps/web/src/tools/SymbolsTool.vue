<script setup lang="ts">
import { ref } from "vue";
import { useI18n } from "vue-i18n";
import { CopyButton } from "@haoyang/ui";

const { t } = useI18n();

const GROUPS: { id: string; chars: string }[] = [
  { id: "marks", chars: "©®™§¶†‡•‣⁎⁕※‽⁇⁈⁉" },
  { id: "math", chars: "±×÷≠≈≤≥∞∑∏√∂∫∆πµ‰℃℉°" },
  { id: "arrows", chars: "←↑→↓↔↕⇐⇑⇒⇓⇔➜➤➥➦➧➨" },
  { id: "stars", chars: "★☆✦✧✩✪✫✬✭✮✯✰⋆∗" },
  { id: "box", chars: "─│┌┐└┘├┤┬┴┼═║╔╗╚╝╠╣╦╩╬" },
  { id: "currency", chars: "¥$€£₩₹₽₺₴₦₱₲₡₵" },
  { id: "punct", chars: "…—–«»‹›“”‘’·•、。，．！？" },
  { id: "misc", chars: "✓✔✕✖✗✘☐☑☒♠♣♥♦♪♫☀☁☂☃" },
];

const picked = ref("");

async function copyOne(ch: string): Promise<void> {
  try {
    await navigator.clipboard.writeText(ch);
  } catch {
    const helper = document.createElement("textarea");
    helper.value = ch;
    helper.setAttribute("readonly", "");
    helper.style.position = "fixed";
    helper.style.left = "-9999px";
    document.body.appendChild(helper);
    helper.select();
    try {
      document.execCommand("copy");
    } catch {
      /* ignore */
    }
    document.body.removeChild(helper);
  }
}

function pick(ch: string): void {
  picked.value += ch;
  void copyOne(ch);
}
</script>

<template>
  <div class="tool-stack">
    <section class="hy-panel">
      <div class="hy-panel__head">
        <h2>{{ t("common.tool.input") }}</h2>
      </div>
      <p class="hy-note">{{ t("tools.symbols.hint") }}</p>
      <div v-for="group in GROUPS" :key="group.id" class="sym-row">
        <button
          v-for="(ch, index) in [...group.chars]"
          :key="`${group.id}-${index}`"
          type="button"
          class="sym-btn"
          @click="pick(ch)"
        >
          {{ ch }}
        </button>
      </div>
    </section>

    <section class="hy-panel">
      <div class="hy-panel__head">
        <h2>{{ t("common.tool.output") }}</h2>
        <div class="hy-panel__actions">
          <CopyButton
            :text="picked"
            :label="t('common.tool.actions.copy')"
            :copied-label="t('common.tool.actions.copied')"
            :failed-label="t('common.tool.actions.copyFailed')"
            :disabled="picked === ''"
          />
          <button type="button" class="hy-btn hy-btn--ghost" @click="picked = ''">{{ t("common.tool.actions.clear") }}</button>
        </div>
      </div>
      <textarea
        id="symbols-picked"
        v-model="picked"
        class="hy-textarea"
        rows="4"
        spellcheck="false"
        :aria-label="t('common.tool.output')"
      />
    </section>
  </div>
</template>

<style scoped>
.sym-row {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  margin-top: 8px;
}
.sym-btn {
  display: inline-flex;
  width: 38px;
  height: 38px;
  align-items: center;
  justify-content: center;
  border: 1px solid var(--hy-border);
  border-radius: 8px;
  background: var(--hy-surface);
  color: var(--hy-text);
  font-size: 17px;
  cursor: pointer;
}
.sym-btn:hover {
  border-color: var(--hy-accent);
  color: var(--hy-accent-strong);
}
</style>
