/** 增值税发票代码 / 号码位数格式校验（不查真伪）。 */

/** Local VAT invoice code/number format checks only — not authenticity. */

export type FapiaoKind =
  | "paperCode10"
  | "paperCode12"
  | "eInvoiceCode12"
  | "fullyDigital20"
  | "numberOnly8"
  | "unknown";

export type FapiaoFieldResult = {
  field: "code" | "number" | "combined";
  value: string;
  ok: boolean;
  kind: FapiaoKind;
  detailKey: string;
};

export type FapiaoResult = {
  ok: boolean;
  fields: FapiaoFieldResult[];
  summaryKey: string;
};

function digitsOnly(raw: string) {
  return raw.trim().replace(/\s+/g, "").replace(/[^0-9]/g, "");
}

function checkCode(code: string): FapiaoFieldResult {
  const value = digitsOnly(code);
  if (!value) {
    return { field: "code", value, ok: false, kind: "unknown", detailKey: "emptyCode" };
  }
  if (/^\d{10}$/.test(value)) {
    return { field: "code", value, ok: true, kind: "paperCode10", detailKey: "paperCode10" };
  }
  if (/^\d{12}$/.test(value)) {
    // 12-digit codes used by paper VAT invoices and e-ordinary invoices
    return { field: "code", value, ok: true, kind: "paperCode12", detailKey: "code12" };
  }
  return { field: "code", value, ok: false, kind: "unknown", detailKey: "badCode" };
}

function checkNumber(num: string, hasCode: boolean): FapiaoFieldResult {
  const value = digitsOnly(num);
  if (!value) {
    return { field: "number", value, ok: false, kind: "unknown", detailKey: "emptyNumber" };
  }
  if (/^\d{20}$/.test(value)) {
    return { field: "number", value, ok: true, kind: "fullyDigital20", detailKey: "fullyDigital20" };
  }
  if (/^\d{8}$/.test(value)) {
    return {
      field: "number",
      value,
      ok: true,
      kind: hasCode ? "numberOnly8" : "numberOnly8",
      detailKey: "number8",
    };
  }
  return { field: "number", value, ok: false, kind: "unknown", detailKey: "badNumber" };
}

/**
 * Validate invoice 代码 / 号码.
 * - Paper / e-ordinary: code 10 or 12 digits + number 8 digits
 * - Fully digital (数电发票): 20-digit number, no code
 */
export function validateFapiao(codeRaw: string, numberRaw: string): FapiaoResult {
  const codeDigits = digitsOnly(codeRaw);
  const numberDigits = digitsOnly(numberRaw);

  // Single paste of 20-digit fully-digital number into either box
  if (!codeDigits && /^\d{20}$/.test(numberDigits)) {
    const field = checkNumber(numberDigits, false);
    return { ok: true, fields: [field], summaryKey: "okDigital" };
  }
  if (!numberDigits && /^\d{20}$/.test(codeDigits)) {
    const field: FapiaoFieldResult = {
      field: "combined",
      value: codeDigits,
      ok: true,
      kind: "fullyDigital20",
      detailKey: "fullyDigital20",
    };
    return { ok: true, fields: [field], summaryKey: "okDigital" };
  }

  const fields: FapiaoFieldResult[] = [];
  if (codeDigits) fields.push(checkCode(codeDigits));
  if (numberDigits) fields.push(checkNumber(numberDigits, Boolean(codeDigits)));

  if (!fields.length) {
    return {
      ok: false,
      fields: [{ field: "combined", value: "", ok: false, kind: "unknown", detailKey: "empty" }],
      summaryKey: "empty",
    };
  }

  const codeOk = !codeDigits || fields.some((f) => f.field === "code" && f.ok);
  const numOk = !numberDigits || fields.some((f) => (f.field === "number" || f.field === "combined") && f.ok);

  if (codeDigits && numberDigits) {
    const c = fields.find((f) => f.field === "code");
    const n = fields.find((f) => f.field === "number");
    const pairOk =
      Boolean(c?.ok) &&
      Boolean(n?.ok) &&
      n?.kind !== "fullyDigital20" &&
      (c?.kind === "paperCode10" || c?.kind === "paperCode12" || c?.kind === "eInvoiceCode12");
    return {
      ok: pairOk,
      fields,
      summaryKey: pairOk ? "okPaper" : "mismatch",
    };
  }

  if (numberDigits && !codeDigits && /^\d{8}$/.test(numberDigits)) {
    return { ok: false, fields, summaryKey: "needCode" };
  }

  const ok = codeOk && numOk && fields.every((f) => f.ok);
  return { ok, fields, summaryKey: ok ? "okPartial" : "bad" };
}
