<script setup lang="ts">
import { onMounted, ref } from "vue";
import { useI18n } from "vue-i18n";
import { appFetch } from "./nativeFetch";
import { classifyIp, IP_SOURCES } from "@haoyang/net-tools";

const { t } = useI18n();

interface GeoJs {
  ip: string;
  country: string;
  country_code: string;
  city?: string;
  region?: string;
  organization_name?: string;
  timezone?: string;
  latitude?: string;
  longitude?: string;
}

interface SourceState {
  id: string;
  label: string;
  ip: string;
  kind: string;
  error: boolean;
  pending: boolean;
}

interface Fingerprint {
  userAgent: string;
  language: string;
  languages: string;
  platform: string;
  cores: string;
  memory: string;
  screen: string;
  timezone: string;
  cookies: string;
  canvas: string;
}

const ip = ref("");
const loading = ref(false);
const error = ref("");
const result = ref<GeoJs | null>(null);

const sourceStates = ref<SourceState[]>(
  IP_SOURCES.map((source) => ({ id: source.id, label: source.label, ip: "", kind: "", error: false, pending: true })),
);
const webrtc = ref<string[]>([]);
const webrtcDone = ref(false);
const prints = ref<Fingerprint | null>(null);

async function probeSource(index: number): Promise<void> {
  const source = IP_SOURCES[index]!;
  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), 5000);
  try {
    const res = await appFetch(source.url, { signal: controller.signal, cache: "no-store" });
    if (!res.ok) throw new Error(String(res.status));
    const value = source.parse(await res.text()).trim();
    if (!value) throw new Error("empty");
    sourceStates.value[index] = {
      id: source.id,
      label: source.label,
      ip: value,
      kind: classifyIp(value),
      error: false,
      pending: false,
    };
  } catch {
    sourceStates.value[index] = {
      id: source.id,
      label: source.label,
      ip: "",
      kind: "",
      error: true,
      pending: false,
    };
  } finally {
    window.clearTimeout(timer);
  }
}

function collectWebRtcIps(timeoutMs = 4000): Promise<string[]> {
  return new Promise((resolve) => {
    const seen = new Set<string>();
    const RTC = window.RTCPeerConnection;
    if (!RTC) {
      resolve([]);
      return;
    }
    let pc: RTCPeerConnection;
    try {
      pc = new RTC({ iceServers: [{ urls: "stun:stun.cloudflare.com:3478" }] });
    } catch {
      resolve([]);
      return;
    }
    let finished = false;
    const finish = () => {
      if (finished) return;
      finished = true;
      window.clearTimeout(timer);
      try {
        pc.close();
      } catch {
        /* ignore */
      }
      resolve([...seen]);
    };
    const timer = window.setTimeout(finish, timeoutMs);
    pc.onicecandidate = (event) => {
      if (!event.candidate) {
        finish();
        return;
      }
      const candidate = event.candidate.candidate;
      const address = candidate.split(" ")[4];
      if (address && address !== "0.0.0.0") seen.add(address);
    };
    try {
      pc.createDataChannel("haoyang");
      void pc.createOffer().then((offer) => pc.setLocalDescription(offer)).catch(finish);
    } catch {
      finish();
    }
  });
}

async function localFingerprint(): Promise<Fingerprint> {
  const nav = navigator as Navigator & { deviceMemory?: number };
  const screenInfo = window.screen;
  let canvas = "";
  try {
    const node = document.createElement("canvas");
    node.width = 200;
    node.height = 40;
    const ctx = node.getContext("2d");
    if (ctx) {
      ctx.fillStyle = "#16baaa";
      ctx.fillRect(0, 0, 200, 40);
      ctx.fillStyle = "#111111";
      ctx.font = "16px Arial";
      ctx.fillText("HAOYANG fingerprint", 8, 24);
      const bytes = new TextEncoder().encode(node.toDataURL());
      const digest = await crypto.subtle.digest("SHA-256", bytes as BufferSource);
      canvas = [...new Uint8Array(digest)]
        .slice(0, 8)
        .map((n) => n.toString(16).padStart(2, "0"))
        .join("");
    }
  } catch {
    canvas = "";
  }
  return {
    userAgent: nav.userAgent,
    language: nav.language,
    languages: nav.languages?.join(", ") ?? "",
    platform: nav.platform,
    cores: String(nav.hardwareConcurrency || "—"),
    memory: "deviceMemory" in nav && nav.deviceMemory ? `${nav.deviceMemory} GB` : "—",
    screen: `${screenInfo.width}×${screenInfo.height} @${window.devicePixelRatio || 1}x`,
    timezone: Intl.DateTimeFormat().resolvedOptions().timeZone,
    cookies: nav.cookieEnabled ? "yes" : "no",
    canvas,
  };
}

