/**
 * 硬盘整数分区计算（纯函数）。
 * - FAT32：MB = (G - 1) × 4 + 1024 × G（常用经验公式）
 * - NTFS：按每柱面 255 磁头 × 63 扇区 × 512 字节对齐，柱面数向上取整后再换算为 MB 向上取整
 */

export type PartitionFs = "ntfs" | "fat32";

export interface PartitionResult {
  gb: number;
  ntfs: number;
  fat32: number;
  /** NTFS 计算得到的柱面数 */
  cylinders: number;
  /** NTFS 实际字节数 */
  bytes: number;
}

const BYTES_PER_CYLINDER = 512 * 255 * 63;
const MIB = 1024 * 1024;
const MAX_GB = 10_485_760;

/** 计算整数分区大小（MB）；gb 必须为 1 ≤ gb ≤ 10485760 的整数，否则抛 "invalid"。 */
export function calcPartition(gb: number): PartitionResult {
  if (!Number.isSafeInteger(gb) || gb < 1 || gb > MAX_GB) throw new Error("invalid");
  const targetMiB = gb * 1024;
  const cylinders = Math.ceil((targetMiB * MIB) / BYTES_PER_CYLINDER - 1e-9);
  const bytes = cylinders * BYTES_PER_CYLINDER;
  const ntfs = Math.ceil(bytes / MIB);
  // 经验公式仅对整数 GB 成立；gb < 1 时会产生负数，已在入口拒绝。
  const fat32 = (gb - 1) * 4 + 1024 * gb;
  return { gb, ntfs, fat32, cylinders, bytes };
}
