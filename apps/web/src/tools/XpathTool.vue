<script setup lang="ts">
import { computed, ref } from "vue";
import { useI18n } from "vue-i18n";

const { t } = useI18n();

type Mode = "xpath" | "css";

interface Hit {
  index: number;
  kind: "element" | "attr" | "text" | "scalar";
  value: string;
}

const SAMPLE_HTML =
  '<div class="card">\n  <h2>Title</h2>\n  <p>Text <a href="https://example.com/a">link</a></p>\n  <img src="/logo.png" alt="logo">\n</div>';

const PRESETS: { mode: Mode; expr: string; labelKey: string }[] = [
  { mode: "xpath", expr: "//h1 | //h2", labelKey: "tools.xpath.presetHeadings" },
  { mode: "xpath", expr: "//a/@href", labelKey: "tools.xpath.presetLinks" },
  { mode: "xpath", expr: "//img/@src", labelKey: "tools.xpath.presetImages" },
  { mode: "xpath", expr: "//p", labelKey: "tools.xpath.presetParagraphs" },
  { mode: "css", expr: "a[href]", labelKey: "tools.xpath.presetCssLinks" },
  { mode: "css", expr: "h1, h2", labelKey: "tools.xpath.presetCssHeadings" },
];

const MAX_HITS = 200;

const html = ref("");
const expr = ref("//a/@href");
const mode = ref<Mode>("xpath");

function snippet(text: string, max = 300): string {
  const clean = text.replace(/\s+/g, " ").trim();
  return clean.length > max ? `${clean.slice(0, max)}…` : clean;
}

function hitOf(node: Node, index: number): Hit {
  if (node.nodeType === Node.ELEMENT_NODE) {
    return { index, kind: "element", value: snippet((node as Element).outerHTML) };
  }
  if (node.nodeType === Node.ATTRIBUTE_NODE) {
    const attr = node as Attr;
    return { index, kind: "attr", value: `${attr.nodeName}="${snippet(attr.nodeValue ?? "", 200)}"` };
  }
  if (node.nodeType === Node.TEXT_NODE) {
    return { index, kind: "text", value: snippet(node.nodeValue ?? "") };
  }
  return { index, kind: "text", value: snippet(node.nodeValue ?? "") };
}

const evaluated = computed<{ hits: Hit[]; error: string; truncated: boolean }>(() => {
  if (!html.value.trim() || !expr.value.trim()) return { hits: [], error: "", truncated: false };
  try {
    const doc = new DOMParser().parseFromString(html.value, "text/html");
    const hits: Hit[] = [];
    if (mode.value === "css") {
      let truncated = false;
      for (const node of doc.querySelectorAll(expr.value)) {
        if (hits.length >= MAX_HITS) {
          truncated = true;
          break;
        }
        hits.push(hitOf(node, hits.length + 1));
      }
      return { hits, error: "", truncated };
    }
    const result = doc.evaluate(expr.value, doc, null, XPathResult.ANY_TYPE, null);
    if (result.resultType === XPathResult.STRING_TYPE) {
      hits.push({ index: 1, kind: "scalar", value: result.stringValue });
    } else if (result.resultType === XPathResult.NUMBER_TYPE) {
      hits.push({ index: 1, kind: "scalar", value: String(result.numberValue) });
    } else if (result.resultType === XPathResult.BOOLEAN_TYPE) {
      hits.push({ index: 1, kind: "scalar", value: String(result.booleanValue) });
    } else {
      let node = result.iterateNext();
      while (node && hits.length < MAX_HITS) {
        hits.push(hitOf(node, hits.length + 1));
        node = result.iterateNext();
      }
      if (node) return { hits, error: "", truncated: true };
    }
    return { hits, error: "", truncated: false };
  } catch {
    return { hits: [], error: t("tools.xpath.invalid"), truncated: false };
  }
});

