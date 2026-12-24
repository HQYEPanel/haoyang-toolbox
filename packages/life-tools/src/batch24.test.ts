import { describe, expect, it } from "vitest";
import {
  FOODS,
  FOOD_CATEGORIES,
  GARBAGE_CATEGORIES,
  GARBAGE_ITEMS,
  MATH_OPS,
  MULTIPLICATION_TABLE,
  checkMathAnswer,
  generateQuestion,
  generateQuiz,
  multiplicationRow,
  normalizeMathInput,
  nutritionFor,
  randomGarbage,
  scoreMathQuiz,
  searchFoods,
  searchGarbage,
  type MathQuestion,
} from "./index";

function seeded(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    return state / 4294967296;
  };
}

describe("food calorie data", () => {
  it("contains complete, unique foods across categories", () => {
    expect(FOODS.length).toBeGreaterThanOrEqual(110);
    expect(new Set(FOODS.map((item) => item.name)).size).toBe(FOODS.length);
    for (const category of FOOD_CATEGORIES) {
      expect(FOODS.some((item) => item.category === category)).toBe(true);
    }
    expect(FOODS.find((item) => item.name === "米饭（蒸）")).toMatchObject({ kcal: 116, serving: 150 });
    expect(FOODS.every((item) => item.kcal >= 0 && item.protein >= 0 && item.fat >= 0 && item.carbs >= 0 && item.serving > 0)).toBe(true);
    expect(searchFoods("鸡").map((item) => item.name)).toEqual(
      expect.arrayContaining(["鸡蛋", "鸡胸肉", "鸡腿肉", "炸鸡", "宫保鸡丁"]),
    );
    expect(searchFoods("chicken").some((item) => item.name === "鸡胸肉")).toBe(true);
    expect(searchFoods("", "fruit").every((item) => item.category === "fruit")).toBe(true);
  });

  it("scales nutrition per serving and validates grams", () => {
    const rice = FOODS.find((item) => item.name === "米饭（蒸）")!;
    expect(nutritionFor(rice, 150)).toEqual({ grams: 150, kcal: 174, protein: 3.9, fat: 0.5, carbs: 38.9 });
    expect(nutritionFor(rice, 100).kcal).toBe(116);
    expect(() => nutritionFor(rice, 0)).toThrow("grams");
    expect(() => nutritionFor(rice, -10)).toThrow("grams");
    expect(() => nutritionFor(rice, 20000)).toThrow("grams");
    expect(() => nutritionFor(rice, Number.NaN)).toThrow("grams");
  });
});

describe("garbage sorting data", () => {
  it("has unique items and sensible classifications", () => {
    expect(GARBAGE_ITEMS.length).toBeGreaterThanOrEqual(100);
    expect(new Set(GARBAGE_ITEMS.map((item) => item.name)).size).toBe(GARBAGE_ITEMS.length);
    for (const category of GARBAGE_CATEGORIES) {
      expect(GARBAGE_ITEMS.some((item) => item.category === category)).toBe(true);
    }
    expect(searchGarbage("苹果核")[0]).toMatchObject({ name: "苹果核", category: "kitchen" });
    expect(searchGarbage("纸巾").every((item) => item.category === "other")).toBe(true);
    const batteries = searchGarbage("电池");
    expect(batteries.find((item) => item.name.includes("纽扣"))?.category).toBe("hazardous");
    expect(batteries.find((item) => item.name.includes("普通干电池"))?.category).toBe("other");
    expect(searchGarbage("手机")[0]?.category).toBe("recyclable");
    expect(searchGarbage("", "hazardous").every((item) => item.category === "hazardous")).toBe(true);
    expect(randomGarbage(() => 0)).toBe(GARBAGE_ITEMS[0]);
    expect(randomGarbage(() => 0.999999)).toBe(GARBAGE_ITEMS[GARBAGE_ITEMS.length - 1]);
  });
});

