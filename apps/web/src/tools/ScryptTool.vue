<script setup lang="ts">
import { computed, onBeforeUnmount, reactive, ref, watch } from "vue";
import { useI18n } from "vue-i18n";
import { CopyButton } from "@haoyang/ui";
import { scrypt } from "@haoyang/file-tools";

const { t } = useI18n();

interface FormState {
  password: string;
  salt: string;
  n: string;
  r: string;
  p: string;
  dkLen: string;
}

interface ScryptResult {
  derivedHex: string;
  derivedBase64: string;
  derivedBytes: number;
  derivedBits: number;
  memoryKib: number;
}

const PRESETS = [
  { id: "v1", password: "", salt: "", n: "16", r: "1", p: "1", dkLen: "64" },
  { id: "v2", password: "password", salt: "NaCl", n: "1024", r: "8", p: "16", dkLen: "64" },
  { id: "v3", password: "pleaseletmein", salt: "SodiumChloride", n: "16384", r: "8", p: "1", dkLen: "64" },
] as const;

const form = reactive<FormState>({
  password: "pleaseletmein",
  salt: "SodiumChloride",
  n: "1024",
  r: "8",
  p: "1",
  dkLen: "64",
});

const result = ref<ScryptResult | null>(null);
const error = ref("");
let timer: ReturnType<typeof setTimeout> | null = null;

const BASE64_ALPHABET = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";

function toHex(bytes: Uint8Array): string {
  let out = "";
  for (const byte of bytes) out += byte.toString(16).padStart(2, "0");
  return out;
}

function toBase64(bytes: Uint8Array): string {
  let out = "";
  for (let i = 0; i < bytes.length; i += 3) {
    const b0 = bytes[i] ?? 0;
    const b1 = bytes[i + 1];
    const b2 = bytes[i + 2];
    const triple = (b0 << 16) | ((b1 ?? 0) << 8) | (b2 ?? 0);
    out += BASE64_ALPHABET[(triple >> 18) & 63] ?? "";
    out += BASE64_ALPHABET[(triple >> 12) & 63] ?? "";
    out += b1 === undefined ? "=" : (BASE64_ALPHABET[(triple >> 6) & 63] ?? "");
    out += b2 === undefined ? "=" : (BASE64_ALPHABET[triple & 63] ?? "");
  }
  return out;
}

function parseInteger(text: string): number | null {
  const trimmed = text.trim();
  if (!/^\d+$/.test(trimmed)) return null;
  const value = Number(trimmed);
  return Number.isSafeInteger(value) ? value : null;
}

function compute(): void {
  const N = parseInteger(form.n);
  const r = parseInteger(form.r);
  const p = parseInteger(form.p);
  const dkLen = parseInteger(form.dkLen);
  if (N === null || r === null || p === null || dkLen === null) {
    result.value = null;
    error.value = t("tools.scrypt-vector.invalid");
    return;
  }
  try {
    const derived = scrypt(form.password, form.salt, { N, r, p, dkLen });
    result.value = {
      derivedHex: toHex(derived),
      derivedBase64: toBase64(derived),
      derivedBytes: derived.length,
      derivedBits: derived.length * 8,
      memoryKib: Math.round((128 * N * r) / 1024),
    };
    error.value = "";
  } catch (err) {
    result.value = null;
    const code = err instanceof Error ? err.message : "";
    error.value = code === "toolarge" ? t("tools.scrypt-vector.tooLarge") : t("tools.scrypt-vector.invalid");
  }
}

function schedule(delay = 80): void {
  if (timer) clearTimeout(timer);
  timer = setTimeout(() => {
    timer = null;
    compute();
  }, delay);
}

function applyPreset(preset: (typeof PRESETS)[number]): void {
  form.password = preset.password;
  form.salt = preset.salt;
  form.n = preset.n;
  form.r = preset.r;
  form.p = preset.p;
  form.dkLen = preset.dkLen;
  schedule(0);
}

watch(
  [() => form.password, () => form.salt, () => form.n, () => form.r, () => form.p, () => form.dkLen],
  () => schedule(),
  { immediate: true }
);

onBeforeUnmount(() => {
  if (timer) clearTimeout(timer);
});

const primaryText = computed(() => result.value?.derivedHex ?? "");
</script>

