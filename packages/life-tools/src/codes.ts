/** 号码与单号格式校验：手机号段、EAN/UPC、IMEI、旅行证件、发票号码（均只做公开格式规则，不联网验真）。 */

/* ---------- 手机号段 ---------- */

export type CarrierName = "mobile" | "unicom" | "telecom" | "broadcast" | "virtual" | "unknown";

const PREFIX: Record<string, CarrierName> = {
  "134": "mobile",
  "135": "mobile",
  "136": "mobile",
  "137": "mobile",
  "138": "mobile",
  "139": "mobile",
  "144": "mobile",
  "147": "mobile",
  "148": "mobile",
  "150": "mobile",
  "151": "mobile",
  "152": "mobile",
  "157": "mobile",
  "158": "mobile",
  "159": "mobile",
  "172": "mobile",
  "178": "mobile",
  "182": "mobile",
  "183": "mobile",
  "184": "mobile",
  "187": "mobile",
  "188": "mobile",
  "195": "mobile",
  "197": "mobile",
  "198": "mobile",
  "130": "unicom",
  "131": "unicom",
  "132": "unicom",
  "145": "unicom",
  "146": "unicom",
  "155": "unicom",
  "156": "unicom",
  "166": "unicom",
  "175": "unicom",
  "176": "unicom",
  "185": "unicom",
  "186": "unicom",
  "196": "unicom",
  "133": "telecom",
  "149": "telecom",
  "153": "telecom",
  "173": "telecom",
  "174": "telecom",
  "177": "telecom",
  "180": "telecom",
  "181": "telecom",
  "189": "telecom",
  "190": "telecom",
  "191": "telecom",
  "193": "telecom",
  "199": "telecom",
  "192": "broadcast",
  "162": "virtual",
  "165": "virtual",
  "167": "virtual",
  "170": "virtual",
  "171": "virtual",
};

export function parsePhone(raw: string) {
  let number = raw.replace(/\D/g, "");
  if (number.length === 15 && number.startsWith("0086")) number = number.slice(4);
  if (number.length === 13 && number.startsWith("86")) number = number.slice(2);
  if (!/^1\d{10}$/.test(number)) {
    return { valid: false, number, carrier: "unknown" as CarrierName, prefix: "" };
  }
  const prefix = number.slice(0, 3);
  return {
    valid: true,
    number,
    carrier: PREFIX[prefix] ?? "unknown",
    prefix,
  };
}

/* ---------- EAN / UPC 条码 ---------- */

function barcodeCheck(body: string) {
  let sum = 0;
  for (let i = 0; i < body.length; i += 1) {
    const weight = (body.length - 1 - i) % 2 === 0 ? 3 : 1;
    sum += Number(body[i]) * weight;
  }
  return String((10 - (sum % 10)) % 10);
}

export function checkEan(raw: string) {
  const compact = raw.replace(/[\s-]/g, "");
  if (/^\d{8}$/.test(compact)) {
    const check = barcodeCheck(compact.slice(0, 7));
    return { kind: "ean8" as const, compact, valid: compact[7] === check, check };
  }
  if (/^\d{12}$/.test(compact)) {
    const check = barcodeCheck(compact.slice(0, 11));
    return { kind: "upc" as const, compact, valid: compact[11] === check, check };
  }
  if (/^\d{13}$/.test(compact)) {
    const check = barcodeCheck(compact.slice(0, 12));
    return { kind: "ean13" as const, compact, valid: compact[12] === check, check };
  }
  throw new Error("invalid");
}

/* ---------- IMEI ---------- */

function luhnDigit(body: string) {
  let sum = 0;
  for (let i = 0; i < body.length; i += 1) {
    let n = Number(body[body.length - 1 - i]);
    if (i % 2 === 0) {
      n *= 2;
      if (n > 9) n -= 9;
    }
    sum += n;
  }
  return String((10 - (sum % 10)) % 10);
}

export function checkImei(raw: string) {
  const compact = raw.replace(/[\s-]/g, "");
  if (!/^\d{15}$/.test(compact)) throw new Error("invalid");
  const check = luhnDigit(compact.slice(0, 14));
  return { compact, valid: compact[14] === check, check, tac: compact.slice(0, 8) };
}

