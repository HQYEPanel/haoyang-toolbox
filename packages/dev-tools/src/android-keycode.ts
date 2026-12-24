/** Android KeyEvent 按键码对照（纯数据与查询函数）。 */

export interface AndroidKeycode {
  code: number;
  name: string;
}

const LETTERS = "ABCDEFGHIJKLMNOPQRSTUVWXYZ";

const BASE: AndroidKeycode[] = [
  { code: 0, name: "KEYCODE_UNKNOWN" },
  { code: 3, name: "KEYCODE_HOME" },
  { code: 4, name: "KEYCODE_BACK" },
  { code: 5, name: "KEYCODE_CALL" },
  { code: 6, name: "KEYCODE_ENDCALL" },
  { code: 7, name: "KEYCODE_0" },
  { code: 8, name: "KEYCODE_1" },
  { code: 9, name: "KEYCODE_2" },
  { code: 10, name: "KEYCODE_3" },
  { code: 11, name: "KEYCODE_4" },
  { code: 12, name: "KEYCODE_5" },
  { code: 13, name: "KEYCODE_6" },
  { code: 14, name: "KEYCODE_7" },
  { code: 15, name: "KEYCODE_8" },
  { code: 16, name: "KEYCODE_9" },
  { code: 17, name: "KEYCODE_STAR" },
  { code: 18, name: "KEYCODE_POUND" },
  { code: 19, name: "KEYCODE_DPAD_UP" },
  { code: 20, name: "KEYCODE_DPAD_DOWN" },
  { code: 21, name: "KEYCODE_DPAD_LEFT" },
  { code: 22, name: "KEYCODE_DPAD_RIGHT" },
  { code: 23, name: "KEYCODE_DPAD_CENTER" },
  { code: 24, name: "KEYCODE_VOLUME_UP" },
  { code: 25, name: "KEYCODE_VOLUME_DOWN" },
  { code: 26, name: "KEYCODE_POWER" },
  { code: 27, name: "KEYCODE_CAMERA" },
  { code: 28, name: "KEYCODE_CLEAR" },
  { code: 55, name: "KEYCODE_COMMA" },
  { code: 56, name: "KEYCODE_PERIOD" },
  { code: 57, name: "KEYCODE_ALT_LEFT" },
  { code: 58, name: "KEYCODE_ALT_RIGHT" },
  { code: 59, name: "KEYCODE_SHIFT_LEFT" },
  { code: 60, name: "KEYCODE_SHIFT_RIGHT" },
  { code: 61, name: "KEYCODE_TAB" },
  { code: 62, name: "KEYCODE_SPACE" },
  { code: 63, name: "KEYCODE_SYM" },
  { code: 64, name: "KEYCODE_EXPLORER" },
  { code: 65, name: "KEYCODE_ENVELOPE" },
  { code: 66, name: "KEYCODE_ENTER" },
  { code: 67, name: "KEYCODE_DEL" },
  { code: 68, name: "KEYCODE_GRAVE" },
  { code: 69, name: "KEYCODE_MINUS" },
  { code: 70, name: "KEYCODE_EQUALS" },
  { code: 71, name: "KEYCODE_LEFT_BRACKET" },
  { code: 72, name: "KEYCODE_RIGHT_BRACKET" },
  { code: 73, name: "KEYCODE_BACKSLASH" },
  { code: 74, name: "KEYCODE_SEMICOLON" },
  { code: 75, name: "KEYCODE_APOSTROPHE" },
  { code: 76, name: "KEYCODE_SLASH" },
  { code: 77, name: "KEYCODE_AT" },
  { code: 78, name: "KEYCODE_NUM" },
  { code: 79, name: "KEYCODE_HEADSETHOOK" },
  { code: 80, name: "KEYCODE_FOCUS" },
  { code: 81, name: "KEYCODE_PLUS" },
  { code: 82, name: "KEYCODE_MENU" },
  { code: 83, name: "KEYCODE_NOTIFICATION" },
  { code: 84, name: "KEYCODE_SEARCH" },
  { code: 85, name: "KEYCODE_MEDIA_PLAY_PAUSE" },
  { code: 86, name: "KEYCODE_MEDIA_STOP" },
  { code: 87, name: "KEYCODE_MEDIA_NEXT" },
  { code: 88, name: "KEYCODE_MEDIA_PREVIOUS" },
  { code: 89, name: "KEYCODE_MEDIA_REWIND" },
  { code: 90, name: "KEYCODE_MEDIA_FAST_FORWARD" },
  { code: 91, name: "KEYCODE_MUTE" },
  { code: 92, name: "KEYCODE_PAGE_UP" },
  { code: 93, name: "KEYCODE_PAGE_DOWN" },
  { code: 111, name: "KEYCODE_ESCAPE" },
  { code: 112, name: "KEYCODE_FORWARD_DEL" },
  { code: 113, name: "KEYCODE_CTRL_LEFT" },
  { code: 114, name: "KEYCODE_CTRL_RIGHT" },
  { code: 115, name: "KEYCODE_CAPS_LOCK" },
  { code: 116, name: "KEYCODE_SCROLL_LOCK" },
  { code: 117, name: "KEYCODE_META_LEFT" },
  { code: 118, name: "KEYCODE_META_RIGHT" },
  { code: 120, name: "KEYCODE_SYSRQ" },
  { code: 122, name: "KEYCODE_MOVE_HOME" },
  { code: 123, name: "KEYCODE_MOVE_END" },
  { code: 124, name: "KEYCODE_INSERT" },
  { code: 131, name: "KEYCODE_F1" },
  { code: 132, name: "KEYCODE_F2" },
  { code: 133, name: "KEYCODE_F3" },
  { code: 134, name: "KEYCODE_F4" },
  { code: 135, name: "KEYCODE_F5" },
  { code: 136, name: "KEYCODE_F6" },
  { code: 137, name: "KEYCODE_F7" },
  { code: 138, name: "KEYCODE_F8" },
  { code: 139, name: "KEYCODE_F9" },
  { code: 140, name: "KEYCODE_F10" },
  { code: 141, name: "KEYCODE_F11" },
  { code: 142, name: "KEYCODE_F12" },
  { code: 143, name: "KEYCODE_NUM_LOCK" },
  { code: 144, name: "KEYCODE_NUMPAD_0" },
  { code: 145, name: "KEYCODE_NUMPAD_1" },
  { code: 146, name: "KEYCODE_NUMPAD_2" },
  { code: 147, name: "KEYCODE_NUMPAD_3" },
  { code: 148, name: "KEYCODE_NUMPAD_4" },
  { code: 149, name: "KEYCODE_NUMPAD_5" },
  { code: 150, name: "KEYCODE_NUMPAD_6" },
  { code: 151, name: "KEYCODE_NUMPAD_7" },
  { code: 152, name: "KEYCODE_NUMPAD_8" },
  { code: 153, name: "KEYCODE_NUMPAD_9" },
  { code: 154, name: "KEYCODE_NUMPAD_DIVIDE" },
  { code: 155, name: "KEYCODE_NUMPAD_MULTIPLY" },
  { code: 156, name: "KEYCODE_NUMPAD_SUBTRACT" },
  { code: 157, name: "KEYCODE_NUMPAD_ADD" },
  { code: 158, name: "KEYCODE_NUMPAD_DOT" },
  { code: 160, name: "KEYCODE_NUMPAD_ENTER" },
  { code: 161, name: "KEYCODE_NUMPAD_EQUALS" },
  { code: 162, name: "KEYCODE_NUMPAD_COMMA" },
  { code: 163, name: "KEYCODE_NUMPAD_LEFT_PAREN" },
  { code: 164, name: "KEYCODE_NUMPAD_RIGHT_PAREN" },
  { code: 187, name: "KEYCODE_APP_SWITCH" },
  { code: 188, name: "KEYCODE_BRIGHTNESS_DOWN" },
  { code: 189, name: "KEYCODE_BRIGHTNESS_UP" },
  { code: 195, name: "KEYCODE_VOICE_ASSIST" },
];

const LETTER_CODES: AndroidKeycode[] = [...LETTERS].map((ch, index) => ({
  code: 29 + index,
  name: `KEYCODE_${ch}`,
}));

export const ANDROID_KEYCODES: AndroidKeycode[] = [...BASE, ...LETTER_CODES].sort((a, b) => a.code - b.code);

/** 按名称（不区分大小写，可省略 KEYCODE_ 前缀）或数字码查找；未找到返回 null。 */
export function lookupKeycode(query: string): AndroidKeycode | null {
  const q = query.trim().toUpperCase();
  if (!q) return null;
  if (/^\d+$/.test(q)) return ANDROID_KEYCODES.find((item) => item.code === Number(q)) ?? null;
  const withPrefix = q.startsWith("KEYCODE_") ? q : `KEYCODE_${q}`;
  return ANDROID_KEYCODES.find((item) => item.name === withPrefix) ?? null;
}

/** 模糊搜索按键码（数字码包含或名称包含，忽略大小写）。 */
export function searchKeycodes(query: string): AndroidKeycode[] {
  const q = query.trim().toUpperCase();
  if (!q) return ANDROID_KEYCODES;
  return ANDROID_KEYCODES.filter((item) => String(item.code).includes(q) || item.name.includes(q));
}
