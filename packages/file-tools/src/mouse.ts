/** 鼠标测试辅助（纯函数）：按键名称映射、CPS 计算、双击间隔与移动轨迹统计。 */

export type MouseButtonName = "left" | "middle" | "right" | "back" | "forward" | "other";

/** MouseEvent.button → 语义化按键名。 */
export function mouseButtonName(button: number): MouseButtonName {
  switch (button) {
    case 0:
      return "left";
    case 1:
      return "middle";
    case 2:
      return "right";
    case 3:
      return "back";
    case 4:
      return "forward";
    default:
      return "other";
  }
}

/** 每秒点击数（CPS），保留 1 位小数；时长或次数非法返回 0。 */
export function calcCps(clicks: number, durationMs: number): number {
  if (!Number.isFinite(clicks) || !Number.isFinite(durationMs) || clicks <= 0 || durationMs <= 0) return 0;
  return Math.round((clicks / (durationMs / 1000)) * 10) / 10;
}

/** 两次按下之间的间隔（毫秒）；超过阈值或首次按下返回 null。 */
export function doubleClickGap(previous: number | null, current: number, threshold = 600): number | null {
  if (previous === null || !Number.isFinite(previous) || !Number.isFinite(current)) return null;
  const gap = current - previous;
  if (gap < 0 || gap > threshold) return null;
  return gap;
}

export interface MoveSnapshot {
  moves: number;
  distance: number;
  maxSpeed: number;
  avgSpeed: number;
}

export interface MoveTracker {
  add(x: number, y: number, time: number): MoveSnapshot;
  reset(): void;
  snapshot(): MoveSnapshot;
}

/** 移动轨迹跟踪器：累计移动次数、像素距离、最大 / 平均速度（px/s）。 */
export function createMoveTracker(): MoveTracker {
  let moves = 0;
  let distance = 0;
  let maxSpeed = 0;
  let startTime: number | null = null;
  let last: { x: number; y: number; time: number } | null = null;

  const snapshot = (): MoveSnapshot => {
    const duration = startTime !== null && last ? last.time - startTime : 0;
    return {
      moves,
      distance: Math.round(distance * 10) / 10,
      maxSpeed: Math.round(maxSpeed * 10) / 10,
      avgSpeed: duration > 0 ? Math.round((distance / duration) * 1000 * 10) / 10 : 0,
    };
  };

  const reset = (): void => {
    moves = 0;
    distance = 0;
    maxSpeed = 0;
    startTime = null;
    last = null;
  };

  const add = (x: number, y: number, time: number): MoveSnapshot => {
    if (!Number.isFinite(x) || !Number.isFinite(y) || !Number.isFinite(time)) return snapshot();
    moves += 1;
    if (startTime === null) startTime = time;
    if (last) {
      const dx = x - last.x;
      const dy = y - last.y;
      const step = Math.hypot(dx, dy);
      distance += step;
      const dt = time - last.time;
      if (dt > 0) {
        const speed = (step / dt) * 1000;
        if (speed > maxSpeed) maxSpeed = speed;
      }
    }
    last = { x, y, time };
    return snapshot();
  };

  return { add, reset, snapshot };
}
