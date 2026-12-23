<script setup lang="ts">
import { computed, ref, watch } from "vue";
import { useI18n } from "vue-i18n";
import { CopyButton } from "@haoyang/ui";
import {
  convertSubtitle,
  decodeSubtitleBytes,
  detectSubtitleFormat,
  formatSrtTime,
  subtitleStats,
  type SubtitleFormat,
} from "@haoyang/file-tools";
import { triggerDownload } from "./imageRuntime";

const { t } = useI18n();

const SAMPLE = `1
00:00:01,000 --> 00:00:04,000
昊炀开源工具箱
让实用工具自由流动

2
00:00:05,500 --> 00:00:07,200
Subtitle converter
`;

const MAX_FILE = 2 * 1024 * 1024;
const FORMAT_LABELS: Record<SubtitleFormat, string> = { srt: "SRT", vtt: "WebVTT", ass: "ASS" };
const MIME: Record<SubtitleFormat, string> = {
  srt: "application/x-subrip;charset=utf-8",
  vtt: "text/vtt;charset=utf-8",
  ass: "text/plain;charset=utf-8",
};

const fileInput = ref<HTMLInputElement | null>(null);
const text = ref("");
const from = ref<SubtitleFormat | "auto">("auto");
const to = ref<SubtitleFormat>("srt");
const offsetText = ref("");
const error = ref("");

const detected = computed(() => detectSubtitleFormat(text.value));

// 用户手动改动字幕内容后，清掉上一次文件上传留下的错误提示
watch(text, () => {
  if (error.value) error.value = "";
});

const state = computed(() => {
  if (!text.value.trim()) return { error: "" as const, result: null };
  const rawOffset = offsetText.value.trim();
  const offsetSec = rawOffset === "" ? 0 : Number(rawOffset);
  if (!Number.isFinite(offsetSec)) return { error: "offset" as const, result: null };
  const result = convertSubtitle(text.value, { from: from.value, to: to.value, offsetMs: Math.round(offsetSec * 1000) });
  return { error: result.ok ? ("" as const) : result.error, result };
});

const output = computed(() => (state.value.result?.ok ? state.value.result.output : ""));
const stats = computed(() => (state.value.result?.ok ? subtitleStats(state.value.result.cues) : null));
const warnings = computed(() => (state.value.result?.ok ? state.value.result.warnings : 0));
const errorText = computed(() => {
  if (error.value) return error.value;
  const code = state.value.error;
  if (!code) return "";
  if (code === "unknown") return t("tools.subtitle-convert.errorUnknown");
  if (code === "noCues") return t("tools.subtitle-convert.errorNoCues");
  if (code === "offset") return t("tools.subtitle-convert.errorOffset");
  return "";
});

const canDownload = computed(() => state.value.result?.ok === true);

function choose(): void {
  fileInput.value?.click();
}

async function onFile(event: Event): Promise<void> {
  const input = event.target as HTMLInputElement;
  const file = input.files?.[0];
  input.value = "";
  if (!file) return;
  error.value = "";
  const lower = file.name.toLowerCase();
  if (!lower.endsWith(".srt") && !lower.endsWith(".vtt") && !lower.endsWith(".ass") && !lower.endsWith(".ssa")) {
    error.value = t("tools.subtitle-convert.needFile");
    return;
  }
  if (file.size > MAX_FILE) {
    error.value = t("tools.subtitle-convert.tooLarge");
    return;
  }
  try {
    text.value = decodeSubtitleBytes(new Uint8Array(await file.arrayBuffer()));
    from.value = "auto";
  } catch {
    error.value = t("tools.subtitle-convert.readFailed");
  }
}

function fillSample(): void {
  error.value = "";
  text.value = SAMPLE;
  from.value = "auto";
  to.value = "srt";
}

function clearAll(): void {
  text.value = "";
  offsetText.value = "";
  error.value = "";
}

function download(): void {
  const body = output.value;
  if (!body) return;
  const url = URL.createObjectURL(new Blob([body], { type: MIME[to.value] }));
  triggerDownload(url, `subtitle.${to.value}`);
  window.setTimeout(() => URL.revokeObjectURL(url), 4000);
}
</script>

