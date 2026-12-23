import { describe, expect, it } from "vitest";
import { cardBrand, checkIsbn, checkVin, luhnOk, parseBankCard, parseIdCard, plateCheck, usciCheck } from "./validators";
import { calcSalaryTax } from "./tax";

describe("id card", () => {
  it("validates 18-digit numbers with checksum, region and birthday", () => {
    // 北京市东城区，1990-01-01，男性，校验位按权重计算为 4
    const info = parseIdCard("110101199001011234");
    expect(info.number).toBe("110101199001011234");
    expect(info.birthday).toBe("1990-01-01");
    expect(info.gender).toBe("male");
    expect(info.region).toContain("北京市");
    expect(info.region).toContain("东城区");
    expect(info.checksum).toBe(false);
    expect(info.valid).toBe(false);
  });

  it("accepts a checksum-valid id and rejects impossible dates", () => {
    const weights = [7, 9, 10, 5, 8, 4, 2, 1, 6, 3, 7, 9, 10, 5, 8, 4, 2];
    const check = "10X98765432";
    const body = "11010119900101123";
    const sum = [...body].reduce((acc, ch, i) => acc + Number(ch) * weights[i], 0);
    const valid = body + check[sum % 11];
    const info = parseIdCard(valid);
    expect(info.checksum).toBe(true);
    expect(info.valid).toBe(true);
    expect(parseIdCard("110101199002301231").valid).toBe(false);
    expect(parseIdCard("12345").valid).toBe(false);
  });

  it("supports 15-digit legacy numbers", () => {
    const info = parseIdCard("110101900101123");
    expect(info.valid).toBe(true);
    expect(info.birthday).toBe("1990-01-01");
    expect(info.gender).toBe("male");
    expect(info.checksum).toBe(true);
  });
});

describe("bank card", () => {
  it("checks Luhn and identifies brands", () => {
    expect(luhnOk("4532015112830366")).toBe(true);
    expect(luhnOk("4532015112830367")).toBe(false);
    expect(cardBrand("4532015112830366")).toBe("visa");
    expect(cardBrand("5555555555554444")).toBe("mastercard");
    expect(cardBrand("6222021234567890123")).toBe("unionpay");
    expect(cardBrand("378282246310005")).toBe("amex");
    const parsed = parseBankCard("4532 0151 1283 0366");
    expect(parsed).toMatchObject({ valid: true, brand: "visa", length: 16, number: "4532015112830366" });
    expect(parseBankCard("1234").valid).toBe(false);
  });
});

describe("usci / plate / isbn / vin", () => {
  it("validates unified social credit codes", () => {
    const ok = usciCheck("91350100M000100Y43");
    expect(ok.valid).toBe(true);
    expect(ok.check).toBe("3");
    expect(usciCheck("91350100M000100Y44").valid).toBe(false);
    expect(() => usciCheck("abc")).toThrowError("invalid");
  });

  it("checks mainland plate formats", () => {
    expect(plateCheck("京A12345")).toEqual({ plate: "京A12345", kind: "normal" });
    expect(plateCheck("粤B·D12345")).toEqual({ plate: "粤BD12345", kind: "newSmall" });
    expect(plateCheck("粤B12345D")).toEqual({ plate: "粤B12345D", kind: "newLarge" });
    expect(plateCheck("粤Z1234港")).toEqual({ plate: "粤Z1234港", kind: "hkmo" });
    expect(() => plateCheck("ABC123")).toThrowError("invalid");
    expect(() => plateCheck("  ")).toThrowError("empty");
  });

  it("checks ISBN-10 and ISBN-13 with conversion", () => {
    const isbn10 = checkIsbn("0-306-40615-2");
    expect(isbn10).toMatchObject({ kind: "isbn10", valid: true, check: "2", isbn13: "9780306406157" });
    expect(checkIsbn("978-0-306-40615-7")).toMatchObject({ kind: "isbn13", valid: true, check: "7" });
    expect(checkIsbn("9780306406158").valid).toBe(false);
    expect(() => checkIsbn("123")).toThrowError("invalid");
  });

  it("checks VIN checksum and rejects I/O/Q", () => {
    const vin = checkVin("1M8GDM9A2KP042788");
    expect(vin).toMatchObject({ compact: "1M8GDM9A2KP042788", valid: true, check: "2", wmi: "1M8" });
    expect(checkVin("1M8GDM9AXKP042788")).toMatchObject({ valid: false, check: "2" });
    expect(() => checkVin("1M8GDM9AXKP04278I")).toThrowError("invalid");
  });
});

describe("salary tax", () => {
  it("estimates cumulative withholding", () => {
    const first = calcSalaryTax({ income: 20_000, insurance: 3_000, extra: 2_000, month: 1 });
    // 应纳税所得额 = 20000 - 5000 - 3000 - 2000 = 10000 → 3%
    expect(first.taxable).toBe(10_000);
    expect(first.rate).toBe(0.03);
    expect(first.monthTax).toBeCloseTo(300, 6);
    const third = calcSalaryTax({ income: 20_000, insurance: 3_000, extra: 2_000, month: 3 });
    expect(third.taxable).toBe(30_000);
    expect(third.yearTax).toBeCloseTo(900, 6);
    expect(third.monthTax).toBeCloseTo(300, 6);
    expect(calcSalaryTax({ income: 5000, insurance: 0, extra: 0, month: 1 })).toMatchObject({ taxable: 0, monthTax: 0, rate: 0 });
    expect(() => calcSalaryTax({ income: 20_000, insurance: 3_000, extra: 2_000, month: 13 })).toThrowError("invalid");
  });
});
