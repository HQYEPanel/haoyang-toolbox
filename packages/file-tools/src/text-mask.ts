/** Privacy masking for Chinese PII patterns. Pure function, no DOM. */

export type MaskTypes = {
  /** 18/15 位身份证（含末位 X）→ 保留前 3 后 4 */
  idcard: boolean;
  /** 13-19 位银行卡号 → 保留前 4 后 4 */
  bankcard: boolean;
  /** 1[3-9] 开头的 11 位手机号 → 保留前 3 后 4 */
  phone: boolean;
  /** 邮箱 → 保留开头 1-2 位与域名 */
  email: boolean;
};

export const DEFAULT_MASK_TYPES: MaskTypes = {
  idcard: true,
  bankcard: true,
  phone: true,
  email: true,
};

function maskDigitRun(run: string, types: MaskTypes): string {
  const match = /^(\d+)([Xx]?)$/.exec(run);
  if (!match) return run;
  const digits = match[1];
  const suffix = match[2];

  // 18 位身份证（末位可能是 X）必须先于银行卡判断。
  if (types.idcard && suffix && digits.length === 17) {
    return `${digits.slice(0, 3)}${"*".repeat(11)}${digits.slice(-3)}${suffix}`;
  }
  if (types.idcard && !suffix && digits.length === 18) {
    return `${digits.slice(0, 3)}${"*".repeat(11)}${digits.slice(-4)}`;
  }
  if (types.idcard && !suffix && digits.length === 15) {
    return `${digits.slice(0, 3)}${"*".repeat(8)}${digits.slice(-4)}`;
  }
  if (types.bankcard && !suffix && digits.length >= 13 && digits.length <= 19) {
    return `${digits.slice(0, 4)}${"*".repeat(digits.length - 8)}${digits.slice(-4)}`;
  }
  if (types.phone && !suffix && digits.length === 11 && /^1[3-9]/.test(digits)) {
    return `${digits.slice(0, 3)}****${digits.slice(-4)}`;
  }
  return run;
}

/**
 * 按类型脱敏。数字串统一走一遍 run 分类（身份证 → 银行卡 → 手机号），
 * 避免多重正则互相吞掉长短串；邮箱单独处理，先于数字串执行。
 */
export function maskText(input: string, types: MaskTypes): string {
  let text = input;
  if (types.email) {
    text = text.replace(
      /(^|[^\w.+-])([\w.+-]{1,2})[\w.+-]*@([\w-]+(?:\.[\w-]+)+)/g,
      (_match, pre: string, head: string, domain: string) => `${pre}${head}***@${domain}`,
    );
  }
  if (types.idcard || types.bankcard || types.phone) {
    // 只扫描“完整数字串”（\d+ 保证不截断长号码），分类交给 maskDigitRun。
    text = text.replace(/\d+[Xx]?/g, (run) =>
      run.length >= 6 && run.length <= 20 ? maskDigitRun(run, types) : run,
    );
  }
  return text;
}
