<script setup lang="ts">
import { computed, ref } from "vue";
import { useI18n } from "vue-i18n";
import { formatBytes } from "@haoyang/image-tools";
import { RENAME_DEFAULTS, planRename, zipStore, type RenameCaseMode, type RenameOptions, type ZipEntry } from "@haoyang/file-tools";
import { triggerDownload } from "./imageRuntime";

const { t } = useI18n();

const MAX_FILE = 100 * 1024 * 1024;
const MAX_TOTAL = 300 * 1024 * 1024;

const fileInput = ref<HTMLInputElement | null>(null);
const files = ref<File[]>([]);
const template = ref(RENAME_DEFAULTS.template);
const find = ref(RENAME_DEFAULTS.find);
const replace = ref(RENAME_DEFAULTS.replace);
const useRegex = ref(false);
const ignoreCase = ref(false);
const caseMode = ref<RenameCaseMode>("keep");
const keepExt = ref(true);
const startText = ref("1");
const stepText = ref("1");
const padText = ref("0");
const busy = ref(false);
const error = ref("");

const PRESETS: { labelKey: string; value: string }[] = [
  { labelKey: "presetName", value: "{name}" },
  { labelKey: "presetNameNum", value: "{name}-{n}" },
  { labelKey: "presetNumName", value: "{n}-{name}" },
];

function toNumber(text: string): number {
  const trimmed = String(text ?? "").trim();
  return trimmed === "" ? 0 : Number(trimmed);
}

const options = computed<RenameOptions>(() => ({
  template: template.value,
  find: find.value,
  replace: replace.value,
  useRegex: useRegex.value,
  ignoreCase: ignoreCase.value,
  caseMode: caseMode.value,
  start: toNumber(startText.value),
  step: toNumber(stepText.value),
  pad: toNumber(padText.value),
  keepExt: keepExt.value,
}));

const plan = computed(() => planRename(files.value.map((file) => file.name), options.value));

const rows = computed(() =>
  plan.value.rows.map((row, index) => ({ ...row, size: files.value[index]?.size ?? 0 }))
);

const planError = computed(() => {
  const code = plan.value.error;
  if (!code) return "";
  if (code === "regex") return t("tools.file-rename.errorRegex");
  if (code === "number") return t("tools.file-rename.errorNumber");
  return t("tools.file-rename.errorTemplate");
});

const sizeError = computed(() => {
  if (files.value.some((file) => file.size > MAX_FILE)) return t("tools.file-rename.tooLarge");
  if (files.value.reduce((sum, file) => sum + file.size, 0) > MAX_TOTAL) return t("tools.file-rename.tooMany");
  return "";
});

function choose(): void {
  fileInput.value?.click();
}

function onFiles(event: Event): void {
  const input = event.target as HTMLInputElement;
  files.value = Array.from(input.files ?? []);
  input.value = "";
  error.value = "";
}

function clearAll(): void {
  files.value = [];
  error.value = "";
}

function applyPreset(value: string): void {
  template.value = value;
}

async function downloadZip(): Promise<void> {
  if (busy.value || files.value.length === 0 || planError.value || sizeError.value) return;
  busy.value = true;
  error.value = "";
  try {
    const entries: ZipEntry[] = [];
    for (let index = 0; index < files.value.length; index += 1) {
      const file = files.value[index];
      const buffer = await file.arrayBuffer();
      entries.push({ name: rows.value[index].next, data: new Uint8Array(buffer) });
    }
    const bytes = zipStore(entries);
    const url = URL.createObjectURL(new Blob([bytes.buffer], { type: "application/zip" }));
    triggerDownload(url, "renamed-files.zip");
    window.setTimeout(() => URL.revokeObjectURL(url), 4000);
  } catch {
    error.value = t("tools.file-rename.zipFailed");
  } finally {
    busy.value = false;
  }
}
</script>

