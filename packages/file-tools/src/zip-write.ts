/**
 * 极简 ZIP 写入器（仅 STORE 存储模式，不做压缩），用于把批量改名后的文件原样打包下载。
 * 不依赖第三方库：本地文件头 + 中央目录 + EOCD，文件名按 UTF-8 写入（通用标志位 0x0800）。
 */

const encoder = new TextEncoder();

const CRC_TABLE = (() => {
  const table = new Uint32Array(256);
  for (let i = 0; i < 256; i += 1) {
    let c = i;
    for (let k = 0; k < 8; k += 1) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    table[i] = c >>> 0;
  }
  return table;
})();

/** 标准 IEEE 802.3 CRC-32（ZIP 使用） */
export function crc32(data: Uint8Array): number {
  let crc = 0xffffffff;
  for (let i = 0; i < data.length; i += 1) {
    crc = CRC_TABLE[(crc ^ data[i]) & 0xff] ^ (crc >>> 8);
  }
  return (crc ^ 0xffffffff) >>> 0;
}

export interface ZipEntry {
  /** 压缩包内路径（使用 / 分隔，无需前导斜杠） */
  name: string;
  data: Uint8Array;
}

function dosDateTime(date: Date): { time: number; date: number } {
  const year = Math.min(2107, Math.max(1980, date.getFullYear()));
  return {
    time: (date.getHours() << 11) | (date.getMinutes() << 5) | Math.floor(date.getSeconds() / 2),
    date: ((year - 1980) << 9) | ((date.getMonth() + 1) << 5) | date.getDate(),
  };
}

/** 把若干条目打包为 STORE 模式的 ZIP 字节；超出 4 GB 或 65535 项时抛错 */
export function zipStore(entries: ZipEntry[], mtime: Date = new Date()): Uint8Array<ArrayBuffer> {
  if (entries.length > 0xffff) throw new Error("zip-entries");
  const { time, date } = dosDateTime(mtime);

  const prepared = entries.map((entry) => {
    const name = encoder.encode(entry.name.replace(/\\/g, "/").replace(/^\/+/, ""));
    if (name.length === 0 || name.length > 0xffff) throw new Error("zip-name");
    if (entry.data.length > 0xfffffffe) throw new Error("zip-size");
    return { name, data: entry.data, crc: crc32(entry.data), offset: 0 };
  });

  let localSize = 0;
  let centralSize = 0;
  for (const item of prepared) {
    localSize += 30 + item.name.length + item.data.length;
    centralSize += 46 + item.name.length;
  }
  const total = localSize + centralSize + 22;
  if (total > 0xffffffff) throw new Error("zip-size");

  const out = new Uint8Array(total);
  const view = new DataView(out.buffer);
  let pos = 0;
  let offset = 0;

  for (const item of prepared) {
    item.offset = offset;
    view.setUint32(pos, 0x04034b50, true);
    view.setUint16(pos + 4, 20, true);
    view.setUint16(pos + 6, 0x0800, true);
    view.setUint16(pos + 8, 0, true);
    view.setUint16(pos + 10, time, true);
    view.setUint16(pos + 12, date, true);
    view.setUint32(pos + 14, item.crc, true);
    view.setUint32(pos + 18, item.data.length, true);
    view.setUint32(pos + 22, item.data.length, true);
    view.setUint16(pos + 26, item.name.length, true);
    view.setUint16(pos + 28, 0, true);
    pos += 30;
    out.set(item.name, pos);
    pos += item.name.length;
    out.set(item.data, pos);
    pos += item.data.length;
    offset += 30 + item.name.length + item.data.length;
  }

  const centralStart = pos;
  for (const item of prepared) {
    view.setUint32(pos, 0x02014b50, true);
    view.setUint16(pos + 4, 20, true);
    view.setUint16(pos + 6, 20, true);
    view.setUint16(pos + 8, 0x0800, true);
    view.setUint16(pos + 10, 0, true);
    view.setUint16(pos + 12, time, true);
    view.setUint16(pos + 14, date, true);
    view.setUint32(pos + 16, item.crc, true);
    view.setUint32(pos + 20, item.data.length, true);
    view.setUint32(pos + 24, item.data.length, true);
    view.setUint16(pos + 28, item.name.length, true);
    view.setUint16(pos + 30, 0, true);
    view.setUint16(pos + 32, 0, true);
    view.setUint16(pos + 34, 0, true);
    view.setUint16(pos + 36, 0, true);
    view.setUint32(pos + 38, 0, true);
    view.setUint32(pos + 42, item.offset, true);
    pos += 46;
    out.set(item.name, pos);
    pos += item.name.length;
  }

  view.setUint32(pos, 0x06054b50, true);
  view.setUint16(pos + 4, 0, true);
  view.setUint16(pos + 6, 0, true);
  view.setUint16(pos + 8, prepared.length, true);
  view.setUint16(pos + 10, prepared.length, true);
  view.setUint32(pos + 12, pos - centralStart, true);
  view.setUint32(pos + 16, centralStart, true);
  view.setUint16(pos + 20, 0, true);
  return out;
}
