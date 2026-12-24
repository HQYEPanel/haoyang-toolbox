const BASE = 36;
const TMIN = 1;
const TMAX = 26;
const SKEW = 38;
const DAMP = 700;
const INITIAL_BIAS = 72;
const INITIAL_N = 128;
const DELIMITER = 0x2d;

function adapt(delta: number, numPoints: number, firstTime: boolean) {
  let next = firstTime ? Math.floor(delta / DAMP) : delta >> 1;
  next += Math.floor(next / numPoints);
  let k = 0;
  while (next > ((BASE - TMIN) * TMAX) >> 1) {
    next = Math.floor(next / (BASE - TMIN));
    k += BASE;
  }
  return k + Math.floor(((BASE - TMIN + 1) * next) / (next + SKEW));
}

function digitToBasic(digit: number) {
  return digit + 22 + 75 * (digit < 26 ? 1 : 0);
}

function basicToDigit(code: number) {
  if (code - 48 < 10) return code - 22;
  if (code - 65 < 26) return code - 65;
  if (code - 97 < 26) return code - 97;
  return BASE;
}

export function punycodeEncode(input: string) {
  const cps = [...input].map((ch) => ch.codePointAt(0) ?? 0);
  const output: number[] = [];
  let n = INITIAL_N;
  let delta = 0;
  let bias = INITIAL_BIAS;
  for (const cp of cps) {
    if (cp < 0x80) output.push(cp);
  }
  let handled = output.length;
  const basic = handled;
  if (basic) output.push(DELIMITER);
  while (handled < cps.length) {
    let m = 0x10ffff;
    for (const cp of cps) {
      if (cp >= n && cp < m) m = cp;
    }
    const remaining = handled + 1;
    if (m - n > Math.floor((0x7fffffff - delta) / remaining)) {
      throw new Error("overflow");
    }
    delta += (m - n) * remaining;
    n = m;
    for (const cp of cps) {
      if (cp < n) {
        delta += 1;
        if (delta > 0x7fffffff) throw new Error("overflow");
      }
      if (cp === n) {
        let q = delta;
        for (let k = BASE; ; k += BASE) {
          const t = k <= bias ? TMIN : k >= bias + TMAX ? TMAX : k - bias;
          if (q < t) break;
          output.push(digitToBasic(t + ((q - t) % (BASE - t))));
          q = Math.floor((q - t) / (BASE - t));
        }
        output.push(digitToBasic(q));
        bias = adapt(delta, handled + 1, handled === basic);
        delta = 0;
        handled += 1;
      }
    }
    delta += 1;
    n += 1;
  }
  return String.fromCodePoint(...output);
}

export function punycodeDecode(input: string) {
  const output: number[] = [];
  let n = INITIAL_N;
  let bias = INITIAL_BIAS;
  let i = 0;
  let basic = input.lastIndexOf("-");
  if (basic < 0) basic = 0;
  for (let j = 0; j < basic; j += 1) {
    const code = input.charCodeAt(j);
    if (code >= 0x80) throw new Error("invalid");
    output.push(code);
  }
  for (let index = basic > 0 ? basic + 1 : 0; index < input.length; ) {
    const oldi = i;
    let w = 1;
    for (let k = BASE; ; k += BASE) {
      if (index >= input.length) throw new Error("invalid");
      const digit = basicToDigit(input.charCodeAt(index));
      index += 1;
      if (digit >= BASE) throw new Error("invalid");
      if (digit > Math.floor((0x7fffffff - i) / w)) throw new Error("overflow");
      i += digit * w;
      const t = k <= bias ? TMIN : k >= bias + TMAX ? TMAX : k - bias;
      if (digit < t) break;
      if (w > Math.floor(0x7fffffff / (BASE - t))) throw new Error("overflow");
      w *= BASE - t;
    }
    const out = output.length + 1;
    bias = adapt(i - oldi, out, oldi === 0);
    if (Math.floor(i / out) > 0x10ffff - n) throw new Error("overflow");
    n += Math.floor(i / out);
    i %= out;
    output.splice(i, 0, n);
    i += 1;
  }
  return String.fromCodePoint(...output);
}

function mapLabels(value: string, mapper: (label: string) => string) {
  return value
    .trim()
    .split(".")
    .map((label) => {
      if (!label) return label;
      return mapper(label);
    })
    .join(".");
}

export function domainToAscii(domain: string) {
  return mapLabels(domain, (label) => {
    if (/^xn--/i.test(label)) return label.toLowerCase();
    if ([...label].every((ch) => (ch.codePointAt(0) ?? 0) < 0x80)) return label;
    return `xn--${punycodeEncode(label)}`;
  });
}

export function domainToUnicode(domain: string) {
  return mapLabels(domain, (label) => {
    if (!/^xn--/i.test(label)) return label;
    return punycodeDecode(label.slice(4));
  });
}
