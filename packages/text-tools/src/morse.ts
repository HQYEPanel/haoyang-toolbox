/** 摩斯电码编解码（覆盖英文 A–Z、数字与常用标点）。 */

const LETTERS: Record<string, string> = {
  A: ".-",
  B: "-...",
  C: "-.-.",
  D: "-..",
  E: ".",
  F: "..-.",
  G: "--.",
  H: "....",
  I: "..",
  J: ".---",
  K: "-.-",
  L: ".-..",
  M: "--",
  N: "-.",
  O: "---",
  P: ".--.",
  Q: "--.-",
  R: ".-.",
  S: "...",
  T: "-",
  U: "..-",
  V: "...-",
  W: ".--",
  X: "-..-",
  Y: "-.--",
  Z: "--..",
  "0": "-----",
  "1": ".----",
  "2": "..---",
  "3": "...--",
  "4": "....-",
  "5": ".....",
  "6": "-....",
  "7": "--...",
  "8": "---..",
  "9": "----.",
  ".": ".-.-.-",
  ",": "--..--",
  "?": "..--..",
  "'": ".----.",
  "!": "-.-.--",
  "/": "-..-.",
  "(": "-.--.",
  ")": "-.--.-",
  "&": ".-...",
  ":": "---...",
  ";": "-.-.-.",
  "=": "-...-",
  "+": ".-.-.",
  "-": "-....-",
  _: "..--.-",
  '"': ".-..-.",
  $: "...-..-",
  "@": ".--.-.",
};

const FROM_MORSE = Object.fromEntries(Object.entries(LETTERS).map(([ch, code]) => [code, ch]));

/** 文本 → 摩斯电码：字母转大写逐字编码，单词内用空格、单词间用 ` / ` 分隔，多行保留。 */
export function encodeMorse(text: string): string {
  return text
    .toUpperCase()
    .split(/\r?\n/)
    .map((line) =>
      line
        .trim()
        .split(/\s+/)
        .filter(Boolean)
        .map((word) =>
          Array.from(word)
            .map((ch) => LETTERS[ch] ?? "")
            .filter(Boolean)
            .join(" "),
        )
        .filter(Boolean)
        .join(" / "),
    )
    .join("\n")
    .trim();
}

/** 摩斯电码 → 文本：` / ` 或 3 个以上空格分词，未知码点忽略。 */
export function decodeMorse(text: string): string {
  return text
    .trim()
    .split(/\r?\n/)
    .map((line) =>
      line
        .split(/\s+\/\s+|\s{3,}/)
        .map((word) =>
          word
            .trim()
            .split(/\s+/)
            .filter(Boolean)
            .map((code) => FROM_MORSE[code] ?? "")
            .join(""),
        )
        .join(" "),
    )
    .join("\n")
    .trim();
}
