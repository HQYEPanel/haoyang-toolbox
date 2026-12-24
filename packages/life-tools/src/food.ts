/**
 * 常见食物热量与营养参考（本地数据）：每 100 克可食部分的热量（kcal）、蛋白质、脂肪、碳水化合物（克）。
 * 数值来自公开食物成分表的常见近似值，仅作日常估算参考；品种、部位与烹饪方式会造成明显差异。
 */

export type FoodCategory = "staple" | "meat" | "aquatic" | "vegetable" | "fruit" | "dairy" | "snack" | "drink" | "fastfood";

export interface FoodItem {
  name: string;
  nameEn: string;
  category: FoodCategory;
  /** 每 100 克热量（kcal） */
  kcal: number;
  protein: number;
  fat: number;
  carbs: number;
  /** 常见一份的克数，用于默认份量 */
  serving: number;
}

export interface FoodNutrition {
  grams: number;
  kcal: number;
  protein: number;
  fat: number;
  carbs: number;
}

export const FOOD_CATEGORIES: FoodCategory[] = [
  "staple",
  "meat",
  "aquatic",
  "vegetable",
  "fruit",
  "dairy",
  "snack",
  "drink",
  "fastfood",
];

type Row = [name: string, nameEn: string, category: FoodCategory, kcal: number, protein: number, fat: number, carbs: number, serving: number];