<template>
  <div class="tool-grid">
    <section class="hy-panel">
      <div class="hy-panel__head">
        <h2>{{ t("common.tool.input") }}</h2>
        <div class="hy-panel__actions">
          <button id="subtitle-sample" type="button" class="hy-btn hy-btn--ghost" @click="fillSample">
            {{ t("tools.subtitle-convert.sample") }}
          </button>
          <button id="subtitle-clear" type="button" class="hy-btn hy-btn--ghost" :disabled="!text && !offsetText" @click="clearAll">
            {{ t("tools.subtitle-convert.clear") }}
          </button>
        </div>
      </div>
      <p class="hy-note">{{ t("tools.subtitle-convert.hint") }}</p>
      <div class="hy-file-row">
        <input
          ref="fileInput"
          id="subtitle-file"
          class="subtitle-native"
          type="file"
          accept=".srt,.vtt,.ass,.ssa,text/vtt,text/plain"
          tabindex="-1"
          aria-hidden="true"
          @change="onFile"
        />
        <button id="subtitle-choose" type="button" class="hy-btn hy-btn--ghost" @click="choose">
          {{ t("tools.subtitle-convert.choose") }}
        </button>
        <span v-if="detected" id="subtitle-detected" class="subtitle-detected">
          {{ t("tools.subtitle-convert.detected", { format: FORMAT_LABELS[detected] }) }}
        </span>
      </div>
      <div class="subtitle-grid">
        <div class="hy-field hy-field--plain">
          <label for="subtitle-from">{{ t("tools.subtitle-convert.from") }}</label>
          <select id="subtitle-from" v-model="from" class="hy-select">
            <option value="auto">{{ t("tools.subtitle-convert.auto") }}</option>
            <option value="srt">SRT</option>
            <option value="vtt">WebVTT</option>
            <option value="ass">ASS</option>
          </select>
        </div>
        <div class="hy-field hy-field--plain">
          <label for="subtitle-to">{{ t("tools.subtitle-convert.to") }}</label>
          <select id="subtitle-to" v-model="to" class="hy-select">
            <option value="srt">SRT</option>
            <option value="vtt">WebVTT</option>
            <option value="ass">ASS</option>
          </select>
        </div>
        <div class="hy-field hy-field--plain">
          <label for="subtitle-offset">{{ t("tools.subtitle-convert.offset") }}</label>
          <input
            id="subtitle-offset"
            v-model="offsetText"
            class="hy-input"
            type="text"
            inputmode="decimal"
            autocomplete="off"
            :placeholder="t('tools.subtitle-convert.offsetPlaceholder')"
          />
        </div>
      </div>
      <div class="hy-field hy-field--plain subtitle-input">
        <label for="subtitle-input">{{ t("tools.subtitle-convert.sourceLabel") }}</label>
        <textarea
          id="subtitle-input"
          v-model="text"
          class="hy-textarea"
          rows="13"
          spellcheck="false"
          :placeholder="t('tools.subtitle-convert.placeholder')"
        ></textarea>
      </div>
      <p v-if="errorText" class="hy-error" role="alert">{{ errorText }}</p>
      <p class="hy-note">{{ t("tools.subtitle-convert.note") }}</p>
    </section>

    <section class="hy-panel">
      <div class="hy-panel__head">
        <h2>{{ t("common.tool.output") }}</h2>
        <div class="hy-panel__actions">
          <CopyButton
            :text="output"
            :label="t('common.tool.actions.copy')"
            :copied-label="t('common.tool.actions.copied')"
            :failed-label="t('common.tool.actions.copyFailed')"
            :disabled="!output"
          />
          <button id="subtitle-download" type="button" class="hy-btn hy-btn--primary" :disabled="!canDownload" @click="download">
            {{ t("tools.subtitle-convert.download", { format: FORMAT_LABELS[to] }) }}
          </button>
        </div>
      </div>
      <div class="hy-field hy-field--plain subtitle-input">
        <label for="subtitle-output">{{ t("tools.subtitle-convert.outputLabel") }}</label>
        <textarea
          id="subtitle-output"
          class="hy-textarea hy-code"
          rows="13"
          readonly
          spellcheck="false"
          :placeholder="t('tools.subtitle-convert.outputPlaceholder')"
          :value="output"
        ></textarea>
      </div>
      <p v-if="warnings > 0" id="subtitle-warnings" class="hy-note">
        {{ t("tools.subtitle-convert.warnings", { count: warnings }) }}
      </p>
      <dl v-if="stats" id="subtitle-stats" class="hy-kv subtitle-stats">
        <dt>{{ t("tools.subtitle-convert.statCount") }}</dt>
        <dd class="hy-code">{{ stats.count }}</dd>
        <dt>{{ t("tools.subtitle-convert.statFirst") }}</dt>
        <dd class="hy-code">{{ formatSrtTime(stats.first) }}</dd>
        <dt>{{ t("tools.subtitle-convert.statLast") }}</dt>
        <dd class="hy-code">{{ formatSrtTime(stats.last) }}</dd>
        <dt>{{ t("tools.subtitle-convert.statDuration") }}</dt>
        <dd class="hy-code">{{ formatSrtTime(stats.duration) }}</dd>
        <dt>{{ t("tools.subtitle-convert.statChars") }}</dt>
        <dd class="hy-code">{{ stats.chars }}</dd>
      </dl>
    </section>
  </div>
</template>

<style scoped>
.subtitle-native {
  display: none;
}
.subtitle-detected {
  font-size: 13px;
  opacity: 0.8;
}
.subtitle-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(140px, 1fr));
  gap: 12px;
  margin-top: 12px;
}
.subtitle-input {
  margin-top: 12px;
}
.subtitle-stats {
  margin-top: 12px;
}
.subtitle-input .hy-textarea {
  min-height: 220px;
  font-family: var(--hy-mono, ui-monospace, "SFMono-Regular", Consolas, monospace);
  font-size: 13px;
}
</style>
