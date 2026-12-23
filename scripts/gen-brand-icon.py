#!/usr/bin/env python3
"""生成品牌图标源图 assets/brand/icon-1024.png（1024x1024 RGBA），仅使用 Python 标准库。

设计：青绿色圆角方块 + 白色「H」字形 + 琥珀色下划线，象征 Haoyang（昊炀）与工具箱。
用法：python scripts/gen-brand-icon.py
生成后执行 `pnpm desktop:icon` 可产出 Tauri 所需的全部平台图标。
"""
from __future__ import annotations

import math
import struct
import zlib
from pathlib import Path

SIZE = 1024
BG = (15, 118, 110)        # #0f766e
FG = (255, 255, 255)
ACCENT = (245, 158, 11)    # #f59e0b

MARGIN = 14
CORNER_RADIUS = 228

# H 字形与下划线的矩形（x0, y0, x1, y1）
H_RECTS = [
    (268, 262, 392, 758),   # 左竖
    (632, 262, 756, 758),   # 右竖
    (268, 452, 756, 582),   # 横梁
]
ACCENT_RECT = (268, 812, 756, 874)
AA = 1.25  # 抗锯齿过渡宽度（像素）


def sdf_round_rect(px: float, py: float, cx: float, cy: float, hw: float, hh: float, r: float) -> float:
    dx = abs(px - cx) - (hw - r)
    dy = abs(py - cy) - (hh - r)
    return math.hypot(max(dx, 0.0), max(dy, 0.0)) + min(max(dx, dy), 0.0) - r


def sdf_rect(px: float, py: float, x0: float, y0: float, x1: float, y1: float) -> float:
    cx, cy = (x0 + x1) / 2.0, (y0 + y1) / 2.0
    hw, hh = (x1 - x0) / 2.0, (y1 - y0) / 2.0
    dx = abs(px - cx) - hw
    dy = abs(py - cy) - hh
    return math.hypot(max(dx, 0.0), max(dy, 0.0)) + min(max(dx, dy), 0.0)


def coverage(sdf: float) -> float:
    return min(1.0, max(0.0, 0.5 - sdf / AA))


def mix(a, b, t: float):
    return (
        a[0] + (b[0] - a[0]) * t,
        a[1] + (b[1] - a[1]) * t,
        a[2] + (b[2] - a[2]) * t,
    )


def render() -> bytearray:
    rows = bytearray()
    cx = cy = SIZE / 2.0
    half = SIZE / 2.0 - MARGIN
    cx = cy = SIZE / 2.0

    h_x0 = min(r[0] for r in H_RECTS) - 2
    h_x1 = max(r[2] for r in H_RECTS) + 2
    h_y0 = min(r[1] for r in H_RECTS) - 2
    h_y1 = max(r[3] for r in H_RECTS) + 2
    a_x0, a_y0, a_x1, a_y1 = ACCENT_RECT

    for y in range(SIZE):
        rows.append(0)  # PNG filter type 0
        py = y + 0.5
        for x in range(SIZE):
            px = x + 0.5
            bg_cov = coverage(sdf_round_rect(px, py, cx, cy, half, half, CORNER_RADIUS))
            if bg_cov <= 0.0:
                rows.extend((0, 0, 0, 0))
                continue
            color = BG
            if h_x0 <= px <= h_x1 and h_y0 <= py <= h_y1:
                h_cov = 0.0
                for x0, y0, x1, y1 in H_RECTS:
                    h_cov = max(h_cov, coverage(sdf_rect(px, py, x0, y0, x1, y1)))
                if h_cov > 0.0:
                    color = mix(color, FG, h_cov)
            if a_x0 - 2 <= px <= a_x1 + 2 and a_y0 - 2 <= py <= a_y1 + 2:
                a_cov = coverage(sdf_rect(px, py, a_x0, a_y0, a_x1, a_y1))
                if a_cov > 0.0:
                    color = mix(color, ACCENT, a_cov)
            rows.extend((
                int(round(color[0])),
                int(round(color[1])),
                int(round(color[2])),
                int(round(bg_cov * 255)),
            ))
    return rows


def write_png(path: Path, width: int, height: int, raw_rows: bytes) -> None:
    def chunk(tag: bytes, data: bytes) -> bytes:
        body = tag + data
        return struct.pack(">I", len(data)) + body + struct.pack(">I", zlib.crc32(body) & 0xFFFFFFFF)

    png = b"\x89PNG\r\n\x1a\n"
    png += chunk(b"IHDR", struct.pack(">IIBBBBB", width, height, 8, 6, 0, 0, 0))
    png += chunk(b"IDAT", zlib.compress(raw_rows, 9))
    png += chunk(b"IEND", b"")
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_bytes(png)


def main() -> None:
    root = Path(__file__).resolve().parent.parent
    target = root / "assets" / "brand" / "icon-1024.png"
    raw = render()
    write_png(target, SIZE, SIZE, bytes(raw))
    print(f"written {target} ({target.stat().st_size} bytes)")


if __name__ == "__main__":
    main()