async function lookup(target?: string): Promise<void> {
  loading.value = true;
  error.value = "";
  try {
    const url = target
      ? `https://get.geojs.io/v1/ip/geo/${encodeURIComponent(target)}.json`
      : "https://get.geojs.io/v1/ip/geo.json";
    const res = await appFetch(url);
    if (!res.ok) throw new Error("geo");
    result.value = (await res.json()) as GeoJs;
  } catch {
    result.value = null;
    error.value = t("tools.ip.failed");
  } finally {
    loading.value = false;
  }
}

function submit(): void {
  void lookup(ip.value.trim() || undefined);
}

function lookupMine(): void {
  ip.value = "";
  void lookup();
}

onMounted(() => {
  void lookup();
  IP_SOURCES.forEach((_, index) => {
    void probeSource(index);
  });
  void collectWebRtcIps().then((list) => {
    webrtc.value = list;
    webrtcDone.value = true;
  });
  void localFingerprint().then((data) => {
    prints.value = data;
  });
});
</script>

<template>
  <div class="tool-stack">
    <section class="hy-panel">
      <div class="hy-panel__head">
        <h2>{{ t("tools.ip.sources") }}</h2>
      </div>
      <p class="hy-note">{{ t("tools.ip.sourcesHint") }}</p>
      <div id="ip-sources" class="ip-sources">
        <div v-for="item in sourceStates" :key="item.id" class="ip-source">
          <p class="ip-source__label">
            {{ item.label }}<template v-if="item.kind"> · {{ item.kind }}</template>
          </p>
          <p class="ip-source__ip hy-code">
            {{ item.pending ? t("tools.ip.loading") : item.error ? t("tools.ip.sourceFailed") : item.ip }}
          </p>
        </div>
      </div>

      <div class="ip-block">
        <h3 class="ip-subtitle">{{ t("tools.ip.webrtc") }}</h3>
        <p class="hy-note">{{ t("tools.ip.webrtcHint") }}</p>
        <p v-if="!webrtcDone" class="ip-muted">{{ t("tools.ip.loading") }}</p>
        <p v-else-if="webrtc.length === 0" class="ip-muted">{{ t("tools.ip.webrtcEmpty") }}</p>
        <ul v-else id="ip-webrtc" class="ip-webrtc">
          <li v-for="item in webrtc" :key="item" class="hy-code">{{ item }}</li>
        </ul>
      </div>

      <div class="ip-block">
        <h3 class="ip-subtitle">{{ t("tools.ip.fingerprint") }}</h3>
        <p class="hy-note">{{ t("tools.ip.fingerprintHint") }}</p>
        <dl v-if="prints" id="ip-fingerprint" class="hy-kv">
          <dt>UA</dt>
          <dd class="hy-code">{{ prints.userAgent }}</dd>
          <dt>{{ t("tools.ip.language") }}</dt>
          <dd class="hy-code">{{ prints.languages || prints.language }}</dd>
          <dt>{{ t("tools.ip.platform") }}</dt>
          <dd class="hy-code">{{ prints.platform }}</dd>
          <dt>{{ t("tools.ip.cores") }}</dt>
          <dd class="hy-code">{{ prints.cores }}</dd>
          <dt>{{ t("tools.ip.memory") }}</dt>
          <dd class="hy-code">{{ prints.memory }}</dd>
          <dt>{{ t("tools.ip.screen") }}</dt>
          <dd class="hy-code">{{ prints.screen }}</dd>
          <dt>{{ t("tools.ip.timezone") }}</dt>
          <dd class="hy-code">{{ prints.timezone }}</dd>
          <dt>{{ t("tools.ip.cookies") }}</dt>
          <dd class="hy-code">{{ prints.cookies === "yes" ? t("tools.ip.yes") : t("tools.ip.no") }}</dd>
          <dt>{{ t("tools.ip.canvas") }}</dt>
          <dd class="hy-code">{{ prints.canvas || "—" }}</dd>
        </dl>
        <p v-else class="ip-muted">{{ t("tools.ip.loading") }}</p>
      </div>
    </section>

    <section class="hy-panel">
      <div class="hy-panel__head">
        <h2>{{ t("common.tool.input") }}</h2>
      </div>
      <form class="ip-form" @submit.prevent="submit">
        <input
          id="ip-input"
          v-model="ip"
          class="hy-input ip-input"
          type="text"
          :placeholder="t('tools.ip.placeholder')"
          autocomplete="off"
          spellcheck="false"
        />
        <button id="ip-submit" type="submit" class="hy-btn hy-btn--primary" :disabled="loading">
          {{ loading ? t("tools.ip.loading") : t("tools.ip.submit") }}
        </button>
        <button type="button" class="hy-btn hy-btn--ghost" @click="lookupMine">{{ t("tools.ip.mine") }}</button>
      </form>
      <p v-if="error" class="hy-error" role="alert">{{ error }}</p>
      <dl v-else-if="result" id="ip-result" class="hy-kv ip-result">
        <dt>IP</dt>
        <dd class="hy-code">{{ result.ip }}</dd>
        <dt>{{ t("tools.ip.country") }}</dt>
        <dd>{{ result.country }} ({{ result.country_code }})</dd>
        <dt>{{ t("tools.ip.region") }}</dt>
        <dd>{{ result.region || "—" }}</dd>
        <dt>{{ t("tools.ip.city") }}</dt>
        <dd>{{ result.city || "—" }}</dd>
        <dt>{{ t("tools.ip.org") }}</dt>
        <dd>{{ result.organization_name || "—" }}</dd>
        <dt>{{ t("tools.ip.timezone") }}</dt>
        <dd>{{ result.timezone || "—" }}</dd>
        <dt>{{ t("tools.ip.coords") }}</dt>
        <dd class="hy-code">{{ result.latitude && result.longitude ? `${result.latitude}, ${result.longitude}` : "—" }}</dd>
      </dl>
      <p v-else class="hy-note">{{ t("tools.ip.hint") }}</p>
      <p class="hy-note ip-foot">{{ t("tools.ip.lookupNote") }}</p>
    </section>
  </div>
</template>

<style scoped>
.ip-sources {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(170px, 1fr));
  gap: 10px;
}
.ip-source {
  padding: 10px 12px;
  border: 1px solid var(--hy-border);
  border-radius: var(--hy-radius-sm);
  background: var(--hy-surface-2);
}
.ip-source__label {
  margin: 0;
  font-size: 11px;
  color: var(--hy-muted);
}
.ip-source__ip {
  margin: 4px 0 0;
  font-size: 13px;
  word-break: break-all;
}
.ip-block {
  margin-top: 16px;
}
.ip-subtitle {
  margin: 0 0 4px;
  font-size: 15px;
  color: var(--hy-text);
}
.ip-muted {
  margin: 6px 0 0;
  font-size: 13px;
  color: var(--hy-muted);
}
.ip-webrtc {
  margin: 8px 0 0;
  padding-left: 18px;
  font-size: 13px;
}
.ip-form {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}
.ip-input {
  flex: 1 1 220px;
  min-width: 0;
}
.ip-result {
  margin-top: 12px;
}
.ip-foot {
  margin-top: 10px;
}
</style>
