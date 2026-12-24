<script setup lang="ts">
import { computed, ref } from "vue";
import { useI18n } from "vue-i18n";
import { CopyButton } from "@haoyang/ui";
import {
  buildRobotsTxt,
  parsePathList,
  parseSitemapList,
  robotsPreset,
  type RobotsPresetId,
} from "@haoyang/seo-tools";
import { triggerDownload } from "./imageRuntime";

const { t } = useI18n();

const PRESETS: RobotsPresetId[] = ["wordpress", "allow-all", "block-all"];

const userAgent = ref("*");
const allowText = ref("/wp-admin/admin-ajax.php");
const disallowText = ref("/wp-admin/\n/wp-login.php\n/readme.html\n/xmlrpc.php\n/wp-content/plugins/\n/trackback/");
const crawlDelay = ref<string | number>("");
const sitemapText = ref("");
const activePreset = ref<RobotsPresetId | "">("wordpress");

function applyPreset(id: RobotsPresetId): void {
  const preset = robotsPreset(id);
  const group = preset.groups[0];
  userAgent.value = group?.userAgent ?? "*";
  allowText.value = (group?.allow ?? []).join("\n");
  disallowText.value = (group?.disallow ?? []).join("\n");
  crawlDelay.value = group?.crawlDelay ?? "";
  sitemapText.value = preset.sitemaps.join("\n");
  activePreset.value = id;
}

const delayNumber = computed<number | null>(() => {
  const raw = String(crawlDelay.value ?? "").trim();
  if (!raw) return null;
  const value = Number(raw);
  // 与提示文案一致：只接受 >= 1 的整数，小数（如 0.5、1.9）视为无效且不写入结果
  return Number.isInteger(value) && value >= 1 ? value : Number.NaN;
});

const badSitemaps = computed(() =>
  parseSitemapList(sitemapText.value).filter((url) => !/^https?:\/\//i.test(url)),
);

const output = computed(() =>
  buildRobotsTxt({
    groups: [
      {
        userAgent: userAgent.value,
        allow: parsePathList(allowText.value),
        disallow: parsePathList(disallowText.value),
        crawlDelay: delayNumber.value !== null && Number.isFinite(delayNumber.value) ? delayNumber.value : null,
      },
    ],
    sitemaps: parseSitemapList(sitemapText.value).filter((url) => /^https?:\/\//i.test(url)),
  }),
);

function download(): void {
  const url = URL.createObjectURL(new Blob([output.value], { type: "text/plain;charset=utf-8" }));
  triggerDownload(url, "robots.txt");
  window.setTimeout(() => URL.revokeObjectURL(url), 2000);
}
</script>

<template>
  <div class="tool-grid">
    <section class="hy-panel">
      <div class="hy-panel__head">
        <h2>{{ t("common.tool.input") }}</h2>
      </div>
      <p class="hy-note">{{ t("tools.robots-txt.hint") }}</p>
      <div class="hy-field hy-field--plain">
        <label>{{ t("tools.robots-txt.presetLabel") }}</label>
        <div id="robots-presets" class="hy-chips">
          <button
            v-for="id in PRESETS"
            :key="id"
            type="button"
            class="hy-chip hy-chip--btn"
            :class="{ 'hy-chip--active': activePreset === id }"
            :data-preset="id"
            @click="applyPreset(id)"
          >
            {{ t(`tools.robots-txt.presets.${id}`) }}
          </button>
        </div>
      </div>
      <div class="hy-field hy-field--plain">
        <label for="robots-ua">{{ t("tools.robots-txt.uaLabel") }}</label>
        <input
          id="robots-ua"
          v-model="userAgent"
          class="hy-input hy-result--mono"
          type="text"
          spellcheck="false"
          :placeholder="t('tools.robots-txt.uaPlaceholder')"
          @input="activePreset = ''"
        />
      </div>
      <div class="form-row-2">
        <div class="hy-field hy-field--plain">
          <label for="robots-allow">{{ t("tools.robots-txt.allowLabel") }}</label>
          <textarea
            id="robots-allow"
            v-model="allowText"
            class="hy-textarea hy-result--mono"
            rows="4"
            spellcheck="false"
            :placeholder="t('tools.robots-txt.allowPlaceholder')"
            @input="activePreset = ''"
          />
        </div>
        <div class="hy-field hy-field--plain">
          <label for="robots-disallow">{{ t("tools.robots-txt.disallowLabel") }}</label>
          <textarea
            id="robots-disallow"
            v-model="disallowText"
            class="hy-textarea hy-result--mono"
            rows="5"
            spellcheck="false"
            :placeholder="t('tools.robots-txt.disallowPlaceholder')"
            @input="activePreset = ''"
          />
        </div>
      </div>
      <div class="form-row-2">
        <div class="hy-field hy-field--plain">
          <label for="robots-delay">{{ t("tools.robots-txt.delayLabel") }}</label>
          <input
            id="robots-delay"
            v-model="crawlDelay"
            class="hy-input"
            type="number"
            min="1"
            step="1"
            inputmode="numeric"
            :placeholder="t('tools.robots-txt.delayPlaceholder')"
            @input="activePreset = ''"
          />
        </div>
        <div class="hy-field hy-field--plain">
          <label for="robots-sitemaps">{{ t("tools.robots-txt.sitemapLabel") }}</label>
          <textarea
            id="robots-sitemaps"
            v-model="sitemapText"
            class="hy-textarea hy-result--mono"
            rows="3"
            spellcheck="false"
            :placeholder="t('tools.robots-txt.sitemapPlaceholder')"
            @input="activePreset = ''"
          />
        </div>
      </div>
      <p v-if="delayNumber !== null && !Number.isFinite(delayNumber)" id="robots-warn-delay" class="hy-note">
        {{ t("tools.robots-txt.warnDelay") }}
      </p>
      <p v-if="badSitemaps.length" id="robots-warn-sitemap" class="hy-note">
        {{ t("tools.robots-txt.warnSitemap", { urls: badSitemaps.join(", ") }) }}
      </p>
      <p class="hy-note">{{ t("tools.robots-txt.pathHint") }}</p>
    </section>

    <section class="hy-panel">
      <div class="hy-panel__head">
        <h2>{{ t("tools.robots-txt.outputTitle") }}</h2>
        <div class="hy-panel__actions">
          <CopyButton
            :text="output"
            :label="t('common.tool.actions.copy')"
            :copied-label="t('common.tool.actions.copied')"
            :failed-label="t('common.tool.actions.copyFailed')"
          />
          <button id="robots-download" type="button" class="hy-btn hy-btn--ghost" @click="download">
            {{ t("tools.robots-txt.download") }}
          </button>
        </div>
      </div>
      <pre id="robots-output" class="hy-result hy-result--mono rb-pre">{{ output }}</pre>
      <p class="hy-note">{{ t("tools.robots-txt.note") }}</p>
    </section>
  </div>
</template>

<style scoped>
.form-row-2 {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 12px;
}
.rb-pre {
  margin: 0;
  white-space: pre;
  overflow: auto;
  max-height: 460px;
  line-height: 1.6;
}
@media (max-width: 720px) {
  .form-row-2 {
    grid-template-columns: 1fr;
  }
}
</style>
