<script setup lang="ts">
import { computed, ref } from "vue";
import { useI18n } from "vue-i18n";
import { CopyButton } from "@haoyang/ui";
import {
  pixelAvatar,
  pixelAvatarSvg,
  rasterizeAvatar,
  type AvatarSymmetry,
} from "@haoyang/image-tools";
import { triggerDownload } from "./imageRuntime";

const { t } = useI18n();

const GRID_OPTIONS = [5, 6, 7, 8, 9, 10, 11];
const SIZE_OPTIONS = [128, 256, 512, 1024];

const seed = ref("haoyang");
const grid = ref(5);
const symmetry = ref<AvatarSymmetry>("x");
const fgOverride = ref<string | null>(null);
const bgOverride = ref<string | null>(null);
const size = ref(256);

const base = computed(() =>
  pixelAvatar(seed.value || " ", { grid: Number(grid.value), symmetry: symmetry.value }),
);
const fg = computed(() => fgOverride.value ?? base.value.fg);
const bg = computed(() => bgOverride.value ?? base.value.bg);
const avatar = computed(() =>
  pixelAvatar(seed.value, {
    grid: Number(grid.value),
    symmetry: symmetry.value,
    fg: fg.value,
    bg: bg.value,
  }),
);
const svg = computed(() => pixelAvatarSvg(avatar.value, { size: 256, padding: 1, rounded: false }));
const previewUrl = computed(() => `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg.value)}`);
const fileBase = computed(() => (seed.value.trim() || "avatar").replace(/[^\w\u4e00-\u9fa5-]+/g, "-").slice(0, 32) || "avatar");

let paintSeq = 0;

function onFg(event: Event): void {
  fgOverride.value = (event.target as HTMLInputElement).value;
}

function onBg(event: Event): void {
  bgOverride.value = (event.target as HTMLInputElement).value;
}

function resetColors(): void {
  fgOverride.value = null;
  bgOverride.value = null;
}

function randomize(): void {
  const chars = "abcdefghjkmnpqrstuvwxyz23456789";
  let next = "";
  for (let i = 0; i < 8; i += 1) next += chars[Math.floor(Math.random() * chars.length)] ?? "a";
  seed.value = next;
  resetColors();
}

async function downloadPng(): Promise<void> {
  const mine = ++paintSeq;
  const px = Number(size.value);
  const data = rasterizeAvatar(avatar.value, px, 1);
  const canvas = document.createElement("canvas");
  canvas.width = px;
  canvas.height = px;
  const ctx = canvas.getContext("2d");
  if (!ctx) return;
  const image = ctx.createImageData(px, px);
  image.data.set(data);
  ctx.putImageData(image, 0, 0);
  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/png"));
  if (!blob || mine !== paintSeq) return;
  const url = URL.createObjectURL(blob);
  triggerDownload(url, `${fileBase.value}-${px}.png`);
  window.setTimeout(() => URL.revokeObjectURL(url), 2000);
}
</script>

