<script setup lang="ts">
import { computed, nextTick, ref, shallowRef, watch } from "vue";
import { useI18n } from "vue-i18n";
import { CopyButton } from "@haoyang/ui";
import {
  JSON_TREE_MAX_UNDO,
  appendChildAtPath,
  defaultExpanded,
  flattenTree,
  formatJson,
  getAtPath,
  moveArrayItem,
  parseJsonTree,
  pathKey,
  removeAtPath,
  renameKeyAtPath,
  rekeyExpanded,
  setNodeTypeAtPath,
  setValueAtPath,
  valueFromInput,
  type JsonNodeKind,
  type JsonTreeError,
  type JsonValue,
  type TreeRow,
} from "@haoyang/file-tools";
import { triggerDownload } from "./imageRuntime";

const { t } = useI18n();

const SAMPLE = `{
  "name": "昊炀开源工具箱",
  "version": "0.49.0",
  "free": true,
  "tags": ["json", "tree", "editor"],
  "meta": {
    "author": "HY",
    "stars": 128,
    "nullable": null
  }
}`;

const KINDS: JsonNodeKind[] = ["string", "number", "boolean", "null", "object", "array"];

const input = ref("");
const loaded = ref(false);
const tree = shallowRef<JsonValue>(null);
const parseError = ref<JsonTreeError | "">("");
const expanded = ref<Set<string>>(new Set());
const undoStack = shallowRef<JsonValue[]>([]);
const redoStack = shallowRef<JsonValue[]>([]);
const editing = ref<{ key: string; mode: "value" | "key" } | null>(null);
const editText = ref("");
const editError = ref("");
const treeBox = ref<HTMLElement | null>(null);

watch(input, () => {
  cancelEdit();
  undoStack.value = [];
  redoStack.value = [];
  if (!input.value.trim()) {
    loaded.value = false;
    tree.value = null;
    parseError.value = "";
    expanded.value = new Set();
    return;
  }
  const parsed = parseJsonTree(input.value);
  if (!parsed.ok) {
    loaded.value = false;
    tree.value = null;
    parseError.value = parsed.error;
    expanded.value = new Set();
    return;
  }
  parseError.value = "";
  loaded.value = true;
  tree.value = parsed.value;
  expanded.value = defaultExpanded(parsed.value, 2);
});

const rows = computed<TreeRow[]>(() => (loaded.value ? flattenTree(tree.value, expanded.value) : []));
const output = computed(() => (loaded.value ? formatJson(tree.value) : ""));
const canUndo = computed(() => undoStack.value.length > 0);
const canRedo = computed(() => redoStack.value.length > 0);
const parseErrorText = computed(() => {
  const code = parseError.value;
  if (!code || code === "empty") return "";
  return t(`tools.json-tree.errors.${code}`);
});

function fillSample(): void {
  input.value = SAMPLE;
}

function clearAll(): void {
  input.value = "";
}

function commit(next: JsonValue): void {
  if (!loaded.value || next === tree.value) return;
  const stack = [...undoStack.value, tree.value];
  if (stack.length > JSON_TREE_MAX_UNDO) stack.shift();
  undoStack.value = stack;
  redoStack.value = [];
  tree.value = next;
  editError.value = "";
}

function undo(): void {
  if (!loaded.value || undoStack.value.length === 0) return;
  cancelEdit();
  const stack = [...undoStack.value];
  const previous = stack.pop()!;
  undoStack.value = stack;
  redoStack.value = [...redoStack.value, tree.value];
  tree.value = previous;
  editError.value = "";
}

function redo(): void {
  if (!loaded.value || redoStack.value.length === 0) return;
  cancelEdit();
  const stack = [...redoStack.value];
  const next = stack.pop()!;
  redoStack.value = stack;
  undoStack.value = [...undoStack.value, tree.value];
  tree.value = next;
  editError.value = "";
}

