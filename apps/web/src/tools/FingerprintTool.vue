<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref } from "vue";
import { useI18n } from "vue-i18n";
import { CopyButton } from "@haoyang/ui";
import { combineFingerprint, fingerprintHash } from "@haoyang/dev-tools";

const { t } = useI18n();

interface FingerRow {
  key: string;
  label: string;
  value: string;
}

const rows = ref<FingerRow[]>([]);
const overall = ref("");
const loading = ref(true);
let collectSeq = 0;

const summary = computed(() =>
  [overall.value ? `overall: ${overall.value}` : "", ...rows.value.map((row) => `${row.label}: ${row.value}`)]
    .filter(Boolean)
    .join("\n"),
);

function canvasFingerprint(): string {
  try {
    const canvas = document.createElement("canvas");
    canvas.width = 300;
    canvas.height = 72;
    const ctx = canvas.getContext("2d");
    if (!ctx) return "";
    ctx.fillStyle = "#f60";
    ctx.fillRect(0, 0, 300, 72);
    ctx.fillStyle = "#069";
    ctx.font = "17px Arial";
    ctx.fillText("HAOYANG 昊炀指纹 #2026", 4, 24);
    ctx.strokeStyle = "rgba(102, 204, 0, 0.7)";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(40, 50, 18, 0, Math.PI * 2);
    ctx.stroke();
    return fingerprintHash(canvas.toDataURL());
  } catch {
    return "";
  }
}

function webglFingerprint(): { hash: string; vendor: string; renderer: string } {
  try {
    const canvas = document.createElement("canvas");
    const gl = canvas.getContext("webgl") as WebGLRenderingContext | null;
    if (!gl) return { hash: "", vendor: "", renderer: "" };
    const ext = gl.getExtension("WEBGL_debug_renderer_info");
    const vendor = String(gl.getParameter(ext ? ext.UNMASKED_VENDOR_WEBGL : gl.VENDOR) ?? "");
    const renderer = String(gl.getParameter(ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER) ?? "");
    const dims = gl.getParameter(gl.MAX_VIEWPORT_DIMS) as Int32Array | null;
    const params = [
      String(gl.getParameter(gl.MAX_TEXTURE_SIZE)),
      dims ? Array.from(dims).join("x") : "",
      String(gl.getParameter(gl.VERSION)),
      String(gl.getParameter(gl.SHADING_LANGUAGE_VERSION)),
    ].join("|");
    return { hash: fingerprintHash(`${vendor}|${renderer}|${params}`), vendor, renderer };
  } catch {
    return { hash: "", vendor: "", renderer: "" };
  }
}

async function audioFingerprint(): Promise<string> {
  try {
    const Ctor =
      window.OfflineAudioContext ??
      (window as unknown as { webkitOfflineAudioContext?: typeof OfflineAudioContext }).webkitOfflineAudioContext;
    if (!Ctor) return "";
    const ctx = new Ctor(1, 4096, 44100);
    const osc = ctx.createOscillator();
    osc.type = "triangle";
    osc.frequency.value = 10000;
    const comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -50;
    comp.knee.value = 40;
    comp.ratio.value = 12;
    comp.attack.value = 0;
    comp.release.value = 0.25;
    osc.connect(comp);
    comp.connect(ctx.destination);
    osc.start(0);
    // 个别环境（无音频设备 / 受限 iframe）的 startRendering 可能一直不返回，超时后放弃该维度。
    let timer = 0;
    const buffer = await Promise.race([
      ctx.startRendering(),
      new Promise<never>((_, reject) => {
        timer = window.setTimeout(() => reject(new Error("timeout")), 3000);
      }),
    ]).finally(() => window.clearTimeout(timer));
    const data = buffer.getChannelData(0);
    let text = "";
    for (let i = 0; i < data.length; i += 1) text += `${Math.round((data[i] ?? 0) * 1000)},`;
    return fingerprintHash(text);
  } catch {
    return "";
  }
}

function fontFingerprint(): { hash: string; list: string[] } {
  try {
    const baseFonts = ["monospace", "sans-serif", "serif"];
    const testFonts = [
      "Arial",
      "Courier New",
      "Georgia",
      "Times New Roman",
      "Verdana",
      "Tahoma",
      "Microsoft YaHei",
      "SimSun",
      "PingFang SC",
      "Menlo",
    ];
    const text = "mmmmmmmmmmlliWWWWWWWWWW昊炀";
    const canvas = document.createElement("canvas");
    const ctx = canvas.getContext("2d");
    if (!ctx) return { hash: "", list: [] };
    const base: Record<string, number> = {};
    for (const font of baseFonts) {
      ctx.font = `72px ${font}`;
      base[font] = ctx.measureText(text).width;
    }
    const detected: string[] = [];
    for (const font of testFonts) {
      const matched = baseFonts.some((fallback) => {
        ctx.font = `72px '${font}', ${fallback}`;
        return Math.abs(ctx.measureText(text).width - (base[fallback] ?? 0)) > 0.5;
      });
      if (matched) detected.push(font);
    }
    const seed = `${detected.join("|")}|${baseFonts.map((font) => (base[font] ?? 0).toFixed(2)).join(",")}`;
    return { hash: fingerprintHash(seed), list: detected };
  } catch {
    return { hash: "", list: [] };
  }
}