const ROWS: Row[] = [
  // 主食
  ["米饭（蒸）", "Steamed rice", "staple", 116, 2.6, 0.3, 25.9, 150],
  ["白粥", "Rice porridge", "staple", 46, 1.1, 0.3, 9.9, 250],
  ["馒头", "Steamed bun", "staple", 223, 7.0, 1.1, 47.0, 100],
  ["面条（煮）", "Boiled noodles", "staple", 110, 3.4, 0.6, 24.3, 200],
  ["全麦面包", "Whole wheat bread", "staple", 246, 9.0, 3.3, 45.0, 50],
  ["白面包", "White bread", "staple", 265, 9.0, 3.2, 49.0, 50],
  ["玉米（煮）", "Boiled corn", "staple", 112, 4.0, 1.2, 22.8, 150],
  ["红薯（蒸）", "Steamed sweet potato", "staple", 86, 1.6, 0.2, 20.1, 150],
  ["土豆（蒸）", "Steamed potato", "staple", 81, 2.0, 0.2, 17.8, 150],
  ["燕麦片（干）", "Rolled oats (dry)", "staple", 377, 15.0, 6.7, 61.0, 40],
  ["小米粥", "Millet porridge", "staple", 46, 1.4, 0.7, 8.4, 250],
  ["年糕", "Rice cake", "staple", 154, 3.3, 0.6, 34.7, 100],
  ["米粉（煮）", "Boiled rice noodles", "staple", 109, 1.8, 0.2, 25.0, 200],
  ["意大利面（煮）", "Cooked pasta", "staple", 158, 5.8, 0.9, 30.9, 200],
  // 肉蛋
  ["鸡蛋", "Egg", "meat", 144, 13.3, 8.8, 2.8, 50],
  ["鸡蛋白", "Egg white", "meat", 60, 11.6, 0.1, 3.1, 33],
  ["鸡蛋黄", "Egg yolk", "meat", 328, 15.2, 28.2, 3.4, 17],
  ["鸡胸肉", "Chicken breast", "meat", 133, 19.4, 5.0, 2.5, 100],
  ["鸡腿肉", "Chicken thigh", "meat", 181, 16.0, 13.0, 0, 100],
  ["猪瘦肉", "Lean pork", "meat", 143, 20.3, 6.2, 1.5, 100],
  ["猪五花肉", "Pork belly", "meat", 395, 13.2, 37.0, 2.4, 100],
  ["猪里脊", "Pork tenderloin", "meat", 155, 20.2, 7.9, 0.7, 100],
  ["牛肉（瘦）", "Lean beef", "meat", 106, 20.2, 2.3, 1.2, 100],
  ["羊肉（瘦）", "Lean lamb", "meat", 118, 20.5, 3.9, 0.2, 100],
  ["鸭肉", "Duck", "meat", 240, 15.5, 19.7, 0.2, 100],
  ["火腿肠", "Ham sausage", "meat", 212, 14.0, 10.4, 15.6, 50],
  ["培根", "Bacon", "meat", 541, 37.0, 42.0, 1.4, 30],
  ["午餐肉", "Luncheon meat", "meat", 229, 13.0, 15.0, 10.0, 50],
  ["肉丸", "Meatballs", "meat", 210, 12.0, 14.0, 9.0, 100],
  ["煎牛排", "Pan-fried steak", "meat", 250, 26.0, 15.0, 0, 150],
  // 水产
  ["三文鱼", "Salmon", "aquatic", 139, 17.2, 7.8, 0, 100],
  ["鲈鱼", "Sea bass", "aquatic", 105, 18.6, 3.4, 0, 100],
  ["带鱼", "Hairtail", "aquatic", 127, 17.7, 4.9, 3.1, 100],
  ["基围虾", "Shrimp", "aquatic", 101, 18.2, 1.4, 3.9, 100],
  ["螃蟹", "Crab", "aquatic", 103, 17.5, 2.6, 2.3, 100],
  ["鱿鱼", "Squid", "aquatic", 75, 17.0, 0.8, 0, 100],
  ["蛤蜊", "Clams", "aquatic", 62, 10.1, 1.1, 2.8, 100],
  ["金枪鱼罐头（水浸）", "Canned tuna in water", "aquatic", 116, 25.5, 0.8, 0, 100],
  ["海带", "Kelp", "aquatic", 13, 1.2, 0.1, 2.1, 100],
  ["紫菜（干）", "Dried seaweed", "aquatic", 250, 26.7, 1.1, 44.1, 10],
  // 蔬菜
  ["西兰花", "Broccoli", "vegetable", 36, 4.1, 0.6, 4.3, 150],
  ["菠菜", "Spinach", "vegetable", 28, 2.6, 0.3, 4.5, 150],
  ["生菜", "Lettuce", "vegetable", 15, 1.3, 0.3, 2.0, 100],
  ["白菜", "Chinese cabbage", "vegetable", 17, 1.5, 0.1, 3.2, 200],
  ["番茄", "Tomato", "vegetable", 20, 0.9, 0.2, 4.0, 150],
  ["黄瓜", "Cucumber", "vegetable", 16, 0.8, 0.2, 2.9, 150],
  ["胡萝卜", "Carrot", "vegetable", 41, 0.9, 0.2, 9.6, 100],
  ["芹菜", "Celery", "vegetable", 22, 1.2, 0.2, 4.5, 100],
  ["茄子", "Eggplant", "vegetable", 23, 1.1, 0.2, 4.9, 150],
  ["青椒", "Green pepper", "vegetable", 22, 1.0, 0.2, 5.4, 100],
  ["南瓜", "Pumpkin", "vegetable", 23, 0.7, 0.1, 5.3, 150],
  ["香菇", "Shiitake mushroom", "vegetable", 26, 2.2, 0.3, 5.2, 100],
  ["金针菇", "Enoki mushroom", "vegetable", 32, 2.4, 0.4, 6.0, 100],
  ["木耳（水发）", "Soaked wood ear", "vegetable", 27, 1.5, 0.2, 6.0, 100],
  ["豆芽", "Bean sprouts", "vegetable", 18, 2.1, 0.1, 2.9, 100],
  ["莲藕", "Lotus root", "vegetable", 70, 1.9, 0.2, 16.4, 100],
  ["山药", "Chinese yam", "vegetable", 57, 1.9, 0.2, 12.4, 100],
  ["豌豆", "Green peas", "vegetable", 111, 7.4, 0.3, 21.2, 100],
  ["毛豆", "Edamame", "vegetable", 131, 13.1, 5.0, 10.5, 100],
  // 水果
  ["苹果", "Apple", "fruit", 52, 0.3, 0.2, 13.8, 200],
  ["香蕉", "Banana", "fruit", 93, 1.4, 0.2, 22.0, 120],
  ["橙子", "Orange", "fruit", 47, 0.8, 0.2, 11.8, 200],
  ["葡萄", "Grapes", "fruit", 44, 0.5, 0.2, 10.3, 150],
  ["西瓜", "Watermelon", "fruit", 31, 0.6, 0.1, 7.6, 300],
  ["草莓", "Strawberry", "fruit", 32, 1.0, 0.2, 7.7, 150],
  ["梨", "Pear", "fruit", 50, 0.4, 0.2, 13.3, 200],
  ["桃子", "Peach", "fruit", 42, 0.9, 0.1, 10.1, 180],
  ["猕猴桃", "Kiwifruit", "fruit", 61, 1.1, 0.5, 14.5, 100],
  ["芒果", "Mango", "fruit", 35, 0.6, 0.2, 8.3, 150],
  ["菠萝", "Pineapple", "fruit", 44, 0.5, 0.1, 10.8, 150],
  ["樱桃", "Cherry", "fruit", 46, 1.1, 0.2, 10.2, 100],
  ["柚子", "Pomelo", "fruit", 42, 0.8, 0.2, 9.5, 200],
  ["火龙果", "Dragon fruit", "fruit", 55, 1.1, 0.2, 13.3, 200],
  ["葡萄干", "Raisins", "fruit", 341, 2.5, 0.4, 83.4, 30],
  ["红枣（干）", "Dried red dates", "fruit", 276, 3.2, 0.5, 67.8, 30],
  // 奶类与豆制品
  ["全脂牛奶", "Whole milk", "dairy", 65, 3.3, 3.6, 4.9, 250],
  ["脱脂牛奶", "Skim milk", "dairy", 34, 3.4, 0.1, 5.0, 250],
  ["原味酸奶", "Plain yogurt", "dairy", 72, 2.5, 2.7, 9.3, 200],
  ["奶酪", "Cheese", "dairy", 328, 25.7, 23.5, 3.5, 30],
  ["无糖豆浆", "Unsweetened soy milk", "dairy", 31, 3.0, 1.6, 1.2, 250],
  ["北豆腐", "Firm tofu", "dairy", 116, 12.2, 4.8, 4.2, 100],
  ["南豆腐", "Soft tofu", "dairy", 57, 6.2, 2.5, 2.4, 100],
  ["豆腐干", "Dried tofu", "dairy", 140, 16.2, 3.6, 11.5, 100],
  ["腐竹", "Tofu skin", "dairy", 461, 44.6, 21.7, 22.3, 30],
  ["黄豆（干）", "Soybeans (dry)", "dairy", 390, 35.0, 16.0, 34.2, 30],
  ["绿豆（干）", "Mung beans (dry)", "dairy", 329, 21.6, 0.8, 62.0, 30],
  ["红豆（干）", "Red beans (dry)", "dairy", 324, 20.2, 0.6, 63.4, 30],
  ["全脂奶粉", "Whole milk powder", "dairy", 478, 20.1, 21.2, 51.7, 25],
  // 坚果与零食
  ["花生（炒）", "Roasted peanuts", "snack", 589, 21.7, 48.0, 17.3, 20],
  ["核桃", "Walnuts", "snack", 646, 14.9, 58.8, 19.1, 20],
  ["杏仁", "Almonds", "snack", 578, 21.0, 49.9, 21.6, 20],
  ["腰果", "Cashews", "snack", 559, 17.3, 36.7, 41.6, 20],
  ["瓜子（炒）", "Roasted sunflower seeds", "snack", 625, 22.6, 52.8, 17.3, 20],
  ["开心果", "Pistachios", "snack", 614, 20.6, 53.0, 21.9, 20],
  ["薯片", "Potato chips", "snack", 548, 6.6, 35.0, 51.0, 30],
  ["曲奇饼干", "Butter cookies", "snack", 546, 6.5, 31.6, 59.1, 30],
  ["牛奶巧克力", "Milk chocolate", "snack", 535, 7.7, 30.0, 59.0, 25],
  ["奶油蛋糕", "Cream cake", "snack", 347, 5.0, 13.0, 53.0, 80],
  ["冰淇淋", "Ice cream", "snack", 127, 2.4, 5.3, 17.3, 70],
  ["辣条", "Spicy gluten strips", "snack", 400, 9.0, 18.0, 50.0, 30],
  ["爆米花", "Popcorn", "snack", 387, 5.0, 12.0, 65.0, 50],
  // 饮品
  ["可乐", "Cola", "drink", 43, 0, 0, 10.6, 330],
  ["纯橙汁", "Orange juice", "drink", 45, 0.7, 0.2, 10.4, 250],
  ["啤酒", "Beer", "drink", 43, 0.5, 0, 3.6, 330],
  ["全糖奶茶", "Sweet milk tea", "drink", 90, 1.2, 2.5, 16.0, 500],
  ["美式咖啡（无糖）", "Black coffee (unsweetened)", "drink", 2, 0.1, 0, 0.3, 300],
  ["拿铁（全脂）", "Latte (whole milk)", "drink", 54, 2.8, 2.9, 4.5, 350],
  ["绿茶（无糖）", "Green tea (unsweetened)", "drink", 0, 0, 0, 0, 300],
  ["椰汁饮料", "Coconut drink", "drink", 51, 0.6, 1.5, 9.0, 250],
  ["运动饮料", "Sports drink", "drink", 25, 0, 0, 6.2, 500],
  ["红酒", "Red wine", "drink", 85, 0.1, 0, 2.6, 150],
  // 快餐与常见菜肴
  ["汉堡", "Hamburger", "fastfood", 295, 13.0, 12.0, 32.0, 200],
  ["炸薯条", "French fries", "fastfood", 312, 3.4, 15.0, 41.0, 100],
  ["炸鸡", "Fried chicken", "fastfood", 279, 20.0, 17.0, 11.0, 100],
  ["披萨", "Pizza", "fastfood", 266, 11.0, 10.0, 33.0, 100],
  ["热狗", "Hot dog", "fastfood", 290, 10.5, 17.0, 24.0, 100],
  ["蛋炒饭", "Egg fried rice", "fastfood", 180, 5.0, 7.0, 24.0, 250],
  ["番茄炒蛋", "Tomato scrambled eggs", "fastfood", 86, 4.5, 5.5, 4.5, 200],
  ["青椒肉丝", "Pork with green pepper", "fastfood", 120, 8.0, 8.0, 4.0, 200],
  ["红烧肉", "Braised pork belly", "fastfood", 478, 9.0, 45.0, 6.0, 100],
  ["宫保鸡丁", "Kung Pao chicken", "fastfood", 160, 12.0, 9.0, 7.0, 200],
  ["水煮鱼", "Sichuan boiled fish", "fastfood", 140, 10.0, 10.0, 2.5, 250],
  ["麻辣烫", "Malatang", "fastfood", 110, 5.0, 6.0, 9.0, 500],
  ["方便面（油炸）", "Instant noodles (fried)", "fastfood", 473, 9.5, 21.1, 61.6, 100],
  ["速冻水饺", "Frozen dumplings", "fastfood", 220, 8.0, 9.0, 27.0, 200],
  ["煎饼果子", "Jianbing", "fastfood", 260, 8.0, 10.0, 34.0, 250],
  ["三明治", "Sandwich", "fastfood", 230, 10.0, 9.0, 27.0, 150],
  ["寿司", "Sushi", "fastfood", 150, 5.0, 2.0, 28.0, 200],
  ["蔬菜沙拉（无酱）", "Green salad (no dressing)", "fastfood", 20, 1.2, 0.2, 3.5, 200],
];