function applyPreset(preset: (typeof PRESETS)[number]): void {
  mode.value = preset.mode;
  expr.value = preset.expr;
}

function onMode(event: Event): void {
  mode.value = (event.target as HTMLSelectElement).value as Mode;
}

function fillSample(): void {
  html.value = SAMPLE_HTML;
}

function clearAll(): void {
  html.value = "";
  expr.value = "";
}
</script>

<template>
  <div class="tool-grid">
    <section class="hy-panel">
      <div class="hy-panel__head">
        <h2>{{ t("common.tool.input") }}</h2>
        <div class="hy-panel__actions">
          <button type="button" class="hy-btn hy-btn--ghost" @click="fillSample">{{ t("common.tool.actions.sample") }}</button>
          <button type="button" class="hy-btn hy-btn--ghost" @click="clearAll">{{ t("common.tool.actions.clear") }}</button>
        </div>
      </div>
      <p class="hy-note">{{ t("tools.xpath.hint") }}</p>
      <div class="hy-form-row">
        <div class="hy-field hy-field--plain">
          <label for="xpath-mode">{{ t("tools.xpath.mode") }}</label>
          <select id="xpath-mode" class="hy-select" :value="mode" @change="onMode">
            <option value="xpath">{{ t("tools.xpath.modeXpath") }}</option>
            <option value="css">{{ t("tools.xpath.modeCss") }}</option>
          </select>
        </div>
        <div class="hy-field hy-field--plain xp-expr">
          <label for="xpath-expr">{{ t("tools.xpath.expr") }}</label>
          <input id="xpath-expr" v-model="expr" class="hy-input hy-result--mono" type="text" spellcheck="false" />
        </div>
      </div>
      <div class="xp-presets">
        <button
          v-for="preset in PRESETS"
          :key="`${preset.mode}-${preset.expr}`"
          type="button"
          class="hy-chip hy-chip--btn"
          :class="{ 'hy-chip--active': preset.mode === mode && preset.expr === expr }"
          @click="applyPreset(preset)"
        >
          {{ t(preset.labelKey) }}
        </button>
      </div>
      <textarea
        id="xpath-html"
        v-model="html"
        class="hy-textarea hy-result--mono"
        rows="11"
        spellcheck="false"
        :placeholder="t('tools.xpath.placeholder')"
      />
    </section>

    <section class="hy-panel">
      <div class="hy-panel__head">
        <h2>{{ t("common.tool.output") }}</h2>
        <span class="hy-note xp-count">{{ t("tools.xpath.matchCount", { n: evaluated.hits.length }) }}</span>
      </div>
      <p v-if="evaluated.error" id="xpath-error" class="hy-error" role="alert">{{ evaluated.error }}</p>
      <template v-else>
        <p v-if="!evaluated.hits.length" id="xpath-empty" class="hy-note">{{ t("tools.xpath.noMatch") }}</p>
        <table v-else id="xpath-table" class="hy-table">
          <thead>
            <tr>
              <th>#</th>
              <th>{{ t("tools.xpath.colKind") }}</th>
              <th>{{ t("tools.xpath.colValue") }}</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="hit in evaluated.hits" :key="hit.index">
              <td>{{ hit.index }}</td>
              <td>{{ t(`tools.xpath.kind.${hit.kind}`) }}</td>
              <td class="hy-code xp-value">{{ hit.value }}</td>
            </tr>
          </tbody>
        </table>
        <p v-if="evaluated.truncated" class="hy-note">{{ t("tools.xpath.truncated", { n: 200 }) }}</p>
      </template>
      <p class="hy-note">{{ t("tools.xpath.note") }}</p>
    </section>
  </div>
</template>

<style scoped>
.xp-expr {
  flex: 2 1 240px;
}

.xp-presets {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}

.xp-count {
  font-size: 12.5px;
}

.xp-value {
  max-width: 420px;
  word-break: break-all;
  white-space: normal;
}
</style>
