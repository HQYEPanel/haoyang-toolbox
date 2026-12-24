/** 化学元素周期表（纯数据 + 查询）：118 种元素的序号、符号、中英文名、相对原子质量、类别、周期与族。 */

export type ElementCategory =
  | "alkali"
  | "alkaline"
  | "transition"
  | "post"
  | "metalloid"
  | "nonmetal"
  | "halogen"
  | "noble"
  | "lanthanide"
  | "actinide";

export interface ElementInfo {
  number: number;
  symbol: string;
  /** 中文名 */
  name: string;
  nameEn: string;
  /** 相对原子质量（放射性元素取常见同位素质量数） */
  mass: number;
  category: ElementCategory;
  period: number;
  /** 族（1–18）；镧系 / 锕系为 0，单独排在下方两行 */
  group: number;
}

export const ELEMENT_CATEGORIES: ElementCategory[] = [
  "alkali",
  "alkaline",
  "transition",
  "post",
  "metalloid",
  "nonmetal",
  "halogen",
  "noble",
  "lanthanide",
  "actinide",
];

export const ELEMENTS: ElementInfo[] = [
  { number: 1, symbol: "H", name: "氢", nameEn: "Hydrogen", mass: 1.008, category: "nonmetal", period: 1, group: 1 },
  { number: 2, symbol: "He", name: "氦", nameEn: "Helium", mass: 4.0026, category: "noble", period: 1, group: 18 },
  { number: 3, symbol: "Li", name: "锂", nameEn: "Lithium", mass: 6.94, category: "alkali", period: 2, group: 1 },
  { number: 4, symbol: "Be", name: "铍", nameEn: "Beryllium", mass: 9.0122, category: "alkaline", period: 2, group: 2 },
  { number: 5, symbol: "B", name: "硼", nameEn: "Boron", mass: 10.81, category: "metalloid", period: 2, group: 13 },
  { number: 6, symbol: "C", name: "碳", nameEn: "Carbon", mass: 12.011, category: "nonmetal", period: 2, group: 14 },
  { number: 7, symbol: "N", name: "氮", nameEn: "Nitrogen", mass: 14.007, category: "nonmetal", period: 2, group: 15 },
  { number: 8, symbol: "O", name: "氧", nameEn: "Oxygen", mass: 15.999, category: "nonmetal", period: 2, group: 16 },
  { number: 9, symbol: "F", name: "氟", nameEn: "Fluorine", mass: 18.998, category: "halogen", period: 2, group: 17 },
  { number: 10, symbol: "Ne", name: "氖", nameEn: "Neon", mass: 20.18, category: "noble", period: 2, group: 18 },
  { number: 11, symbol: "Na", name: "钠", nameEn: "Sodium", mass: 22.99, category: "alkali", period: 3, group: 1 },
  { number: 12, symbol: "Mg", name: "镁", nameEn: "Magnesium", mass: 24.305, category: "alkaline", period: 3, group: 2 },
  { number: 13, symbol: "Al", name: "铝", nameEn: "Aluminium", mass: 26.982, category: "post", period: 3, group: 13 },
  { number: 14, symbol: "Si", name: "硅", nameEn: "Silicon", mass: 28.085, category: "metalloid", period: 3, group: 14 },
  { number: 15, symbol: "P", name: "磷", nameEn: "Phosphorus", mass: 30.974, category: "nonmetal", period: 3, group: 15 },
  { number: 16, symbol: "S", name: "硫", nameEn: "Sulfur", mass: 32.06, category: "nonmetal", period: 3, group: 16 },
  { number: 17, symbol: "Cl", name: "氯", nameEn: "Chlorine", mass: 35.45, category: "halogen", period: 3, group: 17 },
  { number: 18, symbol: "Ar", name: "氩", nameEn: "Argon", mass: 39.948, category: "noble", period: 3, group: 18 },
  { number: 19, symbol: "K", name: "钾", nameEn: "Potassium", mass: 39.098, category: "alkali", period: 4, group: 1 },
  { number: 20, symbol: "Ca", name: "钙", nameEn: "Calcium", mass: 40.078, category: "alkaline", period: 4, group: 2 },
  { number: 21, symbol: "Sc", name: "钪", nameEn: "Scandium", mass: 44.956, category: "transition", period: 4, group: 3 },
  { number: 22, symbol: "Ti", name: "钛", nameEn: "Titanium", mass: 47.867, category: "transition", period: 4, group: 4 },
  { number: 23, symbol: "V", name: "钒", nameEn: "Vanadium", mass: 50.942, category: "transition", period: 4, group: 5 },
  { number: 24, symbol: "Cr", name: "铬", nameEn: "Chromium", mass: 51.996, category: "transition", period: 4, group: 6 },
  { number: 25, symbol: "Mn", name: "锰", nameEn: "Manganese", mass: 54.938, category: "transition", period: 4, group: 7 },
  { number: 26, symbol: "Fe", name: "铁", nameEn: "Iron", mass: 55.845, category: "transition", period: 4, group: 8 },
  { number: 27, symbol: "Co", name: "钴", nameEn: "Cobalt", mass: 58.933, category: "transition", period: 4, group: 9 },
  { number: 28, symbol: "Ni", name: "镍", nameEn: "Nickel", mass: 58.693, category: "transition", period: 4, group: 10 },
  { number: 29, symbol: "Cu", name: "铜", nameEn: "Copper", mass: 63.546, category: "transition", period: 4, group: 11 },
  { number: 30, symbol: "Zn", name: "锌", nameEn: "Zinc", mass: 65.38, category: "transition", period: 4, group: 12 },
  { number: 31, symbol: "Ga", name: "镓", nameEn: "Gallium", mass: 69.723, category: "post", period: 4, group: 13 },
  { number: 32, symbol: "Ge", name: "锗", nameEn: "Germanium", mass: 72.63, category: "metalloid", period: 4, group: 14 },
  { number: 33, symbol: "As", name: "砷", nameEn: "Arsenic", mass: 74.922, category: "metalloid", period: 4, group: 15 },
  { number: 34, symbol: "Se", name: "硒", nameEn: "Selenium", mass: 78.971, category: "nonmetal", period: 4, group: 16 },
  { number: 35, symbol: "Br", name: "溴", nameEn: "Bromine", mass: 79.904, category: "halogen", period: 4, group: 17 },
  { number: 36, symbol: "Kr", name: "氪", nameEn: "Krypton", mass: 83.798, category: "noble", period: 4, group: 18 },
  { number: 37, symbol: "Rb", name: "铷", nameEn: "Rubidium", mass: 85.468, category: "alkali", period: 5, group: 1 },
  { number: 38, symbol: "Sr", name: "锶", nameEn: "Strontium", mass: 87.62, category: "alkaline", period: 5, group: 2 },
  { number: 39, symbol: "Y", name: "钇", nameEn: "Yttrium", mass: 88.906, category: "transition", period: 5, group: 3 },
  { number: 40, symbol: "Zr", name: "锆", nameEn: "Zirconium", mass: 91.224, category: "transition", period: 5, group: 4 },
  { number: 41, symbol: "Nb", name: "铌", nameEn: "Niobium", mass: 92.906, category: "transition", period: 5, group: 5 },
  { number: 42, symbol: "Mo", name: "钼", nameEn: "Molybdenum", mass: 95.95, category: "transition", period: 5, group: 6 },
  { number: 43, symbol: "Tc", name: "锝", nameEn: "Technetium", mass: 98, category: "transition", period: 5, group: 7 },
  { number: 44, symbol: "Ru", name: "钌", nameEn: "Ruthenium", mass: 101.07, category: "transition", period: 5, group: 8 },
  { number: 45, symbol: "Rh", name: "铑", nameEn: "Rhodium", mass: 102.91, category: "transition", period: 5, group: 9 },
  { number: 46, symbol: "Pd", name: "钯", nameEn: "Palladium", mass: 106.42, category: "transition", period: 5, group: 10 },
  { number: 47, symbol: "Ag", name: "银", nameEn: "Silver", mass: 107.87, category: "transition", period: 5, group: 11 },
  { number: 48, symbol: "Cd", name: "镉", nameEn: "Cadmium", mass: 112.41, category: "transition", period: 5, group: 12 },
  { number: 49, symbol: "In", name: "铟", nameEn: "Indium", mass: 114.82, category: "post", period: 5, group: 13 },
  { number: 50, symbol: "Sn", name: "锡", nameEn: "Tin", mass: 118.71, category: "post", period: 5, group: 14 },
  { number: 51, symbol: "Sb", name: "锑", nameEn: "Antimony", mass: 121.76, category: "metalloid", period: 5, group: 15 },
  { number: 52, symbol: "Te", name: "碲", nameEn: "Tellurium", mass: 127.6, category: "metalloid", period: 5, group: 16 },
  { number: 53, symbol: "I", name: "碘", nameEn: "Iodine", mass: 126.9, category: "halogen", period: 5, group: 17 },
  { number: 54, symbol: "Xe", name: "氙", nameEn: "Xenon", mass: 131.29, category: "noble", period: 5, group: 18 },
  { number: 55, symbol: "Cs", name: "铯", nameEn: "Caesium", mass: 132.91, category: "alkali", period: 6, group: 1 },
  { number: 56, symbol: "Ba", name: "钡", nameEn: "Barium", mass: 137.33, category: "alkaline", period: 6, group: 2 },
  { number: 57, symbol: "La", name: "镧", nameEn: "Lanthanum", mass: 138.91, category: "lanthanide", period: 6, group: 0 },
  { number: 58, symbol: "Ce", name: "铈", nameEn: "Cerium", mass: 140.12, category: "lanthanide", period: 6, group: 0 },
  { number: 59, symbol: "Pr", name: "镨", nameEn: "Praseodymium", mass: 140.91, category: "lanthanide", period: 6, group: 0 },
  { number: 60, symbol: "Nd", name: "钕", nameEn: "Neodymium", mass: 144.24, category: "lanthanide", period: 6, group: 0 },
  { number: 61, symbol: "Pm", name: "钷", nameEn: "Promethium", mass: 145, category: "lanthanide", period: 6, group: 0 },
  { number: 62, symbol: "Sm", name: "钐", nameEn: "Samarium", mass: 150.36, category: "lanthanide", period: 6, group: 0 },
  { number: 63, symbol: "Eu", name: "铕", nameEn: "Europium", mass: 151.96, category: "lanthanide", period: 6, group: 0 },
  { number: 64, symbol: "Gd", name: "钆", nameEn: "Gadolinium", mass: 157.25, category: "lanthanide", period: 6, group: 0 },
  { number: 65, symbol: "Tb", name: "铽", nameEn: "Terbium", mass: 158.93, category: "lanthanide", period: 6, group: 0 },
  { number: 66, symbol: "Dy", name: "镝", nameEn: "Dysprosium", mass: 162.5, category: "lanthanide", period: 6, group: 0 },
  { number: 67, symbol: "Ho", name: "钬", nameEn: "Holmium", mass: 164.93, category: "lanthanide", period: 6, group: 0 },
  { number: 68, symbol: "Er", name: "铒", nameEn: "Erbium", mass: 167.26, category: "lanthanide", period: 6, group: 0 },
  { number: 69, symbol: "Tm", name: "铥", nameEn: "Thulium", mass: 168.93, category: "lanthanide", period: 6, group: 0 },
  { number: 70, symbol: "Yb", name: "镱", nameEn: "Ytterbium", mass: 173.05, category: "lanthanide", period: 6, group: 0 },
  { number: 71, symbol: "Lu", name: "镥", nameEn: "Lutetium", mass: 174.97, category: "lanthanide", period: 6, group: 0 },
  { number: 72, symbol: "Hf", name: "铪", nameEn: "Hafnium", mass: 178.49, category: "transition", period: 6, group: 4 },
  { number: 73, symbol: "Ta", name: "钽", nameEn: "Tantalum", mass: 180.95, category: "transition", period: 6, group: 5 },
  { number: 74, symbol: "W", name: "钨", nameEn: "Tungsten", mass: 183.84, category: "transition", period: 6, group: 6 },
  { number: 75, symbol: "Re", name: "铼", nameEn: "Rhenium", mass: 186.21, category: "transition", period: 6, group: 7 },
  { number: 76, symbol: "Os", name: "锇", nameEn: "Osmium", mass: 190.23, category: "transition", period: 6, group: 8 },
  { number: 77, symbol: "Ir", name: "铱", nameEn: "Iridium", mass: 192.22, category: "transition", period: 6, group: 9 },
  { number: 78, symbol: "Pt", name: "铂", nameEn: "Platinum", mass: 195.08, category: "transition", period: 6, group: 10 },
  { number: 79, symbol: "Au", name: "金", nameEn: "Gold", mass: 196.97, category: "transition", period: 6, group: 11 },
  { number: 80, symbol: "Hg", name: "汞", nameEn: "Mercury", mass: 200.59, category: "transition", period: 6, group: 12 },
  { number: 81, symbol: "Tl", name: "铊", nameEn: "Thallium", mass: 204.38, category: "post", period: 6, group: 13 },
  { number: 82, symbol: "Pb", name: "铅", nameEn: "Lead", mass: 207.2, category: "post", period: 6, group: 14 },
  { number: 83, symbol: "Bi", name: "铋", nameEn: "Bismuth", mass: 208.98, category: "post", period: 6, group: 15 },
  { number: 84, symbol: "Po", name: "钋", nameEn: "Polonium", mass: 209, category: "post", period: 6, group: 16 },
  { number: 85, symbol: "At", name: "砹", nameEn: "Astatine", mass: 210, category: "halogen", period: 6, group: 17 },
  { number: 86, symbol: "Rn", name: "氡", nameEn: "Radon", mass: 222, category: "noble", period: 6, group: 18 },
  { number: 87, symbol: "Fr", name: "钫", nameEn: "Francium", mass: 223, category: "alkali", period: 7, group: 1 },
  { number: 88, symbol: "Ra", name: "镭", nameEn: "Radium", mass: 226, category: "alkaline", period: 7, group: 2 },
  { number: 89, symbol: "Ac", name: "锕", nameEn: "Actinium", mass: 227, category: "actinide", period: 7, group: 0 },
  { number: 90, symbol: "Th", name: "钍", nameEn: "Thorium", mass: 232.04, category: "actinide", period: 7, group: 0 },
  { number: 91, symbol: "Pa", name: "镤", nameEn: "Protactinium", mass: 231.04, category: "actinide", period: 7, group: 0 },
  { number: 92, symbol: "U", name: "铀", nameEn: "Uranium", mass: 238.03, category: "actinide", period: 7, group: 0 },
  { number: 93, symbol: "Np", name: "镎", nameEn: "Neptunium", mass: 237, category: "actinide", period: 7, group: 0 },
  { number: 94, symbol: "Pu", name: "钚", nameEn: "Plutonium", mass: 244, category: "actinide", period: 7, group: 0 },
  { number: 95, symbol: "Am", name: "镅", nameEn: "Americium", mass: 243, category: "actinide", period: 7, group: 0 },
  { number: 96, symbol: "Cm", name: "锔", nameEn: "Curium", mass: 247, category: "actinide", period: 7, group: 0 },
  { number: 97, symbol: "Bk", name: "锫", nameEn: "Berkelium", mass: 247, category: "actinide", period: 7, group: 0 },
  { number: 98, symbol: "Cf", name: "锎", nameEn: "Californium", mass: 251, category: "actinide", period: 7, group: 0 },
  { number: 99, symbol: "Es", name: "锿", nameEn: "Einsteinium", mass: 252, category: "actinide", period: 7, group: 0 },
  { number: 100, symbol: "Fm", name: "镄", nameEn: "Fermium", mass: 257, category: "actinide", period: 7, group: 0 },
  { number: 101, symbol: "Md", name: "钔", nameEn: "Mendelevium", mass: 258, category: "actinide", period: 7, group: 0 },
  { number: 102, symbol: "No", name: "锘", nameEn: "Nobelium", mass: 259, category: "actinide", period: 7, group: 0 },
  { number: 103, symbol: "Lr", name: "铹", nameEn: "Lawrencium", mass: 266, category: "actinide", period: 7, group: 0 },
  { number: 104, symbol: "Rf", name: "𬬻", nameEn: "Rutherfordium", mass: 267, category: "transition", period: 7, group: 4 },
  { number: 105, symbol: "Db", name: "𬭊", nameEn: "Dubnium", mass: 268, category: "transition", period: 7, group: 5 },
  { number: 106, symbol: "Sg", name: "𬭳", nameEn: "Seaborgium", mass: 269, category: "transition", period: 7, group: 6 },
  { number: 107, symbol: "Bh", name: "𬭛", nameEn: "Bohrium", mass: 270, category: "transition", period: 7, group: 7 },
  { number: 108, symbol: "Hs", name: "𬭶", nameEn: "Hassium", mass: 269, category: "transition", period: 7, group: 8 },
  { number: 109, symbol: "Mt", name: "鿏", nameEn: "Meitnerium", mass: 278, category: "transition", period: 7, group: 9 },
  { number: 110, symbol: "Ds", name: "𫟼", nameEn: "Darmstadtium", mass: 281, category: "transition", period: 7, group: 10 },
  { number: 111, symbol: "Rg", name: "𬬭", nameEn: "Roentgenium", mass: 282, category: "transition", period: 7, group: 11 },
  { number: 112, symbol: "Cn", name: "鿔", nameEn: "Copernicium", mass: 285, category: "transition", period: 7, group: 12 },
  { number: 113, symbol: "Nh", name: "鿭", nameEn: "Nihonium", mass: 286, category: "post", period: 7, group: 13 },
  { number: 114, symbol: "Fl", name: "𫓧", nameEn: "Flerovium", mass: 289, category: "post", period: 7, group: 14 },
  { number: 115, symbol: "Mc", name: "镆", nameEn: "Moscovium", mass: 290, category: "post", period: 7, group: 15 },
  { number: 116, symbol: "Lv", name: "𫟷", nameEn: "Livermorium", mass: 293, category: "post", period: 7, group: 16 },
  { number: 117, symbol: "Ts", name: "鿬", nameEn: "Tennessine", mass: 294, category: "halogen", period: 7, group: 17 },
  { number: 118, symbol: "Og", name: "鿫", nameEn: "Oganesson", mass: 294, category: "noble", period: 7, group: 18 },
];

