<script setup lang="ts">
import { onMounted, onUnmounted, ref, watch } from "vue";
import { useI18n } from "vue-i18n";
import { appFetch } from "./nativeFetch";
import { parseOnThisDayFeed, pickEvenItems, type OnThisDayEvent } from "@haoyang/culture-tools";

const { t, locale } = useI18n();

interface FeedEndpoint {
  url: string;
  source: string;
}

const events = ref<OnThisDayEvent[]>([]);
const source = ref("");
const error = ref("");
const busy = ref(false);
const date = ref(todayIso());
let querySeq = 0;

function todayIso(): string {
  const now = new Date();
  const month = String(now.getMonth() + 1).padStart(2, "0");
  const day = String(now.getDate()).padStart(2, "0");
  return `${now.getFullYear()}-${month}-${day}`;
}

function feedEndpoints(month: number, day: number): FeedEndpoint[] {
  const path = `onthisday/events/${month}/${day}`;
  const zh: FeedEndpoint[] = [
    { url: `https://zh.wikipedia.org/api/rest_v1/feed/${path}`, source: "https://zh.wikipedia.org/" },
    { url: `https://api.wikimedia.org/feed/v1/wikipedia/zh/${path}`, source: "https://zh.wikipedia.org/" },
  ];
  const en: FeedEndpoint[] = [
    { url: `https://en.wikipedia.org/api/rest_v1/feed/${path}`, source: "https://en.wikipedia.org/" },
    { url: `https://api.wikimedia.org/feed/v1/wikipedia/en/${path}`, source: "https://en.wikipedia.org/" },
  ];
  return locale.value === "en-US" ? en : [...zh, ...en];
}

async function fetchJson(url: string): Promise<unknown> {
  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), 12_000);
  try {
    const res = await appFetch(url, { signal: controller.signal });
    if (!res.ok) throw new Error(`upstream ${res.status}`);
    return await res.json();
  } finally {
    window.clearTimeout(timer);
  }
}

async function load(): Promise<void> {
  const seq = ++querySeq;
  const value = date.value.trim();
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (!match) {
    events.value = [];
    source.value = "";
    error.value = t("tools.onthisday.invalid");
    return;
  }
  const month = Number(match[2]);
  const day = Number(match[3]);
  const probe = new Date(Date.UTC(2024, month - 1, day));
  if (month < 1 || month > 12 || probe.getUTCMonth() !== month - 1 || probe.getUTCDate() !== day) {
    events.value = [];
    source.value = "";
    error.value = t("tools.onthisday.invalid");
    return;
  }
  busy.value = true;
  error.value = "";
  let sawResponse = false;
  try {
    for (const endpoint of feedEndpoints(month, day)) {
      try {
        const payload = await fetchJson(endpoint.url);
        if (seq !== querySeq) return;
        sawResponse = true;
        const rows = parseOnThisDayFeed(payload);
        if (!rows.length) continue;
        events.value = pickEvenItems(rows, 8);
        source.value = endpoint.source;
        return;
      } catch {
        if (seq !== querySeq) return;
        /* try next endpoint */
      }
    }
    if (seq !== querySeq) return;
    events.value = [];
    source.value = "";
    error.value = sawResponse ? t("tools.onthisday.empty") : t("tools.onthisday.failed");
  } finally {
    if (seq === querySeq) busy.value = false;
  }
}

onMounted(() => {
  void load();
});

watch(locale, () => {
  void load();
});

onUnmounted(() => {
  querySeq += 1;
});
</script>

<template>
  <div class="tool-stack">
    <section class="hy-panel">
      <div class="hy-panel__head">
        <h2>{{ t("tools.onthisday.name") }}</h2>
      </div>
      <p class="hy-note">{{ t("tools.onthisday.hint") }}</p>
      <div class="otd-bar">
        <div class="hy-field hy-field--plain otd-field">
          <label for="onthisday-date">{{ t("tools.onthisday.date") }}</label>
          <input id="onthisday-date" v-model="date" class="hy-input" type="date" />
        </div>
        <button id="onthisday-load" type="button" class="hy-btn hy-btn--primary" :disabled="busy" @click="load">
          {{ busy ? t("common.tool.actions.working") : t("tools.onthisday.load") }}
        </button>
      </div>
      <p v-if="error" class="hy-error" role="alert">{{ error }}</p>
      <ul v-if="events.length" id="onthisday-list" class="otd-list">
        <li v-for="(item, index) in events" :key="`${item.year}-${index}`" class="otd-item">
          <p class="otd-year">{{ item.year }}</p>
          <p class="otd-text">{{ item.text }}</p>
          <a v-if="item.url" class="otd-link" :href="item.url" target="_blank" rel="noreferrer noopener">
            {{ item.title || t("tools.onthisday.source") }}
          </a>
        </li>
      </ul>
      <p v-if="source" class="otd-credit">
        <a id="onthisday-credit" :href="source" target="_blank" rel="noreferrer noopener">{{ t("tools.onthisday.credit") }}</a>
      </p>
    </section>
  </div>
</template>

<style scoped>
.otd-bar {
  display: flex;
  flex-wrap: wrap;
  align-items: flex-end;
  gap: 12px;
  margin-bottom: 12px;
}
.otd-field {
  min-width: 180px;
}
.otd-list {
  margin: 12px 0 0;
  padding: 0;
  list-style: none;
  display: grid;
  gap: 10px;
}
.otd-item {
  padding: 10px 12px;
  border: 1px solid var(--hy-border);
  border-radius: var(--hy-radius-sm);
  background: var(--hy-surface-2);
}
.otd-year {
  margin: 0 0 4px;
  font-weight: 700;
  color: var(--hy-text);
}
.otd-text {
  margin: 0;
  font-size: 14px;
  line-height: 1.7;
  color: var(--hy-text);
}
.otd-link {
  display: inline-block;
  margin-top: 6px;
  font-size: 12px;
  color: var(--hy-accent);
}
.otd-credit {
  margin: 12px 0 0;
  font-size: 12px;
  color: var(--hy-muted);
}
.otd-credit a {
  color: var(--hy-accent);
}
</style>
