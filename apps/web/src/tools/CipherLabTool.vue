<script setup lang="ts">
import { computed, ref, watch } from "vue";
import { useI18n } from "vue-i18n";
import { CopyButton } from "@haoyang/ui";
import {
  aesExpandKey,
  aesTrace,
  bytesToHex,
  chacha20Block,
  hexToBytes,
  type AesTrace,
  type Bytes,
  type ChaChaTrace,
} from "@haoyang/science-tools";

const { t } = useI18n();
const tab = ref<"aes" | "chacha">("aes");

// ---------------- AES-128 ----------------
const aesPlain = ref("00112233445566778899aabbccddeeff");
const aesKey = ref("000102030405060708090a0b0c0d0e0f");
const aesStep = ref(0);
watch([aesPlain, aesKey], () => {
  aesStep.value = 0;
});

type StepKind = "initial" | "subBytes" | "shiftRows" | "mixColumns" | "addRoundKey" | "finalAdd";

interface AesStepView {
  key: string;
  kind: StepKind;
  round: number;
  state: Bytes;
  roundKey: Bytes | null;
}

interface AesComputed {
  error: string;
  steps: AesStepView[];
  ciphertext: string;
}

const aesResult = computed<AesComputed>(() => {
  try {
    const plain = hexToBytes(aesPlain.value, 16);
    const key = hexToBytes(aesKey.value, 16);
    const trace: AesTrace = aesTrace(plain, key);
    const roundKeys = aesExpandKey(key);
    const steps: AesStepView[] = [
      { key: "initial", kind: "initial", round: 0, state: trace.initialState, roundKey: roundKeys[0] ?? null },
    ];
    for (const round of trace.rounds) {
      steps.push({ key: `r${round.round}-sub`, kind: "subBytes", round: round.round, state: round.subBytes, roundKey: null });
      steps.push({ key: `r${round.round}-shift`, kind: "shiftRows", round: round.round, state: round.shiftRows, roundKey: null });
      if (round.mixColumns) {
        steps.push({ key: `r${round.round}-mix`, kind: "mixColumns", round: round.round, state: round.mixColumns, roundKey: null });
      }
      steps.push({
        key: `r${round.round}-add`,
        kind: round.round === 10 ? "finalAdd" : "addRoundKey",
        round: round.round,
        state: round.addRoundKey,
        roundKey: round.roundKey,
      });
    }
    return { error: "", steps, ciphertext: bytesToHex(trace.ciphertext) };
  } catch {
    return { error: t("tools.cipher.aesError"), steps: [], ciphertext: "" };
  }
});

const stepIndex = computed(() => {
  const max = Math.max(0, aesResult.value.steps.length - 1);
  return Math.min(Math.max(0, Math.round(Number(aesStep.value) || 0)), max);
});
const currentStep = computed<AesStepView | null>(() => aesResult.value.steps[stepIndex.value] ?? null);

function stepTitle(step: AesStepView): string {
  return t(`tools.cipher.labels.${step.kind}`, { round: step.round });
}

function byteHex(state: Bytes, row: number, col: number): string {
  const value = state[row + 4 * col] ?? 0;
  return value.toString(16).padStart(2, "0");
}

function moveStep(delta: number): void {
  const max = Math.max(0, aesResult.value.steps.length - 1);
  aesStep.value = Math.min(max, Math.max(0, stepIndex.value + delta));
}

// ---------------- ChaCha20 ----------------
const chaKey = ref("000102030405060708090a0b0c0d0e0f101112131415161718191a1b1c1d1e1f");
const chaNonce = ref("000000090000004a00000000");
const chaCounter = ref("1");
const chaRound = ref<number>(10);

interface ChaChaComputed {
  error: string;
  trace: ChaChaTrace | null;
  blockHex: string;
}

const chaResult = computed<ChaChaComputed>(() => {
  try {
    const key = hexToBytes(chaKey.value, 32);
    const nonce = hexToBytes(chaNonce.value, 12);
    const counterText = chaCounter.value.trim();
    if (!/^\d+$/.test(counterText)) throw new Error("input");
    const counter = Number(counterText);
    if (!Number.isSafeInteger(counter) || counter < 0 || counter > 0xffffffff) throw new Error("input");
    const trace = chacha20Block(key, counter, nonce);
    return { error: "", trace, blockHex: bytesToHex(trace.block) };
  } catch {
    return { error: t("tools.cipher.chachaError"), trace: null, blockHex: "" };
  }
});

