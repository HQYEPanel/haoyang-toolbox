<script setup lang="ts">
import { computed, ref } from "vue";
import { useI18n } from "vue-i18n";
import { CopyButton } from "@haoyang/ui";
import { filterEmoji } from "@haoyang/text-tools";

const { t } = useI18n();

const query = ref("");
const picked = ref("");
const items = computed(() => filterEmoji(query.value));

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
  picked.value = ch;
  void copyOne(ch);
}
</script>

<template>
  <div class="tool-stack">
    <section class="hy-panel">
      <div class="hy-panel__head">
        <h2>{{ t("common.tool.input") }}</h2>
      </div>
      <div class="hy-field hy-field--plain">
        <label for="emoji-search">{{ t("tools.emoji.search") }}</label>
        <input
          id="emoji-search"
          v-model="query"
          class="hy-input"
          type="search"
          :placeholder="t('tools.emoji.placeholder')"
          autocomplete="off"
          spellcheck="false"
        />
      </div>
      <p class="hy-note">{{ t("tools.emoji.hint") }}</p>
      <div v-if="items.length" class="emoji-grid">
        <button
          v-for="item in items"
          :key="item.char"
          type="button"
          class="emoji-btn"
          :title="item.keys"
          @click="pick(item.char)"
        >
          {{ item.char }}
        </button>
      </div>
      <p v-else class="hy-note">{{ t("tools.emoji.empty") }}</p>
    </section>

    <section class="hy-panel">
      <div class="hy-panel__head">
        <h2>{{ t("common.tool.output") }}</h2>
        <CopyButton
          :text="picked"
          :label="t('common.tool.actions.copy')"
          :copied-label="t('common.tool.actions.copied')"
          :failed-label="t('common.tool.actions.copyFailed')"
          :disabled="picked === ''"
        />
      </div>
      <p class="emoji-picked" aria-live="polite">{{ picked || "—" }}</p>
    </section>
  </div>
</template>

<style scoped>
.emoji-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(44px, 1fr));
  gap: 8px;
  margin-top: 10px;
}
.emoji-btn {
  padding: 8px 0;
  border: 1px solid var(--hy-border);
  border-radius: 8px;
  background: var(--hy-surface);
  font-size: 22px;
  line-height: 1.2;
  cursor: pointer;
}
.emoji-btn:hover {
  border-color: var(--hy-accent);
}
.emoji-picked {
  text-align: center;
  font-size: 44px;
  line-height: 1.4;
}
</style>