export const FOODS: FoodItem[] = ROWS.map(([name, nameEn, category, kcal, protein, fat, carbs, serving]) => ({
  name,
  nameEn,
  category,
  kcal,
  protein,
  fat,
  carbs,
  serving,
}));

function round1(value: number): number {
  // 加极小量修正 0.3 × 1.5 这类二进制浮点误差，再四舍五入到 1 位小数。
  return Math.round((value + 1e-9) * 10) / 10;
}

/** 按中英文名称或分类搜索食物；空查询返回全部。 */
export function searchFoods(query: string, category: FoodCategory | "all" = "all"): FoodItem[] {
  const q = query.trim().toLowerCase();
  return FOODS.filter((item) => {
    if (category !== "all" && item.category !== category) return false;
    if (!q) return true;
    return item.name.toLowerCase().includes(q) || item.nameEn.toLowerCase().includes(q);
  });
}

/** 计算指定克数的热量与三大营养素；克数需为 1–10000 的有限数，否则抛 "grams"。 */
export function nutritionFor(food: FoodItem, grams: number): FoodNutrition {
  if (!Number.isFinite(grams) || grams <= 0 || grams > 10000) throw new Error("grams");
  const factor = grams / 100;
  return {
    grams,
    kcal: round1(food.kcal * factor),
    protein: round1(food.protein * factor),
    fat: round1(food.fat * factor),
    carbs: round1(food.carbs * factor),
  };
}
