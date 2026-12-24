<script setup lang="ts">
import { computed, onBeforeUnmount, ref } from "vue";
import { useI18n } from "vue-i18n";
import { IPA_ITEMS, ipaGroups, type IpaKind } from "@haoyang/life-tools";

const { t } = useI18n();

const supported = typeof window !== "undefined" && "speechSynthesis" in window;
const filter = ref<"all" | "vowel" | "consonant">("all");
const speaking = ref("");
let speakTimer = 0;

const groups = computed(() => ipaGroups(filter.value));

function countOf(kind: IpaKind): number {
  return IPA_ITEMS.filter((item) => item.kind === kind).length;
}

function speak(symbol: string, word: string): void {
  if (!supported) return;
  window.speechSynthesis.cancel();
  const utterance = new SpeechSynthesisUtterance(word);
  utterance.lang = "en-US";
  utterance.rate = 0.85;
  speaking.value = symbol;
  window.clearTimeout(speakTimer);
  speakTimer = window.setTimeout(() => {
    speaking.value = "";
  }, 1200);
  utterance.onend = () => {
    if (speaking.value === symbol) speaking.value = "";
  };
  utterance.onerror = () => {
    if (speaking.value === symbol) speaking.value = "";
  };
  window.speechSynthesis.speak(utterance);
}

onBeforeUnmount(() => {
  window.clearTimeout(speakTimer);
  if (supported) window.speechSynthesis.cancel();
});
</script>

<template>
  <div class="tool-stack">
    <section class="hy-panel">
      <div class="hy-panel__head">
        <h2>{{ t("common.tool.input") }}</h2>
        <div class="hy-chips">
          <button
            id="ipa-filter-all"
            type="button"
            class="hy-chip hy-chip--btn"
            :class="{ 'hy-chip--active': filter === 'all' }"
            @click="filter = 'all'"
          >
            {{ t("tools.ipa-chart.all", { n: IPA_ITEMS.length }) }}
          </button>
          <button
            id="ipa-filter-vowel"
            type="button"
            class="hy-chip hy-chip--btn"
            :class="{ 'hy-chip--active': filter === 'vowel' }"
            @click="filter = 'vowel'"
          >
            {{ t("tools.ipa-chart.vowels", { n: 20 }) }}
          </button>
          <button
            id="ipa-filter-consonant"
            type="button"
            class="hy-chip hy-chip--btn"
            :class="{ 'hy-chip--active': filter === 'consonant' }"
            @click="filter = 'consonant'"
          >
            {{ t("tools.ipa-chart.consonants", { n: 28 }) }}
          </button>
        </div>
      </div>
      <p class="hy-note">{{ t("tools.ipa-chart.hint") }}</p>
      <p v-if="!supported" id="ipa-unsupported" class="hy-note">{{ t("tools.ipa-chart.unsupported") }}</p>
      <div id="ipa-chart" class="ipa-groups">
        <section v-for="group in groups" :key="group.kind" class="ipa-group" :data-kind="group.kind">
          <h3 class="ipa-title">
            {{ t(`tools.ipa-chart.kinds.${group.kind}`) }}
            <span class="hy-note">{{ t("tools.ipa-chart.countLabel", { n: countOf(group.kind) }) }}</span>
          </h3>
          <div class="ipa-grid">
            <button
              v-for="item in group.items"
              :key="item.symbol"
              type="button"
              class="ipa-card"
              :class="{ 'ipa-card--speaking': speaking === item.symbol }"
              :data-symbol="item.symbol"
              :title="`${item.symbol} · ${item.example}`"
              @click="speak(item.symbol, item.example)"
            >
              <span class="ipa-symbol">/{{ item.symbol }}/</span>
              <span class="ipa-example">{{ item.example }}</span>
              <span class="ipa-meaning">{{ item.meaning }}</span>
            </button>
          </div>
        </section>
      </div>
      <p class="hy-note">{{ t("tools.ipa-chart.note") }}</p>
    </section>
  </div>
</template>

<style scoped>
.ipa-groups {
  display: flex;
  flex-direction: column;
  gap: 18px;
  margin-top: 8px;
}
.ipa-title {
  display: flex;
  align-items: baseline;
  gap: 10px;
  margin: 0 0 8px;
  font-size: 15px;
}
.ipa-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(112px, 1fr));
  gap: 8px;
}
.ipa-card {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 2px;
  padding: 10px 6px;
  border: 1px solid var(--hy-border);
  border-radius: 10px;
  background: var(--hy-surface);
  color: inherit;
  cursor: pointer;
  transition: border-color 0.15s ease, transform 0.15s ease, box-shadow 0.15s ease;
}
.ipa-card:hover {
  transform: translateY(-1px);
  border-color: var(--hy-accent, #16baaa);
  box-shadow: 0 2px 8px rgba(0, 0, 0, 0.1);
}
.ipa-card--speaking {
  border-color: var(--hy-accent, #16baaa);
  box-shadow: 0 0 0 2px rgba(22, 186, 170, 0.25);
}
.ipa-symbol {
  font-size: 22px;
  font-weight: 700;
  line-height: 1.2;
  font-family: "Lucida Sans Unicode", "Segoe UI", "Charis SIL", sans-serif;
}
.ipa-example {
  font-size: 14px;
  font-weight: 600;
}
.ipa-meaning {
  font-size: 12px;
  opacity: 0.75;
}
</style>
