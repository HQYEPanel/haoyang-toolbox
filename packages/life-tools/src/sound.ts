/** 钢琴与节拍器的纯计算辅助（音高、按键映射、节拍间隔）；声音由组件用 WebAudio 合成。 */

export interface PianoKey {
  midi: number;
  name: string;
  black: boolean;
  kbd: string;
}

const NOTE_NAMES = ["C", "C#", "D", "D#", "E", "F", "F#", "G", "G#", "A", "A#", "B"];
const PIANO_KBD = [
  "z", "s", "x", "d", "c", "v", "g", "b", "h", "n", "j", "m",
  "q", "2", "w", "3", "e", "r", "5", "t", "6", "y", "7", "u", "i",
];

/** C4 起的 25 个琴键（两个八度 + 高音 C），含电脑键盘映射。 */
export const PIANO_KEYS: PianoKey[] = Array.from({ length: 25 }, (_, index) => {
  const midi = 60 + index;
  return {
    midi,
    name: `${NOTE_NAMES[midi % 12]}${Math.floor(midi / 12) - 1}`,
    black: [1, 3, 6, 8, 10].includes(midi % 12),
    kbd: PIANO_KBD[index] ?? "",
  };
});

/** MIDI 音高 → 频率（A4 = 69 = 440 Hz）。 */
export function midiToFreq(midi: number): number {
  return 440 * 2 ** ((midi - 69) / 12);
}

/** BPM 限制在 40–240，返回每拍毫秒数（最短 200ms）。 */
export function metronomeMs(bpm: number): number {
  const safe = Number.isFinite(bpm) ? Math.max(40, Math.min(240, bpm)) : 120;
  return Math.max(200, 60_000 / safe);
}