const chachaRoundIndex = computed(() => {
  const value = Math.round(Number(chaRound.value) || 10);
  return Math.min(10, Math.max(1, value));
});
const chachaState = computed<number[]>(() => chaResult.value.trace?.rounds[chachaRoundIndex.value - 1] ?? []);

function wordHex(word: number): string {
  return (word >>> 0).toString(16).padStart(8, "0");
}
</script>

<template>
  <div class="tool-stack">
    <section class="hy-panel">
      <div class="hy-panel__head">
        <h2>{{ t("tools.cipher.name") }}</h2>
        <div class="hy-chips">
          <button id="cipher-tab-aes" type="button" class="hy-chip hy-chip--btn" :class="{ 'hy-chip--active': tab === 'aes' }" @click="tab = 'aes'">
            AES-128
          </button>
          <button id="cipher-tab-chacha" type="button" class="hy-chip hy-chip--btn" :class="{ 'hy-chip--active': tab === 'chacha' }" @click="tab = 'chacha'">
            ChaCha20
          </button>
        </div>
      </div>
      <p class="hy-note">{{ t("tools.cipher.hint") }}</p>

      <template v-if="tab === 'aes'">
        <div class="hy-form-row">
          <div class="hy-field hy-field--plain cp-wide">
            <label for="cp-aes-plain">{{ t("tools.cipher.fields.plaintext") }}</label>
            <input id="cp-aes-plain" v-model="aesPlain" class="hy-input cp-mono" type="text" spellcheck="false" autocomplete="off" />
          </div>
          <div class="hy-field hy-field--plain cp-wide">
            <label for="cp-aes-key">{{ t("tools.cipher.fields.key128") }}</label>
            <input id="cp-aes-key" v-model="aesKey" class="hy-input cp-mono" type="text" spellcheck="false" autocomplete="off" />
          </div>
        </div>
        <p v-if="aesResult.error" id="cipher-error" class="hy-error" role="alert">{{ aesResult.error }}</p>
        <template v-else-if="currentStep">
          <div class="cp-controls">
            <button id="cp-prev" type="button" class="hy-btn hy-btn--ghost" :disabled="stepIndex === 0" @click="moveStep(-1)">
              {{ t("tools.cipher.prev") }}
            </button>
            <input id="cp-step" v-model.number="aesStep" class="cp-range" type="range" min="0" :max="aesResult.steps.length - 1" step="1" />
            <button id="cp-next" type="button" class="hy-btn hy-btn--ghost" :disabled="stepIndex >= aesResult.steps.length - 1" @click="moveStep(1)">
              {{ t("tools.cipher.next") }}
            </button>
            <span id="cp-step-info" class="hy-note cp-info">{{ stepIndex + 1 }} / {{ aesResult.steps.length }}</span>
          </div>
          <p id="cp-step-title" class="cp-step-title">{{ stepTitle(currentStep) }}</p>
          <div class="cp-grids">
            <div>
              <p class="cp-caption">{{ t("tools.cipher.stateTitle") }}</p>
              <div id="cp-aes-state" class="cp-grid">
                <template v-for="row in 4" :key="row">
                  <code v-for="col in 4" :id="`cp-aes-r${row - 1}-c${col - 1}`" :key="col" class="cp-cell">{{ byteHex(currentStep.state, row - 1, col - 1) }}</code>
                </template>
              </div>
              <p id="cp-state-hex" class="hy-note cp-mono cp-hex">{{ bytesToHex(currentStep.state) }}</p>
            </div>
            <div v-if="currentStep.roundKey">
              <p class="cp-caption">{{ t("tools.cipher.roundKeyTitle") }}</p>
              <div id="cp-aes-keygrid" class="cp-grid cp-grid--key">
                <template v-for="row in 4" :key="row">
                  <code v-for="col in 4" :id="`cp-key-r${row - 1}-c${col - 1}`" :key="col" class="cp-cell">{{ byteHex(currentStep.roundKey, row - 1, col - 1) }}</code>
                </template>
              </div>
            </div>
          </div>
          <p class="cp-output-line">
            <span class="hy-note">{{ t("tools.cipher.outputs.ciphertext") }}</span>
            <code id="cp-ciphertext" class="hy-code">{{ aesResult.ciphertext }}</code>
          </p>
        </template>
      </template>

      <template v-else>
        <div class="hy-form-row">
          <div class="hy-field hy-field--plain cp-wide">
            <label for="cp-cha-key">{{ t("tools.cipher.fields.key256") }}</label>
            <input id="cp-cha-key" v-model="chaKey" class="hy-input cp-mono" type="text" spellcheck="false" autocomplete="off" />
          </div>
          <div class="hy-field hy-field--plain">
            <label for="cp-cha-nonce">{{ t("tools.cipher.fields.nonce") }}</label>
            <input id="cp-cha-nonce" v-model="chaNonce" class="hy-input cp-mono" type="text" spellcheck="false" autocomplete="off" />
          </div>
          <div class="hy-field hy-field--plain">
            <label for="cp-cha-counter">{{ t("tools.cipher.fields.counter") }}</label>
            <input id="cp-cha-counter" v-model="chaCounter" class="hy-input cp-mono" type="text" inputmode="numeric" spellcheck="false" autocomplete="off" />
          </div>
          <div class="hy-field hy-field--plain">
            <label for="cp-cha-round">{{ t("tools.cipher.fields.round") }}</label>
            <input id="cp-cha-round" v-model.number="chaRound" class="hy-input cp-mono" type="number" min="1" max="10" step="1" />
          </div>
        </div>
        <p v-if="chaResult.error" id="chacha-error" class="hy-error" role="alert">{{ chaResult.error }}</p>
        <template v-else-if="chaResult.trace">
          <p id="cp-round-label" class="cp-step-title">{{ t("tools.cipher.roundLabel", { round: chachaRoundIndex }) }}</p>
          <p class="cp-caption">{{ t("tools.cipher.outputs.stateAfterRounds") }}</p>
          <div id="cp-chacha-state" class="cp-grid cp-grid--words">
            <template v-for="row in 4" :key="row">
              <code v-for="col in 4" :id="`cp-cc-r${row - 1}-c${col - 1}`" :key="col" class="cp-cell cp-cell--word">{{ wordHex(chachaState[(row - 1) * 4 + (col - 1)] ?? 0) }}</code>
            </template>
          </div>
          <p class="cp-caption">{{ t("tools.cipher.outputs.finalState") }}</p>
          <div id="cp-chacha-final" class="cp-grid cp-grid--words">
            <template v-for="row in 4" :key="row">
              <code v-for="col in 4" :id="`cp-ccf-r${row - 1}-c${col - 1}`" :key="col" class="cp-cell cp-cell--word">{{ wordHex(chaResult.trace.finalState[(row - 1) * 4 + (col - 1)] ?? 0) }}</code>
            </template>
          </div>
          <div class="cp-output-line">
            <span class="hy-note">{{ t("tools.cipher.outputs.block") }}</span>
            <CopyButton :text="chaResult.blockHex" :label="t('common.tool.actions.copy')" :copied-label="t('common.tool.actions.copied')" :failed-label="t('common.tool.actions.copyFailed')" />
          </div>
          <code id="cp-block" class="hy-code cp-block">{{ chaResult.blockHex }}</code>
        </template>
      </template>
    </section>
  </div>
