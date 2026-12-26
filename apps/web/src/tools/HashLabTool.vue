<script setup lang="ts">
import { computed, onBeforeUnmount, reactive, ref, watch } from "vue";
import { useRoute } from "vue-router";
import { useI18n } from "vue-i18n";
import { CopyButton } from "@haoyang/ui";

type ToolId = "hash-digest" | "hash-avalanche" | "hmac-test" | "pbkdf2-vector";

const TOOL_IDS: ToolId[] = ["hash-digest", "hash-avalanche", "hmac-test", "pbkdf2-vector"];
const ALGORITHMS = ["SHA-256", "SHA-384", "SHA-512", "SHA-1"];
const OUTPUT_KEYS: Record<ToolId, string[]> = {
  "hash-digest": ["digestHex", "byteLength", "bitLength"],
  "hash-avalanche": ["originalDigest", "flippedDigest", "differingBits", "totalBits", "avalanchePercent"],
  "hmac-test": ["hmacHex", "hmacBits", "messageBytes"],
  "pbkdf2-vector": ["derivedHex", "derivedBase64", "derivedBits"],
};
const PRIMARY_KEYS: Record<ToolId, string> = {
  "hash-digest": "digestHex",
  "hash-avalanche": "originalDigest",
  "hmac-test": "hmacHex",
  "pbkdf2-vector": "derivedHex",
};

const route = useRoute();
const { t } = useI18n();

const id = computed<ToolId>(() => {
  const param = String(route.params.id);
  return TOOL_IDS.includes(param as ToolId) ? (param as ToolId) : "hash-digest";
});

interface FormState {
  text: string;
  key: string;
  message: string;
  password: string;
  salt: string;
  iterations: string;
  outputBytes: string;
  algorithm: string;
}

const form = reactive<FormState>({
  text: "hello",
  key: "Jefe",
  message: "what do ya want for nothing?",
  password: "password",
  salt: "salt",
  iterations: "1",
  outputBytes: "32",
  algorithm: "SHA-256",
});

const result = ref<Record<string, string>>({});
const error = ref("");
const busy = ref(false);

const outputKeys = computed(() => OUTPUT_KEYS[id.value]);
const primaryText = computed(() => result.value[PRIMARY_KEYS[id.value]] ?? "");
const hasResult = computed(() => Object.keys(result.value).length > 0);

const encoder = new TextEncoder();
let seq = 0;
let timer: ReturnType<typeof setTimeout> | null = null;

function toHex(bytes: Uint8Array): string {
  let out = "";
  for (const byte of bytes) out += byte.toString(16).padStart(2, "0");
  return out;
}

const BASE64_ALPHABET = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";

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

function toArrayBuffer(bytes: Uint8Array): ArrayBuffer {
  const copy = new Uint8Array(bytes.length);
  copy.set(bytes);
  return copy.buffer;
}

async function digestBytes(algorithm: string, data: Uint8Array): Promise<Uint8Array> {
  const buffer = await crypto.subtle.digest(algorithm, toArrayBuffer(data));
  return new Uint8Array(buffer);
}