async function focusEditInput(): Promise<void> {
  await nextTick();
  const el = treeBox.value?.querySelector<HTMLInputElement>(".jt-input");
  el?.focus();
  el?.select();
}

function cancelEdit(): void {
  editing.value = null;
  editText.value = "";
  editError.value = "";
}

function beginValueEdit(row: TreeRow): void {
  if (row.kind !== "string" && row.kind !== "number") return;
  editing.value = { key: pathKey(row.path), mode: "value" };
  editText.value = row.kind === "string" ? (row.value as string) : String(row.value);
  editError.value = "";
  void focusEditInput();
}

function beginKeyEdit(row: TreeRow): void {
  if (row.keyName === null) return;
  editing.value = { key: pathKey(row.path), mode: "key" };
  editText.value = row.keyName;
  editError.value = "";
  void focusEditInput();
}

function commitEdit(row: TreeRow): void {
  if (!loaded.value || !editing.value) return;
  const current = tree.value;
  if (editing.value.mode === "value") {
    const node = getAtPath(current, row.path);
    if (node === undefined) {
      cancelEdit();
      return;
    }
    const parsed = valueFromInput(node, editText.value);
    if (!parsed.ok) {
      editError.value = t("tools.json-tree.numberInvalid");
      return;
    }
    commit(setValueAtPath(current, row.path, parsed.value));
    cancelEdit();
    return;
  }

  const parentPath = row.path.slice(0, -1);
  const renamed = renameKeyAtPath(current, parentPath, row.keyName ?? "", editText.value);
  if (!renamed.ok) {
    editError.value =
      renamed.reason === "empty"
        ? t("tools.json-tree.keyEmpty")
        : renamed.reason === "duplicate"
          ? t("tools.json-tree.keyDuplicate")
          : t("tools.json-tree.errors.invalid");
    return;
  }
  const nextPath = [...parentPath, editText.value.trim()];
  expanded.value = rekeyExpanded(expanded.value, row.path, nextPath);
  commit(renamed.root);
  cancelEdit();
}

function toggle(row: TreeRow): void {
  if (row.childCount === 0) return;
  const next = new Set(expanded.value);
  const key = pathKey(row.path);
  if (next.has(key)) next.delete(key);
  else next.add(key);
  expanded.value = next;
}

function expandAll(): void {
  if (!loaded.value) return;
  expanded.value = defaultExpanded(tree.value, Number.MAX_SAFE_INTEGER);
}

function collapseAll(): void {
  expanded.value = new Set();
}

function toggleBoolean(row: TreeRow): void {
  if (!loaded.value) return;
  commit(setValueAtPath(tree.value, row.path, !(row.value === true)));
}

function changeType(row: TreeRow, event: Event): void {
  if (!loaded.value) return;
  const select = event.target as HTMLSelectElement;
  const nextType = select.value as JsonNodeKind;
  commit(setNodeTypeAtPath(tree.value, row.path, nextType));
  if (editing.value?.key === pathKey(row.path)) cancelEdit();
  if (nextType === "object" || nextType === "array") {
    const next = new Set(expanded.value);
    next.add(pathKey(row.path));
    expanded.value = next;
  }
}

function addChild(row: TreeRow): void {
  if (!loaded.value) return;
  const next = appendChildAtPath(tree.value, row.path);
  if (next === tree.value) return;
  commit(next);
  const set = new Set(expanded.value);
  set.add(pathKey(row.path));
  expanded.value = set;
}

function removeNode(row: TreeRow): void {
  if (!loaded.value || row.path.length === 0) return;
  if (editing.value?.key === pathKey(row.path)) cancelEdit();
  commit(removeAtPath(tree.value, row.path));
}

function moveItem(row: TreeRow, delta: -1 | 1): void {
  if (!loaded.value || row.index === null) return;
  commit(moveArrayItem(tree.value, row.path.slice(0, -1), row.index, delta));
}

function summaryText(row: TreeRow): string {
  return row.kind === "object"
    ? t("tools.json-tree.fieldCount", { count: row.childCount })
    : t("tools.json-tree.itemCount", { count: row.childCount });
}

