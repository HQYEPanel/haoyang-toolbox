<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref, watch } from "vue";
import { useI18n } from "vue-i18n";

const { t, locale } = useI18n();

const supported = typeof window !== "undefined" && "speechSynthesis" in window;

const text = ref(t("tools.speech.sample"));
const voices = ref<SpeechSynthesisVoice[]>([]);
const voiceURI = ref("");
const rate = ref<string | number>(1);
const pitch = ref<string | number>(1);
const speaking = ref(false);

const selectedVoice = computed(() => voices.value.find((item) => item.voiceURI === voiceURI.value));

function rateValue(): number {
  const n = Number(String(rate.value ?? "").trim());
  return Number.isFinite(n) ? Math.min(1.6, Math.max(0.5, n)) : 1;
}

function pitchValue(): number {
  const n = Number(String(pitch.value ?? "").trim());
  return Number.isFinite(n) ? Math.min(1.8, Math.max(0.5, n)) : 1;
}

function loadVoices(): void {
  if (!supported) return;
  const list = window.speechSynthesis.getVoices();
  voices.value = list;
  if (voiceURI.value && list.some((item) => item.voiceURI === voiceURI.value)) return;
  const prefix = locale.value.toLowerCase();
  const match = list.find((item) => item.lang.toLowerCase().startsWith(prefix.slice(0, 2))) ?? list[0];
  voiceURI.value = match?.voiceURI ?? "";
}

let utterSeq = 0;

function speak(): void {
  if (!supported) return;
  const body = text.value.trim();
  if (!body) return;
  window.speechSynthesis.cancel();
  const id = ++utterSeq;
  const utter = new SpeechSynthesisUtterance(body);
  const voice = selectedVoice.value;
  if (voice) utter.voice = voice;
  utter.lang = voice?.lang || locale.value;
  utter.rate = rateValue();
  utter.pitch = pitchValue();
  utter.onstart = () => {
    if (id === utterSeq) speaking.value = true;
  };
  utter.onend = () => {
    if (id === utterSeq) speaking.value = false;
  };
  utter.onerror = () => {
    if (id === utterSeq) speaking.value = false;
  };
  window.speechSynthesis.speak(utter);
}

function stop(): void {
  if (!supported) return;
  utterSeq += 1;
  window.speechSynthesis.cancel();
  speaking.value = false;
}

onMounted(() => {
  if (!supported) return;
  loadVoices();
  window.speechSynthesis.addEventListener("voiceschanged", loadVoices);
});

onUnmounted(() => {
  if (!supported) return;
  utterSeq += 1;
  window.speechSynthesis.removeEventListener("voiceschanged", loadVoices);
  window.speechSynthesis.cancel();
});

watch(locale, () => {
  if (supported) loadVoices();
});
</script>

<template>
  <div class="tool-stack">
    <section class="hy-panel">
      <div class="hy-panel__head">
        <h2>{{ t("common.tool.input") }}</h2>
      </div>
      <p class="hy-note">{{ t("tools.speech.hint") }}</p>
      <p v-if="!supported" id="speech-unsupported" class="hy-error" role="alert">{{ t("tools.speech.unsupported") }}</p>
      <template v-else>
        <div class="hy-field hy-field--plain">
          <label for="speech-text">{{ t("tools.speech.placeholder") }}</label>
          <textarea
            id="speech-text"
            v-model="text"
            class="hy-textarea"
            rows="8"
            :placeholder="t('tools.speech.placeholder')"
          ></textarea>
        </div>
        <div class="hy-field hy-field--plain">
          <label for="speech-voice">{{ t("tools.speech.voice") }}</label>
          <select id="speech-voice" v-model="voiceURI" class="hy-select">
            <option v-if="voices.length === 0" value="">{{ t("tools.speech.noVoice") }}</option>
            <option v-for="item in voices" :key="item.voiceURI" :value="item.voiceURI">
              {{ item.name }} ({{ item.lang }})
            </option>
          </select>
        </div>
        <div class="speech-grid">
          <div class="hy-field hy-field--plain">
            <label for="speech-rate">{{ t("tools.speech.rate") }} {{ rateValue().toFixed(1) }}</label>
            <input id="speech-rate" v-model="rate" class="hy-range" type="range" min="0.5" max="1.6" step="0.1" />
          </div>
          <div class="hy-field hy-field--plain">
            <label for="speech-pitch">{{ t("tools.speech.pitch") }} {{ pitchValue().toFixed(1) }}</label>
            <input id="speech-pitch" v-model="pitch" class="hy-range" type="range" min="0.5" max="1.8" step="0.1" />
          </div>
        </div>
        <div class="speech-actions">
          <button id="speech-speak" type="button" class="hy-btn hy-btn--primary" :disabled="!text.trim()" @click="speak">
            {{ t("tools.speech.speak") }}
          </button>
          <button id="speech-stop" type="button" class="hy-btn hy-btn--ghost" @click="stop">
            {{ t("tools.speech.stop") }}
          </button>
        </div>
      </template>
    </section>
  </div>
</template>

<style scoped>
.speech-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(220px, 1fr));
  gap: 12px;
}
.speech-actions {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  margin-top: 12px;
}
</style>