<template>
  <div class="tool-stack">
    <section class="hy-panel">
      <div class="hy-panel__head">
        <h2>{{ t("tools.scrypt-vector.name") }}</h2>
        <div class="hy-panel__actions">
          <CopyButton
            :text="primaryText"
            :label="t('common.tool.actions.copy')"
            :copied-label="t('common.tool.actions.copied')"
            :failed-label="t('common.tool.actions.copyFailed')"
            :disabled="primaryText === ''"
          />
        </div>
      </div>
      <p class="hy-note">{{ t("tools.scrypt-vector.hint") }}</p>
      <div class="sc-presets">
        <span class="hy-note">{{ t("tools.scrypt-vector.presetLabel") }}</span>
        <button
          v-for="preset in PRESETS"
          :id="`scrypt-${preset.id}`"
          :key="preset.id"
          type="button"
          class="hy-btn hy-btn--ghost"
          :title="`N=${preset.n} r=${preset.r} p=${preset.p} dkLen=${preset.dkLen}`"
          @click="applyPreset(preset)"
        >
          {{ t(`tools.scrypt-vector.preset${preset.id.toUpperCase()}`) }}
        </button>
      </div>
      <div class="hy-form-row">
        <div class="hy-field hy-field--plain">
          <label for="scrypt-password">{{ t("tools.scrypt-vector.fields.password") }}</label>
          <input
            id="scrypt-password"
            v-model="form.password"
            class="hy-input"
            type="text"
            autocomplete="off"
            spellcheck="false"
          />
        </div>
        <div class="hy-field hy-field--plain">
          <label for="scrypt-salt">{{ t("tools.scrypt-vector.fields.salt") }}</label>
          <input
            id="scrypt-salt"
            v-model="form.salt"
            class="hy-input"
            type="text"
            autocomplete="off"
            spellcheck="false"
          />
        </div>
        <div class="hy-field hy-field--plain">
          <label for="scrypt-n">{{ t("tools.scrypt-vector.fields.n") }}</label>
          <input
            id="scrypt-n"
            v-model="form.n"
            class="hy-input"
            type="text"
            inputmode="numeric"
            autocomplete="off"
            spellcheck="false"
          />
        </div>
        <div class="hy-field hy-field--plain">
          <label for="scrypt-r">{{ t("tools.scrypt-vector.fields.r") }}</label>
          <input
            id="scrypt-r"
            v-model="form.r"
            class="hy-input"
            type="text"
            inputmode="numeric"
            autocomplete="off"
            spellcheck="false"
          />
        </div>
        <div class="hy-field hy-field--plain">
          <label for="scrypt-p">{{ t("tools.scrypt-vector.fields.p") }}</label>
          <input
            id="scrypt-p"
            v-model="form.p"
            class="hy-input"
            type="text"
            inputmode="numeric"
            autocomplete="off"
            spellcheck="false"
          />
        </div>
        <div class="hy-field hy-field--plain">
          <label for="scrypt-dklen">{{ t("tools.scrypt-vector.fields.dkLen") }}</label>
          <input
            id="scrypt-dklen"
            v-model="form.dkLen"
            class="hy-input"
            type="text"
            inputmode="numeric"
            autocomplete="off"
            spellcheck="false"
          />
        </div>
      </div>
      <p v-if="error" id="scrypt-error" class="hy-error" role="alert">{{ error }}</p>
      <dl v-else-if="result" id="scrypt-result" class="hy-kv sc-result">
        <dt>{{ t("tools.scrypt-vector.outputs.derivedHex") }}</dt>
        <dd><code id="scrypt-out-hex" class="hy-code sc-val">{{ result.derivedHex }}</code></dd>
        <dt>{{ t("tools.scrypt-vector.outputs.derivedBase64") }}</dt>
        <dd><code id="scrypt-out-base64" class="hy-code sc-val">{{ result.derivedBase64 }}</code></dd>
        <dt>{{ t("tools.scrypt-vector.outputs.derivedBytes") }}</dt>
        <dd><span id="scrypt-out-bytes" class="hy-code">{{ result.derivedBytes }}</span></dd>
        <dt>{{ t("tools.scrypt-vector.outputs.derivedBits") }}</dt>
        <dd><span id="scrypt-out-bits" class="hy-code">{{ result.derivedBits }}</span></dd>
        <dt>{{ t("tools.scrypt-vector.outputs.memoryKib") }}</dt>
        <dd><span id="scrypt-out-memory" class="hy-code">{{ result.memoryKib }}</span></dd>
      </dl>
    </section>
  </div>
</template>

<style scoped>
.sc-presets {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
}
.sc-result {
  margin-top: 10px;
  max-width: 820px;
}
.sc-val {
  word-break: break-all;
  white-space: normal;
}
</style>
