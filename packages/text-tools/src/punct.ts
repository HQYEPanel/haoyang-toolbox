/** 中文标点与英文标点互转（引号按左右成对替换）。 */

const CN_TO_EN: [string, string][] = [
  ["……", "..."],
  ["——", "--"],
  ["“", '"'],
  ["”", '"'],
  ["‘", "'"],
  ["’", "'"],
  ["，", ","],
  ["。", "."],
  ["；", ";"],
  ["：", ":"],
  ["？", "?"],
  ["！", "!"],
  ["（", "("],
  ["）", ")"],
  ["【", "["],
  ["】", "]"],
  ["《", "<"],
  ["》", ">"],
  ["、", ","],
  ["　", " "],
];

/** 中文标点 → 英文标点。 */
export function punctToEnglish(input: string): string {
  let out = input;
  for (const [from, to] of CN_TO_EN) out = out.split(from).join(to);
  return out;
}

/** 英文标点 → 中文标点；直引号按奇偶成对替换为左右引号，... 与 -- 转为省略号与破折号。 */
export function punctToChinese(input: string): string {
  let out = "";
  let doubleLeft = true;
  let singleLeft = true;
  const normalized = input.replaceAll("...", "……").replaceAll("--", "——");
  for (const char of normalized) {
    if (char === '"') {
      out += doubleLeft ? "“" : "”";
      doubleLeft = !doubleLeft;
      continue;
    }
    if (char === "'") {
      out += singleLeft ? "‘" : "’";
      singleLeft = !singleLeft;
      continue;
    }
    if (char === "<" || char === ">") {
      out += char;
      continue;
    }
    const pair = CN_TO_EN.find(([, en]) => en.length === 1 && en === char && en !== " ");
    out += pair ? pair[0] : char;
  }
  return out;
}
