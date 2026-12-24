<script setup lang="ts">
import { onUnmounted, ref } from "vue";
import { useI18n } from "vue-i18n";
import { CopyButton } from "@haoyang/ui";
import { decodeMorse, encodeMorse } from "@haoyang/text-tools";

const { t } = useI18n();

const input = ref("HELLO");
const output = ref("");
const error = ref("");

function run(action: "encode" | "decode"): void {
  error.value = "";
  const next = action === "encode" ? encodeMorse(input.value) : decodeMorse(input.value);
  if (!next) {
    output.value = "";
    error.value = t("tools.morse.empty");
    return;
  }
  output.value = next;
}

let audio: AudioContext | null = null;
let scheduled: OscillatorNode[] = [];

function cancelScheduled(): void {
  for (const osc of scheduled) {
    try {
      osc.stop();
    } catch {
      /* already stopped */
    }
  }
  scheduled = [];
}

async function play(): Promise<void> {
  const code = output.value.includes(".") || output.value.includes("-") ? output.value : encodeMorse(input.value);
  if (!code) return;
  try {
    const ctx = audio ?? new AudioContext();
    audio = ctx;
    if (ctx.state === "suspended") await ctx.resume();
    cancelScheduled();
    const unit = 0.09;
    let at = ctx.currentTime + 0.02;
    for (const ch of code) {
      if (ch === "." || ch === "-") {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.frequency.value = 600;
        osc.connect(gain);
        gain.connect(ctx.destination);
        const dur = ch === "." ? unit : unit * 3;
        gain.gain.setValueAtTime(0.0001, at);
        gain.gain.exponentialRampToValueAtTime(0.12, at + 0.01);
        gain.gain.exponentialRampToValueAtTime(0.0001, at + dur);
        osc.start(at);
        osc.stop(at + dur + 0.02);
        scheduled.push(osc);
        at += dur + unit;
      } else if (ch === " ") {
        at += unit * 2;
      } else if (ch === "/") {
        at += unit * 4;
      }
    }
  } catch {
    /* audio unavailable */
  }
}

onUnmounted(() => {
  cancelScheduled();
  void audio?.close();
  audio = null;
});
</script>

<template>
  <div class="tool-grid">
    <section class="hy-panel">
      <div class="hy-panel__head">
        <h2>{{ t("common.tool.input") }}</h2>
      </div>
      <textarea
        id="morse-input"
        v-model="input"
        class="hy-textarea hy-code"
        rows="7"
        spellcheck="false"
        :placeholder="t('tools.morse.placeholder')"
        :aria-label="t('common.tool.input')"
      />
      <div class="morse-actions">
        <button type="button" class="hy-btn hy-btn--primary" @click="run('encode')">{{ t("tools.morse.encode") }}</button>
        <button type="button" class="hy-btn" @click="run('decode')">{{ t("tools.morse.decode") }}</button>
        <button type="button" class="hy-btn hy-btn--ghost" @click="play">{{ t("tools.morse.play") }}</button>
      </div>
    </section>

    <section class="hy-panel">
      <div class="hy-panel__head">
        <h2>{{ t("common.tool.output") }}</h2>
        <CopyButton
          :text="output"
          :label="t('common.tool.actions.copy')"
          :copied-label="t('common.tool.actions.copied')"
          :failed-label="t('common.tool.actions.copyFailed')"
          :disabled="output === ''"
        />
      </div>
      <p v-if="error" class="hy-error" role="alert">{{ error }}</p>
      <textarea
        id="morse-output"
        class="hy-textarea hy-code"
        :value="output"
        readonly
        rows="7"
        spellcheck="false"
        :aria-label="t('common.tool.output')"
      />
    </section>
  </div>
</template>

<style scoped>
.morse-actions {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  margin-top: 10px;
}
</style>