async function computeFor(toolId: ToolId, token: number): Promise<Record<string, string>> {
  if (typeof crypto === "undefined" || !crypto.subtle) throw new Error("failed");

  if (toolId === "hash-avalanche") {
    if (form.text.length === 0) throw new Error("empty");
    const bytes = encoder.encode(form.text);
    const flipped = bytes.slice();
    flipped[flipped.length - 1] = (flipped[flipped.length - 1] ?? 0) ^ 1;
    const [original, altered] = await Promise.all([
      digestBytes("SHA-256", bytes),
      digestBytes("SHA-256", flipped),
    ]);
    if (token !== seq) return {};
    let differingBits = 0;
    for (let i = 0; i < original.length; i += 1) {
      let diff = (original[i] ?? 0) ^ (altered[i] ?? 0);
      while (diff > 0) {
        differingBits += diff & 1;
        diff >>>= 1;
      }
    }
    const totalBits = original.length * 8;
    return {
      originalDigest: toHex(original),
      flippedDigest: toHex(altered),
      differingBits: String(differingBits),
      totalBits: String(totalBits),
      avalanchePercent: ((differingBits / totalBits) * 100).toFixed(2),
    };
  }

  if (toolId === "hash-digest") {
    const digest = await digestBytes(form.algorithm, encoder.encode(form.text));
    if (token !== seq) return {};
    return { digestHex: toHex(digest), byteLength: String(digest.length), bitLength: String(digest.length * 8) };
  }

  if (toolId === "hmac-test") {
    if (form.key.length === 0) throw new Error("emptyKey");
    const key = await crypto.subtle.importKey(
      "raw",
      toArrayBuffer(encoder.encode(form.key)),
      { name: "HMAC", hash: form.algorithm },
      false,
      ["sign"]
    );
    const message = encoder.encode(form.message);
    const signature = await crypto.subtle.sign("HMAC", key, toArrayBuffer(message));
    if (token !== seq) return {};
    const bytes = new Uint8Array(signature);
    return { hmacHex: toHex(bytes), hmacBits: String(bytes.length * 8), messageBytes: String(message.length) };
  }

  const iterations = Number(form.iterations.trim());
  const outputBytes = Number(form.outputBytes.trim());
  if (!Number.isInteger(iterations) || iterations < 1 || iterations > 5000000) throw new Error("invalid");
  if (!Number.isInteger(outputBytes) || outputBytes < 1 || outputBytes > 128) throw new Error("invalid");
  const baseKey = await crypto.subtle.importKey(
    "raw",
    toArrayBuffer(encoder.encode(form.password)),
    "PBKDF2",
    false,
    ["deriveBits"]
  );
  const derived = await crypto.subtle.deriveBits(
    {
      name: "PBKDF2",
      salt: toArrayBuffer(encoder.encode(form.salt)),
      iterations,
      hash: form.algorithm,
    },
    baseKey,
    outputBytes * 8
  );
  if (token !== seq) return {};
  const bytes = new Uint8Array(derived);
  return { derivedHex: toHex(bytes), derivedBase64: toBase64(bytes), derivedBits: String(bytes.length * 8) };
}

async function runCompute(): Promise<void> {
  const token = ++seq;
  const currentId = id.value;
  busy.value = true;
  error.value = "";
  try {
    const computed = await computeFor(currentId, token);
    if (token !== seq) return;
    result.value = computed;
  } catch (err) {
    if (token !== seq) return;
    result.value = {};
    const code = err instanceof Error ? err.message : "";
    const known = ["empty", "emptyKey", "invalid"];
    error.value = known.includes(code) ? t(`tools.${currentId}.${code}`) : t(`tools.${currentId}.failed`);
  } finally {
    if (token === seq) busy.value = false;
  }
}

function schedule(): void {
  if (timer) clearTimeout(timer);
  timer = setTimeout(() => {
    timer = null;
    void runCompute();
  }, 60);
}

watch(
  id,
  (value) => {
    if (value === "hash-digest") Object.assign(form, { text: "hello", algorithm: "SHA-256" });
    else if (value === "hash-avalanche") Object.assign(form, { text: "hello" });
    else if (value === "hmac-test") Object.assign(form, { key: "Jefe", message: "what do ya want for nothing?", algorithm: "SHA-256" });
    else Object.assign(form, { password: "password", salt: "salt", iterations: "1", outputBytes: "32", algorithm: "SHA-256" });
  },
  { immediate: true }
);

watch(
  [
    id,
    () => form.text,
    () => form.key,
    () => form.message,
    () => form.password,
    () => form.salt,
    () => form.iterations,
    () => form.outputBytes,
    () => form.algorithm,
  ],
  () => schedule(),
  { immediate: true }
);

