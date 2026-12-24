<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref } from "vue";
import { useI18n } from "vue-i18n";
import { appFetch } from "./nativeFetch";
import { CopyButton } from "@haoyang/ui";
import { formatInZone } from "@haoyang/life-tools";

const { t } = useI18n();

const now = ref(new Date());
const offsetMs = ref(0);
const syncing = ref(false);
const syncNote = ref("");
let timer: number | undefined;
let syncSeq = 0;

onMounted(() => {
  timer = window.setInterval(() => {
    now.value = new Date();
  }, 250);
});
onUnmounted(() => {
  if (timer !== undefined) window.clearInterval(timer);
});

const localZone = Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC";

const corrected = computed(() => new Date(now.value.getTime() + offsetMs.value));
const bj = computed(() => formatInZone(corrected.value, "Asia/Shanghai"));
const utc = computed(() => formatInZone(corrected.value, "UTC"));
const local = computed(() => formatInZone(corrected.value, localZone));

async function syncNet(): Promise<void> {
  const seq = ++syncSeq;
  syncing.value = true;
  syncNote.value = "";
  const controller = new AbortController();
  const abortTimer = window.setTimeout(() => controller.abort(), 6000);
  try {
    const t0 = Date.now();
    const res = await appFetch("https://worldtimeapi.org/api/timezone/Asia/Shanghai", {
      cache: "no-store",
      signal: controller.signal,
    });
    const t1 = Date.now();
    if (!res.ok) throw new Error("net");
    const json = (await res.json()) as { unixtime?: number; datetime?: string };
    if (seq !== syncSeq) return;
    const rtt = t1 - t0;
    const serverMs = (json.unixtime ? json.unixtime * 1000 : Date.parse(json.datetime || "")) + rtt / 2;
    if (!Number.isFinite(serverMs)) throw new Error("parse");
    const delta = serverMs - Date.now();
    offsetMs.value = delta;
    syncNote.value = t("tools.bjtime.synced", { ms: Math.round(delta), rtt: Math.round(rtt) });
  } catch {
    if (seq !== syncSeq) return;
    const shown = formatInZone(new Date(), "Asia/Shanghai");
    syncNote.value = t("tools.bjtime.syncFail", { time: shown });
  } finally {
    window.clearTimeout(abortTimer);
    if (seq === syncSeq) syncing.value = false;
  }
}

function reset(): void {
  syncSeq += 1;
  syncing.value = false;
  offsetMs.value = 0;
  syncNote.value = t("tools.bjtime.reset");
}
</script>

<template>
  <div class="tool-stack">
    <section class="hy-panel">
      <p class="hy-note">{{ t("tools.bjtime.hint") }}</p>
      <div class="bj-hero">
        <div class="bj-hero-label">{{ t("tools.bjtime.beijing") }}</div>
        <div class="bj-hero-time">{{ bj.slice(11) }}</div>
        <div class="bj-hero-date">{{ bj.slice(0, 10) }}</div>
      </div>
      <dl class="hy-kv">
        <dt>{{ t("tools.bjtime.utc") }}</dt>
        <dd class="hy-code">{{ utc }}</dd>
        <dt>{{ t("tools.bjtime.local") }}</dt>
        <dd class="hy-code">{{ local }}</dd>
        <dt>{{ t("tools.bjtime.offset") }}</dt>
        <dd class="hy-code">{{ offsetMs >= 0 ? "+" : "" }}{{ Math.round(offsetMs) }} ms</dd>
      </dl>
      <div class="hy-file-row">
        <button type="button" class="hy-btn hy-btn--primary" :disabled="syncing" @click="syncNet">
          {{ syncing ? t("tools.bjtime.syncing") : t("tools.bjtime.sync") }}
        </button>
        <button type="button" class="hy-btn hy-btn--ghost" @click="reset">{{ t("tools.bjtime.resetBtn") }}</button>
        <CopyButton
          :text="bj"
          :label="t('common.tool.actions.copy')"
          :copied-label="t('common.tool.actions.copied')"
          :failed-label="t('common.tool.actions.copyFailed')"
        />
      </div>
      <p v-if="syncNote" class="hy-note" role="status">{{ syncNote }}</p>
      <p class="hy-note">{{ t("tools.bjtime.note") }}</p>
    </section>
  </div>
</template>

<style scoped>
.bj-hero {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 4px;
  padding: 14px 0 8px;
  text-align: center;
}
.bj-hero-label {
  font-size: 12px;
  font-weight: 600;
  letter-spacing: 0.06em;
  text-transform: uppercase;
  color: var(--hy-muted);
}
.bj-hero-time {
  font-family: var(--hy-mono);
  font-size: 52px;
  font-weight: 800;
  line-height: 1.1;
  font-variant-numeric: tabular-nums;
  color: var(--hy-accent-strong);
}
.bj-hero-date {
  font-size: 14px;
  color: var(--hy-muted);
}
@media (max-width: 640px) {
  .bj-hero-time {
    font-size: 38px;
  }
}
</style>