describe("math practice", () => {
  it("generates valid questions for every operation", () => {
    expect(MATH_OPS).toEqual(["add", "sub", "mul", "div"]);
    expect(generateQuestion("add", 10, () => 0)).toEqual({ a: 1, b: 1, op: "add", answer: 2, text: "1 + 1 =" });
    const rand = seeded(7);
    for (let i = 0; i < 200; i += 1) {
      const add = generateQuestion("add", 20, rand);
      expect(add.answer).toBe(add.a + add.b);
      expect(add.a).toBeGreaterThanOrEqual(1);
      expect(add.b).toBeGreaterThanOrEqual(1);
      expect(add.answer).toBeLessThanOrEqual(20);
      const sub = generateQuestion("sub", 20, rand);
      expect(sub.answer).toBe(sub.a - sub.b);
      expect(sub.answer).toBeGreaterThanOrEqual(1);
      expect(sub.a).toBeLessThanOrEqual(20);
      const mul = generateQuestion("mul", 100, rand);
      expect(mul.a).toBeGreaterThanOrEqual(2);
      expect(mul.a).toBeLessThanOrEqual(9);
      expect(mul.b).toBeGreaterThanOrEqual(2);
      expect(mul.b).toBeLessThanOrEqual(9);
      expect(mul.answer).toBe(mul.a * mul.b);
      const div = generateQuestion("div", 100, rand);
      expect(div.a % div.b).toBe(0);
      expect(div.answer).toBe(div.a / div.b);
      expect(div.b).toBeGreaterThanOrEqual(2);
      expect(div.b).toBeLessThanOrEqual(9);
      expect(div.answer).toBeGreaterThanOrEqual(2);
      expect(div.answer).toBeLessThanOrEqual(9);
    }
  });

  it("builds quizzes, checks answers and scores", () => {
    const quiz = generateQuiz(["add", "sub"], 10, 8, seeded(3));
    expect(quiz).toHaveLength(8);
    expect(quiz.every((item) => item.op === "add" || item.op === "sub")).toBe(true);
    expect(generateQuiz(["mul"], 10, 0)).toHaveLength(1);
    expect(generateQuiz(["add"], 10, 500)).toHaveLength(100);
    expect(() => generateQuiz([], 10, 5)).toThrow("kinds");

    expect(normalizeMathInput(" １２ ")).toBe("12");
    expect(normalizeMathInput("1a")).toBe("");
    const q: MathQuestion = { a: 6, b: 7, op: "add", answer: 13, text: "6 + 7 =" };
    expect(checkMathAnswer(q, "13")).toBe(true);
    expect(checkMathAnswer(q, " １３ ")).toBe(true);
    expect(checkMathAnswer(q, "12")).toBe(false);
    expect(checkMathAnswer(q, "abc")).toBe(false);
    expect(checkMathAnswer(q, "")).toBe(false);

    const questions: MathQuestion[] = [
      { a: 2, b: 3, op: "add", answer: 5, text: "2 + 3 =" },
      { a: 9, b: 4, op: "sub", answer: 5, text: "9 - 4 =" },
      { a: 3, b: 4, op: "mul", answer: 12, text: "3 × 4 =" },
    ];
    const score = scoreMathQuiz(questions, ["5", "6", ""]);
    expect(score.correct).toBe(1);
    expect(score.total).toBe(3);
    expect(score.wrong.map((item) => item.index)).toEqual([1, 2]);
    expect(score.wrong[0]).toMatchObject({ given: "6" });
  });

  it("provides the 9×9 multiplication table", () => {
    expect(MULTIPLICATION_TABLE).toHaveLength(45);
    expect(multiplicationRow(3)).toEqual([
      { a: 3, b: 1, product: 3 },
      { a: 3, b: 2, product: 6 },
      { a: 3, b: 3, product: 9 },
    ]);
    expect(MULTIPLICATION_TABLE.find((item) => item.a === 8 && item.b === 7)?.product).toBe(56);
    expect(MULTIPLICATION_TABLE.find((item) => item.a === 9 && item.b === 9)?.product).toBe(81);
  });
});
