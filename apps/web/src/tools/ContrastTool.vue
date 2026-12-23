<script setup lang="ts">
import { computed, ref } from "vue";
import { useI18n } from "vue-i18n";
import { contrastRatio, wcagLabel, type WcagFlags } from "@haoyang/life-tools";

const { t } = useI18n();

const fg = ref("#111111");
const bg = ref("#ffffff");

function normalizeHex(value: string, fallback: string): string {
  const raw = value.trim().replace("#", "");
  if (/^[0-9a-fA-F]{3}$/.test(raw)) {
    return `#${raw.split("").map((ch) => ch + ch).join("").toLowerCase()}`;
  }
  if (/^[0-9a-fA-F]{6}$/.test(raw)) return `#${raw.toLowerCase()}`;
  return fallback;
}

const fgHex = computed(() => normalizeHex(fg.value, "#000000"));
const bgHex = computed(() => normalizeHex(bg.value, "#ffffff"));

const parsed = computed<{ ratio: number | null; flags: WcagFlags | null; error: string }>(() => {
  try {
    const ratio = contrastRatio(fg.value, bg.value);
    return { ratio, flags: wcagLabel(ratio), error: "" };
  } catch {
    return { ratio: null, flags: null, error: t("tools.contrast.invalid") };
  }
});

const rows = computed(() => {
  const r = parsed.value.ratio;
  const f = parsed.value.flags;
  if (r == null || !f) return [];
  const label = (ok: boolean) => (ok ? t("tools.contrast.pass") : t("tools.contrast.fail"));
  return [
    { label: "WCAG AA", value: label(f.aa) },
    { label: t("tools.contrast.aaLarge"), value: label(f.aaLarge) },
    { label: "WCAG AAA", value: label(f.aaa) },
    { label: t("tools.contrast.aaaLarge"), value: label(f.aaaLarge) },
  ];
});
</script>

<template>
  <div class="tool-grid">
    <section class="hy-panel">
      <div class="hy-panel__head">
        <h2>{{ t("common.tool.input") }}</h2>
      </div>
      <div class="hy-form-row">
        <div class="hy-field hy-field--plain">
          <label for="contrast-fg">{{ t("tools.contrast.fg") }}</label>
          <div style="display: flex; gap: 8px; align-items: center">
            <input type="color" :value="fgHex" style="width: 44px; height: 36px; padding: 0; border: 1px solid var(--hy-border); border-radius: 8px" @input="fg = ($event.target as HTMLInputElement).value" />
            <input id="contrast-fg" v-model="fg" class="hy-input" type="text" spellcheck="false" />
          </div>
        </div>
        <div class="hy-field hy-field--plain">
          <label for="contrast-bg">{{ t("tools.contrast.bg") }}</label>
          <div style="display: flex; gap: 8px; align-items: center">
            <input type="color" :value="bgHex" style="width: 44px; height: 36px; padding: 0; border: 1px solid var(--hy-border); border-radius: 8px" @input="bg = ($event.target as HTMLInputElement).value" />
            <input id="contrast-bg" v-model="bg" class="hy-input" type="text" spellcheck="false" />
          </div>
        </div>
      </div>
    </section>

    <section class="hy-panel">
      <div class="hy-panel__head">
        <h2>{{ t("common.tool.output") }}</h2>
      </div>
      <p v-if="parsed.error" class="hy-error" role="alert">{{ parsed.error }}</p>
      <template v-else-if="parsed.ratio != null">
        <p class="contrast-ratio hy-code" style="font-size: 24px; font-weight: 700">{{ parsed.ratio.toFixed(2) }} : 1</p>
        <dl class="hy-kv">
          <template v-for="row in rows" :key="row.label">
            <dt>{{ row.label }}</dt>
            <dd class="hy-code">{{ row.value }}</dd>
          </template>
        </dl>
        <div
          class="contrast-sample"
          :style="{ color: fgHex, background: bgHex }"
          style="margin-top: 12px; padding: 20px; border: 1px solid var(--hy-border); border-radius: 8px; font-size: 18px"
        >
          {{ t("tools.contrast.sample") }}
        </div>
      </template>
      <p v-else class="hy-note">—</p>
    </section>
  </div>
</template>