</template>

<style scoped>
.cp-wide {
  flex: 1 1 320px;
  min-width: 0;
}
.cp-mono {
  font-family: var(--hy-mono);
}
.cp-controls {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 10px;
}
.cp-range {
  flex: 1 1 200px;
  min-width: 140px;
}
.cp-info {
  font-family: var(--hy-mono);
  min-width: 70px;
  text-align: right;
}
.cp-step-title {
  margin: 0;
  font-size: 14px;
  font-weight: 600;
}
.cp-caption {
  margin: 6px 0 4px;
  font-size: 12.5px;
  color: var(--hy-muted);
}
.cp-grids {
  display: flex;
  flex-wrap: wrap;
  gap: 18px;
  align-items: flex-start;
}
.cp-grid {
  display: grid;
  grid-template-columns: repeat(4, minmax(46px, auto));
  gap: 4px;
}
.cp-grid--words {
  grid-template-columns: repeat(4, minmax(0, 1fr));
  max-width: 560px;
}
.cp-cell {
  display: block;
  padding: 5px 6px;
  border: 1px solid var(--hy-border);
  border-radius: 6px;
  background: var(--hy-surface-2);
  font-family: var(--hy-mono);
  font-size: 13px;
  text-align: center;
}
.cp-cell--word {
  font-size: 12px;
  letter-spacing: 0.02em;
}
.cp-grid--key .cp-cell {
  background: var(--hy-accent-soft);
}
.cp-hex {
  margin-top: 6px;
  word-break: break-all;
}
.cp-output-line {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
  margin-top: 4px;
}
.cp-block {
  display: block;
  word-break: break-all;
  white-space: normal;
  line-height: 1.6;
}
</style>