/** 按序号 / 符号 / 中英文名模糊查询；空查询返回全部。 */
export function searchElements(query: string, category: ElementCategory | "all" = "all"): ElementInfo[] {
  const q = query.trim().toLowerCase();
  return ELEMENTS.filter((item) => {
    if (category !== "all" && item.category !== category) return false;
    if (!q) return true;
    return (
      item.symbol.toLowerCase() === q ||
      item.symbol.toLowerCase().startsWith(q) ||
      item.name.includes(q) ||
      item.nameEn.toLowerCase().includes(q) ||
      String(item.number) === q
    );
  });
}

/** 主表（18 列）的元素：period 1–7，不含镧系与锕系（它们单独排在下方两行）。 */
export function mainTableElements(): ElementInfo[] {
  return ELEMENTS.filter((item) => item.group > 0);
}

export function lanthanides(): ElementInfo[] {
  return ELEMENTS.filter((item) => item.category === "lanthanide");
}

export function actinides(): ElementInfo[] {
  return ELEMENTS.filter((item) => item.category === "actinide");
}

/** 校验数据完整性的辅助：返回重复的序号或符号列表（正常应为空数组）。 */
export function findElementConflicts(): string[] {
  const seen = new Set<string>();
  const conflicts: string[] = [];
  for (const item of ELEMENTS) {
    const symbolKey = `symbol:${item.symbol}`;
    if (seen.has(symbolKey)) conflicts.push(symbolKey);
    seen.add(symbolKey);
    if (seen.has(`number:${item.number}`)) conflicts.push(`number:${item.number}`);
    seen.add(`number:${item.number}`);
  }
  return conflicts;
}