onBeforeUnmount(() => {
  if (timer) clearTimeout(timer);
  seq += 1;
});
</script>

<template>
  <div class="tool-stack">
    <section class="hy-panel">
      <div class="hy-panel__head">
        <h2>{{ t(`tools.${id}.name`) }}</h2>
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
      <p class="hy-note">{{ t(`tools.${id}.hint`) }}</p>
      <div class="hy-form-row hash-form">
        <div v-if="id === 'hash-digest' || id === 'hash-avalanche'" class="hy-field hy-field--plain hash-wide">
          <label for="hash-text">{{ t(`tools.${id}.fields.text`) }}</label>
          <textarea id="hash-text" v-model="form.text" class="hy-textarea" rows="3" spellcheck="false" />
        </div>
        <template v-else-if="id === 'hmac-test'">
          <div class="hy-field hy-field--plain">
            <label for="hash-key">{{ t("tools.hmac-test.fields.key") }}</label>
            <input id="hash-key" v-model="form.key" class="hy-input" type="text" autocomplete="off" spellcheck="false" />
          </div>
          <div class="hy-field hy-field--plain hash-wide">
            <label for="hash-message">{{ t("tools.hmac-test.fields.message") }}</label>
            <textarea id="hash-message" v-model="form.message" class="hy-textarea" rows="2" spellcheck="false" />
          </div>
        </template>
        <template v-else>
          <div class="hy-field hy-field--plain">
            <label for="hash-password">{{ t("tools.pbkdf2-vector.fields.password") }}</label>
            <input id="hash-password" v-model="form.password" class="hy-input" type="text" autocomplete="off" spellcheck="false" />
          </div>
          <div class="hy-field hy-field--plain">
            <label for="hash-salt">{{ t("tools.pbkdf2-vector.fields.salt") }}</label>
            <input id="hash-salt" v-model="form.salt" class="hy-input" type="text" autocomplete="off" spellcheck="false" />
          </div>
          <div class="hy-field hy-field--plain">
            <label for="hash-iterations">{{ t("tools.pbkdf2-vector.fields.iterations") }}</label>
            <input id="hash-iterations" v-model="form.iterations" class="hy-input" type="text" inputmode="numeric" autocomplete="off" spellcheck="false" />
          </div>
          <div class="hy-field hy-field--plain">
            <label for="hash-output-bytes">{{ t("tools.pbkdf2-vector.fields.outputBytes") }}</label>
            <input id="hash-output-bytes" v-model="form.outputBytes" class="hy-input" type="text" inputmode="numeric" autocomplete="off" spellcheck="false" />
          </div>
        </template>
        <div v-if="id !== 'hash-avalanche'" class="hy-field hy-field--plain">
          <label for="hash-algorithm">{{ t(`tools.${id}.fields.algorithm`) }}</label>
          <select id="hash-algorithm" v-model="form.algorithm" class="hy-select">
            <option v-for="alg in ALGORITHMS" :key="alg" :value="alg">{{ alg }}</option>
          </select>
        </div>
      </div>
      <p v-if="error" id="hash-error" class="hy-error" role="alert">{{ error }}</p>
      <p v-else-if="busy" id="hash-busy" class="hy-note">{{ t("common.tool.actions.working") }}</p>
      <dl v-if="!error && hasResult" id="hash-result" class="hy-kv hash-result">
        <template v-for="key in outputKeys" :key="key">
          <dt>{{ t(`tools.${id}.outputs.${key}`) }}</dt>
          <dd><code :id="`hash-out-${key}`" class="hy-code hash-val">{{ result[key] }}</code></dd>
        </template>
      </dl>
    </section>
  </div>
</template>

<style scoped>
.hash-form {
  align-items: flex-end;
}
.hash-wide {
  flex: 1 1 100%;
  min-width: 0;
}
.hash-result {
  margin-top: 10px;
  max-width: 760px;
}
.hash-val {
  word-break: break-all;
  white-space: normal;
}
</style>