<template>
  <div class="tool-grid">
    <section class="hy-panel">
      <div class="hy-panel__head">
        <h2>{{ t("common.tool.input") }}</h2>
        <div class="hy-panel__actions">
          <button id="avatar-random" type="button" class="hy-btn hy-btn--ghost" @click="randomize">
            {{ t("tools.pixel-avatar.random") }}
          </button>
        </div>
      </div>
      <p class="hy-note">{{ t("tools.pixel-avatar.hint") }}</p>
      <div class="hy-field hy-field--plain">
        <label for="avatar-seed">{{ t("tools.pixel-avatar.seedLabel") }}</label>
        <input
          id="avatar-seed"
          v-model="seed"
          class="hy-input"
          type="text"
          maxlength="64"
          autocomplete="off"
          spellcheck="false"
          :placeholder="t('tools.pixel-avatar.seedPlaceholder')"
        />
      </div>
      <div class="hy-form-row">
        <div class="hy-field hy-field--plain">
          <label for="avatar-grid">{{ t("tools.pixel-avatar.gridLabel") }}</label>
          <select id="avatar-grid" v-model="grid" class="hy-select">
            <option v-for="n in GRID_OPTIONS" :key="n" :value="n">{{ n }} × {{ n }}</option>
          </select>
        </div>
        <div class="hy-field hy-field--plain">
          <label for="avatar-symmetry">{{ t("tools.pixel-avatar.symmetryLabel") }}</label>
          <select id="avatar-symmetry" v-model="symmetry" class="hy-select">
            <option value="x">{{ t("tools.pixel-avatar.sym.x") }}</option>
            <option value="quad">{{ t("tools.pixel-avatar.sym.quad") }}</option>
            <option value="none">{{ t("tools.pixel-avatar.sym.none") }}</option>
          </select>
        </div>
      </div>
      <div class="hy-form-row">
        <div class="hy-field hy-field--plain">
          <label for="avatar-fg">{{ t("tools.pixel-avatar.fgLabel") }}</label>
          <div class="av-color">
            <input id="avatar-fg" type="color" class="av-swatch" :value="fg" @input="onFg" />
            <span class="hy-code">{{ fg }}</span>
          </div>
        </div>
        <div class="hy-field hy-field--plain">
          <label for="avatar-bg">{{ t("tools.pixel-avatar.bgLabel") }}</label>
          <div class="av-color">
            <input id="avatar-bg" type="color" class="av-swatch" :value="bg" @input="onBg" />
            <span class="hy-code">{{ bg }}</span>
          </div>
        </div>
      </div>
      <div class="av-row">
        <button type="button" class="hy-btn hy-btn--ghost" @click="resetColors">{{ t("tools.pixel-avatar.autoColors") }}</button>
        <span class="hy-note">{{ t("tools.pixel-avatar.colorNote") }}</span>
      </div>
      <p class="hy-note">{{ t("tools.pixel-avatar.note") }}</p>
    </section>

    <section class="hy-panel">
      <div class="hy-panel__head">
        <h2>{{ t("common.tool.output") }}</h2>
        <div class="hy-panel__actions">
          <CopyButton
            :text="svg"
            :label="t('common.tool.actions.copy')"
            :copied-label="t('common.tool.actions.copied')"
            :failed-label="t('common.tool.actions.copyFailed')"
          />
        </div>
      </div>
      <div class="av-preview">
        <img
          id="avatar-preview"
          :src="previewUrl"
          width="256"
          height="256"
          :alt="t('tools.pixel-avatar.previewAlt')"
          shape-rendering="crispEdges"
        />
      </div>
      <div class="av-export">
        <div class="hy-field hy-field--plain">
          <label for="avatar-size">{{ t("tools.pixel-avatar.sizeLabel") }}</label>
          <select id="avatar-size" v-model="size" class="hy-select">
            <option v-for="px in SIZE_OPTIONS" :key="px" :value="px">{{ px }} × {{ px }}</option>
          </select>
        </div>
        <button id="avatar-download" type="button" class="hy-btn hy-btn--primary" @click="downloadPng">
          {{ t("tools.pixel-avatar.download") }}
        </button>
      </div>
      <p id="avatar-meta" class="hy-note hy-code">
        {{ avatar.grid }} × {{ avatar.grid }} · {{ t(`tools.pixel-avatar.sym.${avatar.symmetry}`) }} · #{{ avatar.seedHash.toString(16).padStart(8, "0") }}
      </p>
    </section>
  </div>
</template>

<style scoped>
.av-color {
  display: flex;
  align-items: center;
  gap: 8px;
}
.av-swatch {
  width: 38px;
  height: 32px;
  padding: 0;
  border: 1px solid var(--hy-border);
  border-radius: 6px;
  background: none;
  cursor: pointer;
}
.av-row {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 10px;
  margin-top: 6px;
}
.av-preview {
  display: flex;
  justify-content: center;
  padding: 14px;
  border-radius: 12px;
  border: 1px solid var(--hy-border);
  background-image: linear-gradient(45deg, rgba(127, 127, 127, 0.12) 25%, transparent 25%),
    linear-gradient(-45deg, rgba(127, 127, 127, 0.12) 25%, transparent 25%),
    linear-gradient(45deg, transparent 75%, rgba(127, 127, 127, 0.12) 75%),
    linear-gradient(-45deg, transparent 75%, rgba(127, 127, 127, 0.12) 75%);
  background-size: 16px 16px;
  background-position: 0 0, 0 8px, 8px -8px, -8px 0;
}
.av-preview img {
  display: block;
  max-width: 100%;
  height: auto;
  image-rendering: pixelated;
}
.av-export {
  display: flex;
  align-items: flex-end;
  flex-wrap: wrap;
  gap: 12px;
  margin-top: 14px;
}
</style>
