/** ASCII 可打印字符与空格转全角，其余不变。 */
export function toFullWidth(input: string): string {
  return [...input]
    .map((char) => {
      const code = char.codePointAt(0) ?? 0;
      if (code === 0x20) return "\u3000";
      if (code >= 0x21 && code <= 0x7e) return String.fromCodePoint(code + 0xfee0);
      return char;
    })
    .join("");
}

/** 全角空格与全角 ASCII 区转回半角，其余不变。 */
export function toHalfWidth(input: string): string {
  return [...input]
    .map((char) => {
      const code = char.codePointAt(0) ?? 0;
      if (code === 0x3000) return " ";
      if (code >= 0xff01 && code <= 0xff5e) return String.fromCodePoint(code - 0xfee0);
      return char;
    })
    .join("");
}
