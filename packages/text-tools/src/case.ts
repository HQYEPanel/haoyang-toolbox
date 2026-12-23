/** 文本大小写转换（整段）与命名风格转换。 */

export type TextCaseMode = "upper" | "lower" | "title" | "sentence" | "invert";

/** 整段文字的大小写转换；title 为每个单词首字母大写，sentence 为句首大写。 */
export function changeTextCase(text: string, mode: TextCaseMode): string {
  if (mode === "upper") return text.toLocaleUpperCase();
  if (mode === "lower") return text.toLocaleLowerCase();
  if (mode === "invert") {
    return [...text]
      .map((ch) => {
        const up = ch.toLocaleUpperCase();
        const lo = ch.toLocaleLowerCase();
        if (up === lo) return ch;
        return ch === up ? lo : up;
      })
      .join("");
  }
  if (mode === "title") {
    return text.replace(/[^\s]+/g, (word) => {
      const chars = [...word];
      if (!chars.length) return word;
      return chars[0].toLocaleUpperCase() + chars.slice(1).join("").toLocaleLowerCase();
    });
  }
  return text
    .toLocaleLowerCase()
    .replace(/(^|[.!?。！？]\s*)(\S)/g, (_, lead: string, ch: string) => lead + ch.toLocaleUpperCase());
}

export type CaseStyle = "camel" | "pascal" | "snake" | "kebab" | "constant" | "title" | "lower" | "upper";

/** 把输入拆成小写单词：按 camelCase 边界、下划线、连字符与空白切分。 */
function splitWords(input: string): string[] {
  return input
    .replace(/([a-z0-9])([A-Z])/g, "$1 $2")
    .replace(/[_\-\s]+/g, " ")
    .trim()
    .split(" ")
    .filter(Boolean)
    .map((part) => part.toLowerCase());
}

/** 驼峰 / 下划线 / 短横线等命名风格互转。 */
export function convertCase(input: string, style: CaseStyle): string {
  const parts = splitWords(input);
  if (parts.length === 0) return "";
  if (style === "lower") return parts.join(" ");
  if (style === "upper") return parts.join(" ").toUpperCase();
  if (style === "snake") return parts.join("_");
  if (style === "kebab") return parts.join("-");
  if (style === "constant") return parts.join("_").toUpperCase();
  if (style === "title") return parts.map((part) => part.slice(0, 1).toUpperCase() + part.slice(1)).join(" ");
  if (style === "pascal") return parts.map((part) => part.slice(0, 1).toUpperCase() + part.slice(1)).join("");
  return parts[0] + parts.slice(1).map((part) => part.slice(0, 1).toUpperCase() + part.slice(1)).join("");
}
