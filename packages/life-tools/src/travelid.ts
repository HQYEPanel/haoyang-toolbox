/** 旅行证件号码格式识别（护照、往来港澳通行证、台胞证、往来台湾通行证），不核验真伪。 */

export type TravelIdKind = "passport" | "hkmo" | "twCompatriot" | "twPermit";

export type TravelIdResult = {
  number: string;
  kind: TravelIdKind;
  kindLabelKey: string;
  valid: boolean;
  details: { labelKey: string; valueKey?: string; value?: string }[];
};

function clean(raw: string) {
  return raw.trim().toUpperCase().replace(/[\s-]/g, "");
}

/** Chinese ordinary / official passport-ish patterns (format only). */
function parsePassport(n: string): TravelIdResult | null {
  // E/G/P/S/D + 8 digits (common electronic / older booklets)
  let m = n.match(/^([EGPSDKH])(\d{8})$/);
  if (m) {
    return {
      number: n,
      kind: "passport",
      kindLabelKey: "passport",
      valid: true,
      details: [
        { labelKey: "prefix", value: m[1] },
        { labelKey: "serial", value: m[2] },
        { labelKey: "format", valueKey: "passportLetter8" },
      ],
    };
  }
  // Two letters + 7 digits (some booklet series)
  m = n.match(/^([A-Z]{2})(\d{7})$/);
  if (m) {
    return {
      number: n,
      kind: "passport",
      kindLabelKey: "passport",
      valid: true,
      details: [
        { labelKey: "prefix", value: m[1] },
        { labelKey: "serial", value: m[2] },
        { labelKey: "format", valueKey: "passportTwoLetter7" },
      ],
    };
  }
  return null;
}

/** 往来港澳通行证 — C/W + 8 digits, or C/W + letter + 7 digits (electronic). */
function parseHkMo(n: string): TravelIdResult | null {
  let m = n.match(/^([CW])(\d{8})$/);
  if (m) {
    return {
      number: n,
      kind: "hkmo",
      kindLabelKey: "hkmo",
      valid: true,
      details: [
        { labelKey: "prefix", value: m[1] },
        { labelKey: "serial", value: m[2] },
        { labelKey: "format", valueKey: "hkmoClassic" },
      ],
    };
  }
  m = n.match(/^([CW])([A-Z])(\d{7})$/);
  if (m) {
    return {
      number: n,
      kind: "hkmo",
      kindLabelKey: "hkmo",
      valid: true,
      details: [
        { labelKey: "prefix", value: m[1] + m[2] },
        { labelKey: "serial", value: m[3] },
        { labelKey: "format", valueKey: "hkmoElectronic" },
      ],
    };
  }
  return null;
}

/** 台湾居民来往大陆通行证（台胞证）— 8 digits or letter + 7/8 digits. */
function parseTwCompatriot(n: string): TravelIdResult | null {
  if (/^\d{8}$/.test(n)) {
    return {
      number: n,
      kind: "twCompatriot",
      kindLabelKey: "twCompatriot",
      valid: true,
      details: [
        { labelKey: "serial", value: n },
        { labelKey: "format", valueKey: "twCompatriot8" },
      ],
    };
  }
  const m = n.match(/^([A-Z])(\d{7,8})$/);
  if (m) {
    return {
      number: n,
      kind: "twCompatriot",
      kindLabelKey: "twCompatriot",
      valid: true,
      details: [
        { labelKey: "prefix", value: m[1] },
        { labelKey: "serial", value: m[2] },
        { labelKey: "format", valueKey: "twCompatriotAlpha" },
      ],
    };
  }
  return null;
}

/** 大陆居民往来台湾通行证 — L/T + 8 digits or L/T + letter + 7 digits. */
function parseTwPermit(n: string): TravelIdResult | null {
  let m = n.match(/^([LT])(\d{8})$/);
  if (m) {
    return {
      number: n,
      kind: "twPermit",
      kindLabelKey: "twPermit",
      valid: true,
      details: [
        { labelKey: "prefix", value: m[1] },
        { labelKey: "serial", value: m[2] },
        { labelKey: "format", valueKey: "twPermitClassic" },
      ],
    };
  }
  m = n.match(/^([LT])([A-Z])(\d{7})$/);
  if (m) {
    return {
      number: n,
      kind: "twPermit",
      kindLabelKey: "twPermit",
      valid: true,
      details: [
        { labelKey: "prefix", value: m[1] + m[2] },
        { labelKey: "serial", value: m[3] },
        { labelKey: "format", valueKey: "twPermitElectronic" },
      ],
    };
  }
  return null;
}

export function parseTravelId(raw: string): TravelIdResult {
  const number = clean(raw);
  if (!number) throw new Error("empty");
  if (!/^[A-Z0-9]{7,12}$/.test(number)) throw new Error("invalid");

  // Prefer more specific mainland travel permits before generic passport letter+digits.
  const hit =
    parseHkMo(number) ||
    parseTwPermit(number) ||
    parsePassport(number) ||
    parseTwCompatriot(number);
  if (!hit) throw new Error("invalid");
  return hit;
}
