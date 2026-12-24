/** 像素头像（Identicon）生成（纯函数）：由种子确定性地生成左右对称 / 四向对称的像素图案，可导出 SVG。 */

export type AvatarSymmetry = "x" | "quad" | "none";

export interface AvatarOptions {
  /** 网格边长（5–11，默认 5） */
  grid?: number;
  symmetry?: AvatarSymmetry;
  /** 自定义前景色（#rrggbb） */
  fg?: string;
  /** 自定义背景色（#rrggbb） */
  bg?: string;
}

export interface AvatarResult {
  grid: number;
  symmetry: AvatarSymmetry;
  fg: string;
  bg: string;
  cells: boolean[][];
  seedHash: number;
}

export const AVATAR_COLORS = [
  "#e05d5d",
  "#ee8434",
  "#d9a521",
  "#58a55c",
  "#2c9c96",
  "#3b82c4",
  "#6366d9",
  "#9a5fc4",
  "#cf5d9b",
  "#8a8f2f",
  "#2f7f6f",
  "#b5543b",
] as const;

const LIGHT_BACKGROUNDS = ["#f7f4ec", "#eef4f8", "#f6eef8", "#eef7ee", "#f8f2e8"] as const;

function fnv1a32(text: string): number {
  let hash = 0x811c9dc5;
  for (let i = 0; i < text.length; i += 1) {
    hash ^= text.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193) >>> 0;
  }
  return hash >>> 0;
}

function mulberry32(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function normalizeHex(value: string | undefined, fallback: string): string {
  const raw = (value ?? "").trim();
  if (/^#[0-9a-fA-F]{6}$/.test(raw)) return raw.toLowerCase();
  if (/^#[0-9a-fA-F]{3}$/.test(raw)) {
    return `#${raw[1]}${raw[1]}${raw[2]}${raw[2]}${raw[3]}${raw[3]}`.toLowerCase();
  }
  return fallback;
}

/** 由种子生成对称像素矩阵；同一 seed 与参数总是得到相同结果。 */
export function pixelAvatar(seed: string, options: AvatarOptions = {}): AvatarResult {
  const rawGrid = Number.isFinite(options.grid) ? Math.round(options.grid!) : 5;
  const grid = Math.min(11, Math.max(5, rawGrid));
  const symmetry: AvatarSymmetry = options.symmetry ?? "x";
  const seedHash = fnv1a32(seed);
  const next = mulberry32(seedHash ^ 0x9e3779b9);
  const cells: boolean[][] = Array.from({ length: grid }, () => new Array<boolean>(grid).fill(false));
  const half = Math.ceil(grid / 2);
  let filled = 0;

  for (let y = 0; y < grid; y += 1) {
    const independentY = symmetry === "quad" ? y < half : true;
    if (!independentY) continue;
    for (let x = 0; x < half; x += 1) {
      const on = next() < 0.52;
      if (!on) continue;
      const targets: [number, number][] = [
        [x, y],
        [grid - 1 - x, y],
      ];
      if (symmetry === "quad") {
        targets.push([x, grid - 1 - y], [grid - 1 - x, grid - 1 - y]);
      }
      for (const [tx, ty] of targets) {
        if (cells[ty]![tx]) continue;
        cells[ty]![tx] = true;
        filled += 1;
      }
    }
  }
  if (filled === 0) {
    // 避免全空图案：点亮中心格
    const mid = Math.floor(grid / 2);
    cells[mid]![mid] = true;
  }

  const fg = normalizeHex(options.fg, AVATAR_COLORS[seedHash % AVATAR_COLORS.length]!);
  const bg = normalizeHex(options.bg, LIGHT_BACKGROUNDS[(seedHash >>> 8) % LIGHT_BACKGROUNDS.length]!);
  return { grid, symmetry, fg, bg, cells, seedHash };
}

export interface AvatarSvgOptions {
  size?: number;
  /** 四周留白（单位：格） */
  padding?: number;
  rounded?: boolean;
}

/** 输出像素头像 SVG；每个点亮格一个 rect，sharp 边缘（crispEdges）。 */
export function pixelAvatarSvg(avatar: AvatarResult, options: AvatarSvgOptions = {}): string {
  const size = Math.min(2048, Math.max(32, Math.round(options.size ?? 256)));
  const padding = Math.min(4, Math.max(0, Math.round(options.padding ?? 1)));
  const grid = avatar.grid;
  const cell = size / (grid + padding * 2);
  const offset = padding * cell;
  const radius = options.rounded === false ? 0 : Math.round(size * 0.08 * 100) / 100;
  const rects: string[] = [];
  for (let y = 0; y < grid; y += 1) {
    for (let x = 0; x < grid; x += 1) {
      if (!avatar.cells[y]?.[x]) continue;
      const rx = Math.round((offset + x * cell) * 1000) / 1000;
      const ry = Math.round((offset + y * cell) * 1000) / 1000;
      const s = Math.round(cell * 1000) / 1000;
      rects.push(`<rect x="${rx}" y="${ry}" width="${s}" height="${s}" fill="${avatar.fg}"/>`);
    }
  }
  const clip = radius > 0 ? ` rx="${radius}" ry="${radius}"` : "";
  return (
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${size} ${size}" width="${size}" height="${size}" shape-rendering="crispEdges">` +
    `<rect x="0" y="0" width="${size}" height="${size}"${clip} fill="${avatar.bg}"/>` +
    rects.join("") +
    `</svg>`
  );
}

/** 把 SVG 字节按 size×size 单色绘制到 RGBA 像素（供 canvas 导出 PNG 使用，纯函数便于测试）。 */
export function rasterizeAvatar(avatar: AvatarResult, size: number, padding = 1): Uint8ClampedArray {
  const px = Math.min(2048, Math.max(8, Math.round(size)));
  const grid = avatar.grid;
  const pad = Math.min(4, Math.max(0, Math.round(padding)));
  const cell = px / (grid + pad * 2);
  const out = new Uint8ClampedArray(px * px * 4);
  const hex = (color: string): [number, number, number] => [
    parseInt(color.slice(1, 3), 16),
    parseInt(color.slice(3, 5), 16),
    parseInt(color.slice(5, 7), 16),
  ];
  const bg = hex(avatar.bg);
  const fg = hex(avatar.fg);
  for (let y = 0; y < px; y += 1) {
    for (let x = 0; x < px; x += 1) {
      const gx = Math.floor((x - pad * cell) / cell);
      const gy = Math.floor((y - pad * cell) / cell);
      const inside = gx >= 0 && gy >= 0 && gx < grid && gy < grid;
      const color = inside && avatar.cells[gy]?.[gx] ? fg : bg;
      const dst = (y * px + x) * 4;
      out[dst] = color[0];
      out[dst + 1] = color[1];
      out[dst + 2] = color[2];
      out[dst + 3] = 255;
    }
  }
  return out;
}