<template>
  <div class="tool-stack">
    <section class="hy-panel">
      <div class="hy-panel__head">
        <h2>{{ t("common.tool.input") }}</h2>
        <div class="hy-panel__actions">
          <button id="rename-clear" type="button" class="hy-btn hy-btn--ghost" :disabled="files.length === 0" @click="clearAll">
            {{ t("tools.file-rename.clear") }}
          </button>
        </div>
      </div>
      <p class="hy-note">{{ t("tools.file-rename.hint") }}</p>
      <div class="hy-file-row">
        <input
          ref="fileInput"
          id="rename-files"
          class="rename-native"
          type="file"
          multiple
          tabindex="-1"
          aria-hidden="true"
          @change="onFiles"
        />
        <button id="rename-choose" type="button" class="hy-btn hy-btn--ghost" @click="choose">
          {{ t("tools.file-rename.choose") }}
        </button>
        <span class="rename-picked">{{ t("tools.file-rename.picked", { count: files.length }) }}</span>
      </div>

      <div class="rename-grid">
        <div class="hy-field hy-field--plain rename-wide">
          <label for="rename-template">{{ t("tools.file-rename.template") }}</label>
          <input id="rename-template" v-model="template" class="hy-input hy-code" type="text" autocomplete="off" spellcheck="false" />
          <p class="hy-note">{{ t("tools.file-rename.templateNote") }}</p>
          <div class="rename-presets">
            <button
              v-for="preset in PRESETS"
              :key="preset.value"
              type="button"
              class="hy-chip rename-preset"
              :class="{ 'hy-chip--active': template === preset.value }"
              @click="applyPreset(preset.value)"
            >
              {{ t(`tools.file-rename.${preset.labelKey}`) }}
            </button>
          </div>
        </div>
        <div class="hy-field hy-field--plain">
          <label for="rename-find">{{ t("tools.file-rename.find") }}</label>
          <input id="rename-find" v-model="find" class="hy-input" type="text" autocomplete="off" spellcheck="false" />
        </div>
        <div class="hy-field hy-field--plain">
          <label for="rename-replace">{{ t("tools.file-rename.replace") }}</label>
          <input id="rename-replace" v-model="replace" class="hy-input" type="text" autocomplete="off" spellcheck="false" />
        </div>
        <div class="hy-field hy-field--plain">
          <label for="rename-start">{{ t("tools.file-rename.start") }}</label>
          <input id="rename-start" v-model="startText" class="hy-input" type="text" inputmode="numeric" autocomplete="off" />
        </div>
        <div class="hy-field hy-field--plain">
          <label for="rename-step">{{ t("tools.file-rename.step") }}</label>
          <input id="rename-step" v-model="stepText" class="hy-input" type="text" inputmode="numeric" autocomplete="off" />
        </div>
        <div class="hy-field hy-field--plain">
          <label for="rename-pad">{{ t("tools.file-rename.pad") }}</label>
          <input id="rename-pad" v-model="padText" class="hy-input" type="text" inputmode="numeric" autocomplete="off" />
        </div>
        <div class="hy-field hy-field--plain">
          <label for="rename-case">{{ t("tools.file-rename.caseMode") }}</label>
          <select id="rename-case" v-model="caseMode" class="hy-select">
            <option value="keep">{{ t("tools.file-rename.caseKeep") }}</option>
            <option value="lower">{{ t("tools.file-rename.caseLower") }}</option>
            <option value="upper">{{ t("tools.file-rename.caseUpper") }}</option>
          </select>
        </div>
      </div>
      <div class="rename-checks">
        <label class="hy-check">
          <input v-model="useRegex" type="checkbox" />
          <span>{{ t("tools.file-rename.useRegex") }}</span>
        </label>
        <label class="hy-check">
          <input v-model="ignoreCase" type="checkbox" />
          <span>{{ t("tools.file-rename.ignoreCase") }}</span>
        </label>
        <label class="hy-check">
          <input id="rename-keepext" v-model="keepExt" type="checkbox" />
          <span>{{ t("tools.file-rename.keepExt") }}</span>
        </label>
      </div>
      <p v-if="planError" class="hy-error" role="alert">{{ planError }}</p>
      <p v-else-if="sizeError" class="hy-error" role="alert">{{ sizeError }}</p>
      <p class="hy-note">{{ t("tools.file-rename.note") }}</p>
    </section>

    <section class="hy-panel">
      <div class="hy-panel__head">
        <h2>{{ t("common.tool.output") }}</h2>
        <div class="hy-panel__actions">
          <button
            id="rename-download"
            type="button"
            class="hy-btn hy-btn--primary"
            :disabled="busy || files.length === 0 || !!planError || !!sizeError"
            @click="downloadZip"
          >
            {{ busy ? t("tools.file-rename.working") : t("tools.file-rename.download") }}
          </button>
        </div>
      </div>
      <p v-if="rows.length === 0" class="hy-note">{{ t("tools.file-rename.empty") }}</p>
      <template v-else>
        <p id="rename-count" class="rename-count">
          {{ t("tools.file-rename.count", { total: rows.length, changed: plan.changedCount, conflict: rows.filter((r) => r.conflict).length }) }}
        </p>
        <div class="rename-table-wrap">
          <table class="hy-table rename-table">
            <thead>
              <tr>
                <th>{{ t("tools.file-rename.colOriginal") }}</th>
                <th>{{ t("tools.file-rename.colNext") }}</th>
                <th>{{ t("tools.file-rename.colSize") }}</th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="row in rows" :key="row.index" :class="{ 'is-changed': row.changed, 'is-conflict': row.conflict }">
                <td class="hy-code rename-old">{{ row.original }}</td>
                <td class="hy-code rename-new">
                  <span class="rename-next">{{ row.next }}</span>
                  <span v-if="row.conflict" class="rename-tag">{{ t("tools.file-rename.conflictTip") }}</span>
                </td>
                <td class="rename-size">{{ formatBytes(row.size) }}</td>
              </tr>
            </tbody>
          </table>
        </div>
      </template>
      <p v-if="error" class="hy-error" role="alert">{{ error }}</p>
    </section>
  </div>
</template>

<style scoped>
.rename-native {
  display: none;
}
.rename-picked {
  font-size: 13px;
  opacity: 0.75;
}
.rename-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(150px, 1fr));
  gap: 12px;
  margin-top: 14px;
}
.rename-wide {
  grid-column: 1 / -1;
}
.rename-presets {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  margin-top: 8px;
}
.rename-preset {
  cursor: pointer;
}
.rename-checks {
  display: flex;
  flex-wrap: wrap;
  gap: 16px;
  margin-top: 14px;
}
.rename-count {
  margin: 0 0 10px;
  font-size: 14px;
}
.rename-table-wrap {
  overflow-x: auto;
}
.rename-table {
  width: 100%;
  border-collapse: collapse;
  font-size: 14px;
}
.rename-table th,
.rename-table td {
  padding: 8px 10px;
  text-align: left;
  border-bottom: 1px solid var(--hy-border, #e5e7eb);
  vertical-align: top;
}
.rename-table tr.is-changed .rename-new {
  font-weight: 600;
}
.rename-table tr.is-conflict .rename-new {
  color: var(--hy-warn, #b45309);
}
.rename-tag {
  display: inline-block;
  margin-left: 6px;
  padding: 1px 6px;
  font-size: 12px;
  border-radius: 6px;
  background: rgba(180, 83, 9, 0.12);
}
.rename-old {
  word-break: break-all;
}
.rename-new {
  word-break: break-all;
}
.rename-size {
  white-space: nowrap;
  opacity: 0.75;
}
</style>