function displayValue(row: TreeRow): string {
  if (row.kind === "string") {
    const raw = JSON.stringify(row.value);
    return raw.length > 80 ? `${raw.slice(0, 79)}…` : raw;
  }
  if (row.kind === "number") return String(row.value);
  if (row.kind === "null") return "null";
  return "";
}

function downloadJson(): void {
  if (!loaded.value) return;
  const blob = new Blob([output.value], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  triggerDownload(url, "data.json");
  window.setTimeout(() => URL.revokeObjectURL(url), 4000);
}

function onRootKeydown(event: KeyboardEvent): void {
  if (editing.value) return;
  const target = event.target as HTMLElement | null;
  const tag = target?.tagName?.toLowerCase();
  if (tag === "textarea" || tag === "input" || tag === "select" || target?.isContentEditable) return;
  if (!(event.ctrlKey || event.metaKey)) return;
  const key = event.key.toLowerCase();
  if (key === "z") {
    event.preventDefault();
    if (event.shiftKey) redo();
    else undo();
  } else if (key === "y") {
    event.preventDefault();
    redo();
  }
}
</script>

<template>
  <div class="tool-stack" @keydown="onRootKeydown">
    <section class="hy-panel">
      <div class="hy-panel__head">
        <h2>{{ t("common.tool.input") }}</h2>
        <div class="hy-panel__actions">
          <button id="jt-sample" type="button" class="hy-btn hy-btn--ghost" @click="fillSample">
            {{ t("common.tool.actions.sample") }}
          </button>
          <button
            id="jt-clear"
            type="button"
            class="hy-btn hy-btn--ghost"
            :disabled="input === ''"
            @click="clearAll"
          >
            {{ t("common.tool.actions.clear") }}
          </button>
        </div>
      </div>
      <textarea
        id="jt-input"
        v-model="input"
        class="hy-textarea"
        :placeholder="t('tools.json-tree.placeholder')"
        :aria-label="t('common.tool.input')"
        spellcheck="false"
      />
      <p v-if="parseErrorText" id="jt-error" class="hy-error" role="alert">{{ parseErrorText }}</p>
      <p v-else class="jt-hint">{{ t("tools.json-tree.hint") }}</p>
    </section>

    <div class="tool-grid">
      <section class="hy-panel jt-panel">
        <div class="hy-panel__head">
          <h2>{{ t("tools.json-tree.treeTitle") }}</h2>
          <div class="hy-panel__actions">
            <button
              id="jt-expand-all"
              type="button"
              class="hy-btn hy-btn--ghost"
              :disabled="!loaded"
              @click="expandAll"
            >
              {{ t("tools.json-tree.expandAll") }}
            </button>
            <button
              id="jt-collapse-all"
              type="button"
              class="hy-btn hy-btn--ghost"
              :disabled="!loaded"
              @click="collapseAll"
            >
              {{ t("tools.json-tree.collapseAll") }}
            </button>
            <button
              id="jt-undo"
              type="button"
              class="hy-btn hy-btn--ghost"
              :disabled="!canUndo"
              @click="undo"
            >
              {{ t("tools.json-tree.undo") }}
            </button>
            <button
              id="jt-redo"
              type="button"
              class="hy-btn hy-btn--ghost"
              :disabled="!canRedo"
              @click="redo"
            >
              {{ t("tools.json-tree.redo") }}
            </button>
          </div>
        </div>
        <p v-if="editError" id="jt-edit-error" class="hy-error" role="alert">{{ editError }}</p>
        <div v-if="!loaded" id="jt-empty" class="jt-empty">{{ t("tools.json-tree.empty") }}</div>
        <div
          v-else
          id="jt-tree"
          ref="treeBox"
          class="jt-tree"
          role="tree"
          :aria-label="t('tools.json-tree.treeTitle')"
        >
          <div
            v-for="row in rows"
            :key="pathKey(row.path)"
            class="jt-row"
            :class="`is-${row.kind}`"
            :style="{ paddingLeft: `${6 + row.depth * 18}px` }"
            :data-path="pathKey(row.path)"
            :data-kind="row.kind"
            role="treeitem"
            :aria-level="row.depth + 1"
            :aria-expanded="row.childCount > 0 ? (row.expanded ? 'true' : 'false') : undefined"
          >
            <button
              type="button"
              class="jt-toggle"
              :class="{ 'is-leaf': row.childCount === 0 }"
              :disabled="row.childCount === 0"
              :aria-label="row.expanded ? t('tools.json-tree.collapse') : t('tools.json-tree.expand')"
              @click="toggle(row)"
            >
              {{ row.childCount > 0 ? (row.expanded ? "▾" : "▸") : "·" }}
            </button>

            <span class="jt-label">
              <template v-if="row.keyName !== null">
                <template
                  v-if="editing && editing.key === pathKey(row.path) && editing.mode === 'key'"
                >
                  <input
                    v-model="editText"
                    class="jt-input jt-input--key"
                    :aria-label="t('tools.json-tree.renameKey')"
                    spellcheck="false"
                    @keydown.enter.prevent="commitEdit(row)"
                    @keydown.esc.prevent="cancelEdit"
                  />
                  <button
                    type="button"
                    class="jt-act jt-act--ok"
                    data-act="apply"
                    :title="t('tools.json-tree.apply')"
                    :aria-label="t('tools.json-tree.apply')"
                    @click="commitEdit(row)"
                  >
                    ✓
                  </button>
                  <button
                    type="button"
                    class="jt-act"
                    data-act="cancel"
                    :title="t('tools.json-tree.cancel')"
                    :aria-label="t('tools.json-tree.cancel')"
                    @click="cancelEdit"
                  >
                    ×
                  </button>
                </template>
                <template v-else>
                  <button
                    type="button"
                    class="jt-key"
                    data-act="rename"
                    :title="t('tools.json-tree.renameKey')"
                    @click="beginKeyEdit(row)"
                  >
                    {{ row.keyName }}
                  </button>
                  <span class="jt-colon">:</span>
                </template>
              </template>
              <template v-else-if="row.index !== null">
                <span class="jt-index">[{{ row.index }}]</span>
              </template>
              <template v-else>
                <span class="jt-root-label">{{ t("tools.json-tree.root") }}</span>
              </template>

              <template v-if="row.kind === 'object' || row.kind === 'array'">
                <span class="jt-brace">{{ row.kind === "object" ? "{…}" : "[…]" }}</span>
                <span class="jt-summary">{{ summaryText(row) }}</span>
              </template>
              <input
                v-else-if="row.kind === 'boolean'"
                type="checkbox"
                class="jt-bool"
                :checked="row.value === true"
                :aria-label="t('tools.json-tree.toggleBool')"
                @change="toggleBoolean(row)"
              />
              <template
                v-else-if="editing && editing.key === pathKey(row.path) && editing.mode === 'value'"
              >
                <input
                  v-model="editText"
                  class="jt-input"
                  :inputmode="row.kind === 'number' ? 'decimal' : undefined"
                  :aria-label="t('tools.json-tree.editValue')"
                  spellcheck="false"
                  @keydown.enter.prevent="commitEdit(row)"
                  @keydown.esc.prevent="cancelEdit"
                />
                <button
                  type="button"
                  class="jt-act jt-act--ok"
                  data-act="apply"
                  :title="t('tools.json-tree.apply')"
                  :aria-label="t('tools.json-tree.apply')"
                  @click="commitEdit(row)"
                >
                  ✓
                </button>
                <button
                  type="button"
                  class="jt-act"
                  data-act="cancel"
                  :title="t('tools.json-tree.cancel')"
                  :aria-label="t('tools.json-tree.cancel')"
                  @click="cancelEdit"
                >
                  ×
                </button>
              </template>
              <template v-else>
                <span class="jt-value" :class="`is-${row.kind}`">{{ displayValue(row) }}</span>
              </template>

              <select
                class="jt-type"
                :value="row.kind"
                :aria-label="t('tools.json-tree.nodeType')"
                @change="changeType(row, $event)"
              >
                <option v-for="kind in KINDS" :key="kind" :value="kind">
                  {{ t(`tools.json-tree.kinds.${kind}`) }}
                </option>
              </select>

              <span class="jt-actions">
                <button
                  v-if="row.kind === 'string' || row.kind === 'number'"
                  type="button"
                  class="jt-act"
                  data-act="edit"
                  :title="t('tools.json-tree.editValue')"
                  :aria-label="t('tools.json-tree.editValue')"
                  @click="beginValueEdit(row)"
                >
                  ✎
                </button>
                <button
                  v-if="row.kind === 'object' || row.kind === 'array'"
                  type="button"
                  class="jt-act"
                  data-act="add"
                  :title="t('tools.json-tree.addChild')"
                  :aria-label="t('tools.json-tree.addChild')"
                  @click="addChild(row)"
                >
                  ＋
                </button>
                <button
                  v-if="row.index !== null"
                  type="button"
                  class="jt-act"
                  data-act="up"
                  :title="t('tools.json-tree.moveUp')"
                  :aria-label="t('tools.json-tree.moveUp')"
                  :disabled="row.index === 0"
                  @click="moveItem(row, -1)"
                >
                  ↑
                </button>
                <button
                  v-if="row.index !== null"
                  type="button"
                  class="jt-act"
                  data-act="down"
                  :title="t('tools.json-tree.moveDown')"
                  :aria-label="t('tools.json-tree.moveDown')"
                  :disabled="row.index >= row.siblingCount - 1"
                  @click="moveItem(row, 1)"
                >
                  ↓
                </button>
                <button
                  v-if="row.depth > 0"
                  type="button"
                  class="jt-act jt-act--danger"
                  data-act="delete"
                  :title="t('tools.json-tree.removeNode')"
                  :aria-label="t('tools.json-tree.removeNode')"
                  @click="removeNode(row)"
                >
                  ×
                </button>
              </span>
            </span>
          </div>
        </div>
      </section>

      <section class="hy-panel jt-panel">
        <div class="hy-panel__head">
          <h2>{{ t("common.tool.output") }}</h2>
          <div class="hy-panel__actions">
            <button
              id="jt-download"
              type="button"
              class="hy-btn hy-btn--ghost"
              :disabled="!loaded"
              @click="downloadJson"
            >
              {{ t("tools.json-tree.download") }}
            </button>
            <CopyButton
              :text="output"
              :label="t('common.tool.actions.copy')"
              :copied-label="t('common.tool.actions.copied')"
              :failed-label="t('common.tool.actions.copyFailed')"
            />
          </div>
        </div>
        <textarea
          id="jt-output"
          class="hy-textarea jt-output"
          :value="output"
          :placeholder="t('tools.json-tree.outputPlaceholder')"
          :aria-label="t('common.tool.output')"
          readonly
          spellcheck="false"
        />
      </section>
    </div>
  </div>
</template>

<style scoped>
.jt-panel {
  min-width: 0;
}

.jt-hint {
  margin: 0;
  font-size: 12.5px;
  line-height: 1.6;
  color: var(--hy-muted);
}

.jt-empty {
  padding: 28px 12px;
  border: 1px dashed var(--hy-border);
  border-radius: var(--hy-radius-sm);
  color: var(--hy-muted);
  font-size: 13px;
  text-align: center;
}

.jt-tree {
  max-height: 520px;
  overflow: auto;
  padding: 6px 0;
  border: 1px solid var(--hy-border);
  border-radius: var(--hy-radius-sm);
  background: var(--hy-bg);
  font-family: var(--hy-mono);
  font-size: 12.5px;
  line-height: 1.9;
}

.jt-row {
  display: flex;
  align-items: center;
  gap: 4px;
  min-height: 28px;
  padding-right: 8px;
  white-space: nowrap;
}

.jt-row:hover {
  background: var(--hy-accent-soft);
}

.jt-toggle {
  display: inline-flex;
  flex: 0 0 20px;
  align-items: center;
  justify-content: center;
  width: 20px;
  height: 20px;
  padding: 0;
  border: 0;
  border-radius: 4px;
  background: transparent;
  color: var(--hy-muted);
  font-size: 12px;
  cursor: pointer;
}

.jt-toggle.is-leaf {
  opacity: 0.35;
  cursor: default;
}

.jt-toggle:not(:disabled):hover {
  color: var(--hy-accent-strong);
}

.jt-label {
  display: inline-flex;
  flex-wrap: nowrap;
  align-items: center;
  gap: 4px;
  min-width: 0;
  flex: 1;
}

.jt-key {
  padding: 0 2px;
  border: 0;
  background: transparent;
  color: var(--hy-accent-strong);
  font: inherit;
  cursor: pointer;
}

.jt-key:hover {
  text-decoration: underline;
}

.jt-colon,
.jt-index {
  color: var(--hy-muted);
}

.jt-root-label {
  color: var(--hy-accent-strong);
  font-weight: 600;
}

.jt-brace {
  color: var(--hy-text);
}

.jt-summary {
  color: var(--hy-muted);
  font-family: var(--hy-font);
  font-size: 11.5px;
}

.jt-value {
  max-width: 260px;
  overflow: hidden;
  color: var(--hy-text);
  text-overflow: ellipsis;
}

.jt-value.is-string {
  color: var(--hy-accent-strong);
}

.jt-value.is-null {
  color: var(--hy-muted);
  font-style: italic;
}

.jt-kind {
  flex: 0 0 auto;
  padding: 0 6px;
  border: 1px solid var(--hy-border);
  border-radius: 999px;
  color: var(--hy-muted);
  font-family: var(--hy-font);
  font-size: 10.5px;
  line-height: 1.6;
}

.jt-type {
  flex: 0 0 auto;
  height: 24px;
  max-width: 92px;
  padding: 0 4px;
  border: 1px solid var(--hy-border);
  border-radius: 5px;
  background: var(--hy-surface);
  color: var(--hy-muted);
  font-family: var(--hy-font);
  font-size: 11px;
}

.jt-input {
  min-width: 80px;
  max-width: 260px;
  height: 24px;
  padding: 0 6px;
  border: 1px solid var(--hy-accent);
  border-radius: 5px;
  background: var(--hy-surface);
  color: var(--hy-text);
  font: inherit;
}

.jt-input--key {
  min-width: 60px;
  max-width: 140px;
}

.jt-actions {
  display: inline-flex;
  flex: 0 0 auto;
  align-items: center;
  gap: 2px;
  margin-left: auto;
  padding-left: 6px;
}

.jt-act {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 22px;
  height: 22px;
  padding: 0;
  border: 0;
  border-radius: 5px;
  background: transparent;
  color: var(--hy-muted);
  font-size: 12px;
  line-height: 1;
  cursor: pointer;
}

.jt-act:hover:not(:disabled) {
  background: var(--hy-surface-2);
  color: var(--hy-text);
}

.jt-act:disabled {
  opacity: 0.35;
  cursor: default;
}

.jt-act--danger:hover:not(:disabled) {
  background: var(--hy-danger-soft);
  color: var(--hy-danger);
}

.jt-act--ok:hover:not(:disabled) {
  background: var(--hy-add-bg);
  color: var(--hy-add-text);
}

.jt-bool {
  accent-color: var(--hy-accent);
}

.jt-output {
  min-height: 520px;
}

@media (max-width: 880px) {
  .jt-tree {
    max-height: 360px;
  }

  .jt-output {
    min-height: 220px;
  }
}
</style>
