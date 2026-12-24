/** 运动热量消耗计算（纯函数）：按 MET 值、体重与时长估算消耗（kcal = MET × 3.5 × 体重kg ÷ 200 × 分钟）。 */

export type ExerciseCategory = "cardio" | "ball" | "strength" | "water" | "mind";

export interface ExerciseItem {
  name: string;
  nameEn: string;
  category: ExerciseCategory;
  /** 代谢当量（MET） */
  met: number;
}

export const EXERCISE_CATEGORIES: ExerciseCategory[] = ["cardio", "ball", "strength", "water", "mind"];

type Row = [name: string, nameEn: string, category: ExerciseCategory, met: number];

const ROWS: Row[] = [
  ["慢走（4 km/h）", "Slow walking (4 km/h)", "cardio", 3.0],
  ["快走（6 km/h）", "Brisk walking (6 km/h)", "cardio", 4.3],
  ["竞走", "Race walking", "cardio", 6.5],
  ["慢跑（8 km/h）", "Jogging (8 km/h)", "cardio", 8.3],
  ["跑步（10 km/h）", "Running (10 km/h)", "cardio", 9.8],
  ["快跑（12 km/h）", "Fast running (12 km/h)", "cardio", 11.8],
  ["爬楼梯", "Stair climbing", "cardio", 8.0],
  ["跳绳（中速）", "Jump rope (moderate)", "cardio", 11.0],
  ["骑自行车（轻松）", "Cycling (light)", "cardio", 4.0],
  ["骑自行车（中速）", "Cycling (moderate)", "cardio", 6.8],
  ["动感单车", "Spinning", "cardio", 8.5],
  ["椭圆机", "Elliptical trainer", "cardio", 5.0],
  ["划船机", "Rowing machine", "cardio", 7.0],
  ["爬楼机", "Stair machine", "cardio", 9.0],
  ["广场舞", "Square dancing", "cardio", 5.0],
  ["健身操", "Aerobics", "cardio", 5.0],
  ["高强度间歇训练（HIIT）", "HIIT", "cardio", 8.0],
  ["徒步登山", "Hiking", "cardio", 6.3],
  ["羽毛球", "Badminton", "ball", 5.5],
  ["篮球", "Basketball", "ball", 6.5],
  ["足球", "Football", "ball", 7.0],
  ["乒乓球", "Table tennis", "ball", 4.0],
  ["网球", "Tennis", "ball", 7.3],
  ["排球", "Volleyball", "ball", 4.0],
  ["高尔夫", "Golf", "ball", 4.8],
  ["哑铃训练", "Dumbbell training", "strength", 3.5],
  ["力量训练（中等）", "Moderate strength training", "strength", 5.0],
  ["俯卧撑", "Push-ups", "strength", 3.8],
  ["深蹲", "Squats", "strength", 5.0],
  ["仰卧起坐", "Sit-ups", "strength", 3.8],
  ["壶铃训练", "Kettlebell training", "strength", 6.0],
  ["循环力量训练", "Circuit training", "strength", 6.0],
  ["自由泳（中速）", "Freestyle swimming (moderate)", "water", 8.0],
  ["蛙泳（休闲）", "Breaststroke (leisure)", "water", 5.3],
  ["水中有氧", "Water aerobics", "water", 5.3],
  ["瑜伽", "Yoga", "mind", 2.5],
  ["普拉提", "Pilates", "mind", 3.0],
  ["太极", "Tai Chi", "mind", 3.0],
  ["拉伸放松", "Stretching", "mind", 2.3],
];

export const EXERCISES: ExerciseItem[] = ROWS.map(([name, nameEn, category, met]) => ({ name, nameEn, category, met }));

/** 估算运动消耗（kcal，四舍五入取整）；参数非法抛 "input"。 */
export function caloriesBurned(met: number, weightKg: number, minutes: number): number {
  const valid =
    Number.isFinite(met) &&
    met > 0 &&
    Number.isFinite(weightKg) &&
    weightKg >= 10 &&
    weightKg <= 400 &&
    Number.isFinite(minutes) &&
    minutes > 0 &&
    minutes <= 1440;
  if (!valid) throw new Error("input");
  return Math.round((met * 3.5 * weightKg * minutes) / 200);
}

/** 折算成米饭克数（按每 100 克米饭 116 kcal），便于直观对比；负数或非法值返回 0。 */
export function riceEquivalentGrams(kcal: number): number {
  if (!Number.isFinite(kcal) || kcal <= 0) return 0;
  return Math.round((kcal / 116) * 100);
}

/** 按名称或分类筛选运动项目。 */
export function searchExercises(query: string, category: ExerciseCategory | "all" = "all"): ExerciseItem[] {
  const q = query.trim().toLowerCase();
  return EXERCISES.filter((item) => {
    if (category !== "all" && item.category !== category) return false;
    if (!q) return true;
    return item.name.toLowerCase().includes(q) || item.nameEn.toLowerCase().includes(q);
  });
}