async function collect(): Promise<void> {
  const mine = ++collectSeq;
  loading.value = true;
  const nav = navigator as Navigator & {
    deviceMemory?: number;
    getBattery?: () => Promise<{ level: number; charging: boolean }>;
  };
  let battery = "";
  try {
    if (typeof nav.getBattery === "function") {
      const info = await nav.getBattery();
      battery = `${Math.round(info.level * 100)}%${info.charging ? " · " + t("tools.fingerprint.charging") : ""}`;
    }
  } catch {
    battery = "";
  }
  const screenInfo = `${window.screen.width}×${window.screen.height} @${window.devicePixelRatio}x`;
  const timezone = Intl.DateTimeFormat().resolvedOptions().timeZone ?? "";
  const offset = -new Date().getTimezoneOffset();
  const offsetLabel = `UTC${offset >= 0 ? "+" : "-"}${(Math.abs(offset) / 60).toFixed(1)}`;
  const yes = t("tools.fingerprint.yes");
  const no = t("tools.fingerprint.no");
  const canvas = canvasFingerprint();
  const webgl = webglFingerprint();
  const fonts = fontFingerprint();
  const audio = await audioFingerprint();
  if (mine !== collectSeq) return;

  overall.value = combineFingerprint([
    navigator.userAgent,
    canvas,
    webgl.hash,
    audio,
    fonts.hash,
    screenInfo,
    timezone,
    navigator.language,
  ]);

  rows.value = [
    { key: "userAgent", label: "User-Agent", value: navigator.userAgent },
    { key: "platform", label: t("tools.fingerprint.platform"), value: nav.platform || "—" },
    { key: "vendor", label: t("tools.fingerprint.vendor"), value: navigator.vendor || "—" },
    { key: "languages", label: t("tools.fingerprint.languages"), value: (navigator.languages ?? [navigator.language]).join(", ") },
    { key: "timezone", label: t("tools.fingerprint.timezone"), value: `${timezone} (${offsetLabel})` },
    { key: "screen", label: t("tools.fingerprint.screen"), value: screenInfo },
    { key: "colorDepth", label: t("tools.fingerprint.colorDepth"), value: `${window.screen.colorDepth} bit` },
    { key: "cores", label: t("tools.fingerprint.cores"), value: nav.hardwareConcurrency ? String(nav.hardwareConcurrency) : "—" },
    { key: "memory", label: t("tools.fingerprint.memory"), value: nav.deviceMemory ? `${nav.deviceMemory} GB` : "—" },
    {
      key: "touch",
      label: t("tools.fingerprint.touch"),
      value: `${nav.maxTouchPoints ?? 0}${"ontouchstart" in window ? ` · ${yes}` : ` · ${no}`}`,
    },
    { key: "cookies", label: t("tools.fingerprint.cookies"), value: nav.cookieEnabled ? yes : no },
    { key: "battery", label: t("tools.fingerprint.battery"), value: battery || no },
    { key: "webglVendor", label: "WebGL Vendor", value: webgl.vendor || "—" },
    { key: "webglRenderer", label: "WebGL Renderer", value: webgl.renderer || "—" },
    { key: "fonts", label: t("tools.fingerprint.fonts"), value: fonts.list.join(", ") || "—" },
    { key: "canvasHash", label: t("tools.fingerprint.canvasHash"), value: canvas || "—" },
    { key: "webglHash", label: t("tools.fingerprint.webglHash"), value: webgl.hash || "—" },
    { key: "audioHash", label: t("tools.fingerprint.audioHash"), value: audio || "—" },
    { key: "fontHash", label: t("tools.fingerprint.fontHash"), value: fonts.hash || "—" },
  ];
  if (mine !== collectSeq) return;
  loading.value = false;
}

onMounted(() => {
  void collect();
});

onBeforeUnmount(() => {
  collectSeq += 1;
});
</script>

<template>
  <div class="tool-grid">
    <section class="hy-panel">
      <div class="hy-panel__head">
        <h2>{{ t("tools.fingerprint.overallTitle") }}</h2>
        <div class="hy-panel__actions">
          <button id="fp-refresh" type="button" class="hy-btn hy-btn--ghost" :disabled="loading" @click="collect">
            {{ t("tools.fingerprint.refresh") }}
          </button>
          <CopyButton
            :text="summary"
            :label="t('common.tool.actions.copy')"
            :copied-label="t('common.tool.actions.copied')"
            :failed-label="t('common.tool.actions.copyFailed')"
            :disabled="!rows.length"
          />
        </div>
      </div>
      <p class="hy-note">{{ t("tools.fingerprint.hint") }}</p>
      <div id="fp-overall" class="fp-overall hy-code">{{ loading ? t("tools.fingerprint.loading") : overall }}</div>
      <p class="hy-note">{{ t("tools.fingerprint.note") }}</p>
    </section>

    <section class="hy-panel">
      <div class="hy-panel__head">
        <h2>{{ t("tools.fingerprint.tableTitle") }}</h2>
      </div>
      <div class="fp-table-wrap">
        <table id="fp-table" class="hy-table">
          <tbody>
            <tr v-for="row in rows" :key="row.key" :data-key="row.key">
              <th scope="row">{{ row.label }}</th>
              <td class="hy-code fp-value">{{ row.value }}</td>
            </tr>
          </tbody>
        </table>
      </div>
    </section>
  </div>
</template>

<style scoped>
.fp-overall {
  font-size: 20px;
  font-weight: 700;
  letter-spacing: 0.04em;
  padding: 12px 14px;
  border-radius: 10px;
  border: 1px dashed var(--hy-border);
  word-break: break-all;
}
.fp-table-wrap {
  max-height: 620px;
  overflow: auto;
}
.fp-value {
  word-break: break-all;
  white-space: normal;
}
</style>
