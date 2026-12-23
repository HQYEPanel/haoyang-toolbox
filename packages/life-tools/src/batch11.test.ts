import { describe, expect, it } from "vitest";
import {
  bonusTax,
  calcAnnualTax,
  calcCourtFee,
  calcGouzhishui,
  calcQishui,
  calcYinhuashui,
  pickQishuiBand,
} from "./tax-extra";
import {
  calcInsure,
  calcInstallment,
  calcJingye,
  calcNianjia,
  calcOvertime,
  calcRetirement,
  calcShiyongqi,
  calcWage,
  yearsFromHireDate,
} from "./labor";
import {
  calcCunkuan,
  calcShoufu,
  calcTqhk,
  calcYanglao,
  payoutMonthsForAge,
} from "./loan-extra";

describe("batch 11 · 税费估算", () => {
  it("专项附加个税：默认示例与专项合计", () => {
    const r = calcAnnualTax({
      income: 240000,
      insurance: 24000,
      childCount: 1,
      childShare: 1,
      childMonths: 12,
      infantCount: 0,
      infantShare: 1,
      infantMonths: 12,
      eduMonths: 0,
      certificates: 0,
      medical: 0,
      housing: "loan",
      housingMonths: 12,
      elderMonthly: 3000,
      elderMonths: 12,
    });
    expect(r.child).toBe(24000);
    expect(r.housing).toBe(12000);
    expect(r.elder).toBe(36000);
    expect(r.special).toBe(72000);
    expect(r.taxable).toBe(84000);
    expect(r.tax).toBeCloseTo(5880, 6);
    expect(r.rate).toBe(0.1);
    expect(r.takeHome).toBeCloseTo(210120, 6);
  });

  it("专项附加个税：纳税额为零与扣除封顶", () => {
    const low = calcAnnualTax({
      income: 50000,
      insurance: 0,
      childCount: 0,
      childShare: 1,
      childMonths: 0,
      infantCount: 0,
      infantShare: 1,
      infantMonths: 0,
      eduMonths: 0,
      certificates: 0,
      medical: 0,
      housing: "none",
      housingMonths: 0,
      elderMonthly: 0,
      elderMonths: 0,
    });
    expect(low.taxable).toBe(0);
    expect(low.tax).toBe(0);
    expect(low.rate).toBe(0);

    const r = calcAnnualTax({
      income: 300000,
      insurance: 10000,
      childCount: 2,
      childShare: 0.5,
      childMonths: 6,
      infantCount: 1,
      infantShare: 0.5,
      infantMonths: 12,
      eduMonths: 12,
      certificates: 2,
      medical: 100000,
      housing: "rent1500",
      housingMonths: 12,
      elderMonthly: 1500,
      elderMonths: 12,
    });
    expect(r.child).toBe(12000);
    expect(r.infant).toBe(12000);
    expect(r.education).toBe(4800);
    expect(r.certificate).toBe(7200);
    expect(r.medical).toBe(80000);
    expect(r.housing).toBe(18000);
    expect(r.elder).toBe(18000);
    expect(r.taxable).toBe(78000);
    expect(r.tax).toBeCloseTo(5280, 6);
    expect(() =>
      calcAnnualTax({
        income: 240000,
        insurance: 0,
        childCount: 1,
        childShare: 0.7,
        childMonths: 12,
        infantCount: 0,
        infantShare: 1,
        infantMonths: 0,
        eduMonths: 0,
        certificates: 0,
        medical: 0,
        housing: "none",
        housingMonths: 0,
        elderMonthly: 0,
        elderMonths: 0,
      }),
    ).toThrow("invalid");
  });

  it("年终奖单独计税：临界点与盲区", () => {
    expect(bonusTax(36000)).toEqual({ tax: 1080, after: 34920, rate: 0.03 });
    expect(bonusTax(144000).tax).toBeCloseTo(14190, 6);
    expect(bonusTax(144000).after).toBeCloseTo(129810, 6);
    expect(bonusTax(36001).tax).toBeCloseTo(3390.1, 6);
    expect(bonusTax(36001).rate).toBe(0.1);
    expect(bonusTax(0)).toEqual({ tax: 0, after: 0, rate: 0.03 });
    expect(() => bonusTax(-1)).toThrow("invalid");
  });

  it("车辆购置税：含税倒推与不含税", () => {
    const inc = calcGouzhishui(113000, "incVat");
    expect(inc.taxablePrice).toBe(100000);
    expect(inc.tax).toBe(10000);
    const ex = calcGouzhishui(100000, "exVat");
    expect(ex.taxablePrice).toBe(100000);
    expect(ex.tax).toBe(10000);
    expect(() => calcGouzhishui(-1, "exVat")).toThrow("invalid");
  });

  it("印花税：税目税率与非法金额", () => {
    expect(calcYinhuashui(100000, "sale")).toMatchObject({ ratePct: 0.03, tax: 30 });
    expect(calcYinhuashui(100000, "loan")).toMatchObject({ ratePct: 0.005, tax: 5 });
    expect(calcYinhuashui(200000, "lease")).toMatchObject({ ratePct: 0.1, tax: 200 });
    expect(() => calcYinhuashui(-1, "sale")).toThrow("invalid");
    // @ts-expect-error 非法税目
    expect(() => calcYinhuashui(1000, "unknown")).toThrow("invalid");
  });

  it("住房契税：首套 / 二套分档与边界", () => {
    expect(calcQishui(1500000, 89, "first")).toMatchObject({ bandId: "first_le90", ratePct: 1, tax: 15000 });
    expect(calcQishui(1500000, 90, "first")).toMatchObject({ bandId: "first_le90", ratePct: 1 });
    expect(calcQishui(1000000, 140, "first")).toMatchObject({ bandId: "first_90_140", ratePct: 1.5, tax: 15000 });
    expect(calcQishui(1000000, 141, "first")).toMatchObject({ bandId: "first_gt140", ratePct: 1.5 });
    expect(calcQishui(1500000, 100, "second")).toMatchObject({ bandId: "second_90_140", ratePct: 2, tax: 30000 });
    expect(pickQishuiBand("second", 90).id).toBe("second_le90");
    expect(() => calcQishui(1000000, 0, "first")).toThrow("invalid");
    expect(() => pickQishuiBand("third" as "first", 90)).toThrow("invalid");
  });

  it("民事诉讼费：固定档与累进档", () => {
    expect(calcCourtFee(10000)).toEqual({ claim: 10000, fee: 50, bracketId: "le1w" });
    expect(calcCourtFee(10001)).toMatchObject({ fee: 50.03, bracketId: "le10w" });
    expect(calcCourtFee(100000)).toEqual({ claim: 100000, fee: 2300, bracketId: "le10w" });
    expect(calcCourtFee(200000)).toMatchObject({ fee: 4300, bracketId: "le20w" });
    expect(calcCourtFee(1000000)).toMatchObject({ fee: 13800, bracketId: "le100w" });
    expect(calcCourtFee(30000000)).toMatchObject({ fee: 191800, bracketId: "gt2000w" });
    expect(() => calcCourtFee(-1)).toThrow("invalid");
  });
});

describe("batch 11 · 劳动薪资与贷款储蓄", () => {
  it("加班费：1.5 / 2 / 3 倍", () => {
    const r = calcOvertime({ monthly: 8000, weekdayHours: 10, restHours: 8, holidayHours: 0 });
    expect(r.hourly).toBeCloseTo(45.97701149, 6);
    expect(r.weekdayPay).toBeCloseTo(689.6551724, 5);
    expect(r.restPay).toBeCloseTo(735.6321839, 5);
    expect(r.total).toBeCloseTo(1425.2873563, 5);
    expect(() => calcOvertime({ monthly: 0, weekdayHours: 0, restHours: 0, holidayHours: 0 })).toThrow("invalid");
  });

  it("时薪月薪换算", () => {
    const m = calcWage({ value: 8000, from: "monthly", days: 21.75, hours: 8 });
    expect(m.monthly).toBe(8000);
    expect(m.daily).toBeCloseTo(367.81609195, 6);
    expect(m.hourly).toBeCloseTo(45.97701149, 6);
    expect(m.yearly).toBe(96000);
    const d = calcWage({ value: 100, from: "daily", days: 20, hours: 8 });
    expect(d.monthly).toBe(2000);
    expect(d.hourly).toBe(12.5);
    expect(() => calcWage({ value: 100, from: "monthly", days: 0, hours: 8 })).toThrow("invalid");
  });

  it("五险一金试算", () => {
    const r = calcInsure({
      wage: 12000,
      pensionSelf: 8,
      pensionCo: 16,
      medicalSelf: 2,
      medicalCo: 8,
      unempSelf: 0.5,
      unempCo: 0.5,
      injuryCo: 0.4,
      fundSelf: 5,
      fundCo: 5,
    });
    expect(r.personal).toBe(1860);
    expect(r.company).toBe(3588);
    expect(r.net).toBe(10140);
    expect(() =>
      calcInsure({
        wage: 0,
        pensionSelf: 8,
        pensionCo: 16,
        medicalSelf: 2,
        medicalCo: 8,
        unempSelf: 0.5,
        unempCo: 0.5,
        injuryCo: 0.4,
        fundSelf: 5,
        fundCo: 5,
      }),
    ).toThrow("invalid");
  });

  it("分期付款：每期费率与一次性手续费", () => {
    const per = calcInstallment({ amount: 6000, periods: 12, feeRate: 0.6, mode: "perPeriod" });
    expect(per.monthly).toBe(536);
    expect(per.feeTotal).toBe(432);
    expect(per.total).toBe(6432);
    expect(per.periods).toBe(12);
    const up = calcInstallment({ amount: 6000, periods: 12, feeRate: 0.6, mode: "upfront" });
    expect(up.monthly).toBe(503);
    expect(up.feeEach).toBe(3);
    expect(up.feeTotal).toBe(36);
    expect(up.total).toBe(6036);
    expect(() => calcInstallment({ amount: 6000, periods: 1, feeRate: 0.6, mode: "perPeriod" })).toThrow("invalid");
  });

  it("带薪年假：工龄档位、入职日期与错误", () => {
    expect(calcNianjia({ years: 5, used: 2 })).toMatchObject({ years: 5, entitled: 5, remain: 3, bracketId: "y1to10" });
    expect(calcNianjia({ years: 0.9, used: 0 })).toMatchObject({ entitled: 0, bracketId: "lt1" });
    expect(calcNianjia({ years: 10, used: 0 })).toMatchObject({ entitled: 10, bracketId: "y10to20" });
    expect(calcNianjia({ years: 20, used: 20 })).toMatchObject({ entitled: 15, remain: 0, bracketId: "gte20" });
    expect(calcNianjia({ years: 2, used: 9 }).remain).toBe(0);
    const hire = calcNianjia({ hireDate: "2018-03-01", used: 1, asOf: new Date(2026, 11, 23) });
    expect(hire.years).toBeCloseTo(8.813, 3);
    expect(hire).toMatchObject({ entitled: 5, remain: 4, bracketId: "y1to10", fromHireDate: true, hireDate: "2018-03-01" });
    expect(yearsFromHireDate("2026-12-23", new Date(2026, 11, 23))).toBe(0);
    expect(() => yearsFromHireDate("2026-02-30", new Date(2026, 11, 23))).toThrow("invalid-date");
    expect(() => yearsFromHireDate("2027-01-01", new Date(2026, 11, 23))).toThrow("future");
    expect(() => calcNianjia({ years: 5, used: -1 })).toThrow("invalid");
  });

  it("试用期上限：各档位与无固定期限", () => {
    expect(calcShiyongqi({ termMonths: 2 })).toMatchObject({ bracketId: "lt3m", maxProbationMonths: 0 });
    expect(calcShiyongqi({ termMonths: 3 })).toMatchObject({ bracketId: "m3y1", maxProbationMonths: 1 });
    expect(calcShiyongqi({ termMonths: 11 })).toMatchObject({ bracketId: "m3y1", maxProbationMonths: 1 });
    expect(calcShiyongqi({ termMonths: 12 })).toMatchObject({ bracketId: "y1y3", maxProbationMonths: 2 });
    expect(calcShiyongqi({ termMonths: 35 })).toMatchObject({ bracketId: "y1y3", maxProbationMonths: 2 });
    expect(calcShiyongqi({ termMonths: 36 })).toMatchObject({ bracketId: "gte3y", maxProbationMonths: 6 });
    expect(calcShiyongqi({ openEnded: true })).toEqual({
      termMonths: null,
      openEnded: true,
      bracketId: "gte3y",
      maxProbationMonths: 6,
    });
    expect(() => calcShiyongqi({ termMonths: -1 })).toThrow("invalid");
  });

  it("渐进式退休年龄：男性、原 50 岁与 55 岁女职工、改革前出生", () => {
    const male = calcRetirement(1970, 1, "male60");
    expect(male).toMatchObject({
      retireYear: 2031,
      retireMonth: 5,
      ageYears: 61,
      ageMonths: 4,
      delayMonths: 16,
      originalYear: 2030,
      originalMonth: 1,
      minYears: 16,
      minMonths: 0,
      earlyYear: 2030,
      earlyMonth: 1,
      lateYear: 2034,
      lateMonth: 5,
    });
    const f50 = calcRetirement(1980, 1, "female50");
    expect(f50).toMatchObject({
      retireYear: 2032,
      retireMonth: 8,
      ageYears: 52,
      ageMonths: 7,
      delayMonths: 31,
      minYears: 16,
      minMonths: 6,
      lateYear: 2035,
      lateMonth: 8,
    });
    const f55 = calcRetirement(1985, 6, "female55");
    expect(f55).toMatchObject({ retireYear: 2043, retireMonth: 6, delayMonths: 36, ageYears: 58, ageMonths: 0, minYears: 20 });
    const early = calcRetirement(1960, 1, "male60");
    expect(early).toMatchObject({ retireYear: 2020, retireMonth: 1, delayMonths: 0, minYears: 15 });
    expect(() => calcRetirement(1939, 1, "male60")).toThrow("retire");
    expect(() => calcRetirement(1970, 13, "male60")).toThrow("retire");
  });

  it("竞业限制补偿", () => {
    expect(calcJingye(15000, 24, 30)).toEqual({
      monthlyWage: 15000,
      months: 24,
      ratioPct: 30,
      monthlyComp: 4500,
      totalComp: 108000,
    });
    expect(calcJingye(10000, 12, 50).totalComp).toBe(60000);
    expect(() => calcJingye(10000, 130, 30)).toThrow("invalid");
  });

  it("存款利息：单利与按月复利", () => {
    expect(calcCunkuan(100000, 1.5, 1, "simple")).toMatchObject({ interest: 1500, total: 101500 });
    expect(calcCunkuan(100000, 1.5, 1, "monthly")).toMatchObject({ interest: 1510.36, total: 101510.36 });
    expect(calcCunkuan(100000, 0, 3, "monthly")).toMatchObject({ interest: 0, total: 100000 });
    expect(() => calcCunkuan(100000, 101, 1, "simple")).toThrow("invalid");
  });

  it("购房首付与等额本息月供", () => {
    expect(calcShoufu(3000000, 30, 3.5, 30)).toMatchObject({
      downPayment: 900000,
      loanAmount: 2100000,
      months: 360,
      monthlyPayment: 9429.94,
      totalPayment: 3394778.4,
      totalInterest: 1294778.4,
    });
    const zero = calcShoufu(1000000, 100, 3.5, 10);
    expect(zero.monthlyPayment).toBe(0);
    expect(zero.loanAmount).toBe(0);
    const noInterest = calcShoufu(120000, 0, 0, 1);
    expect(noInterest.monthlyPayment).toBe(10000);
    expect(() => calcShoufu(1000000, 30, 3.5, 0)).toThrow("invalid");
  });

  it("房贷提前还款：一次性还清、缩短期限与利息不足", () => {
    const payoff = calcTqhk({ originalAmount: 1000000, originalMonths: 360, paidMonths: 36, annualRatePct: 3.5, mode: "payoff" });
    expect(payoff).toMatchObject({
      monthlyPayment: 4490.45,
      remainingPrincipal: 940354.16,
      remainingMonthsBefore: 324,
      remainingMonthsAfter: 0,
      remainingInterestAfter: 0,
    });
    expect(payoff.remainingInterestBefore).toBeCloseTo(514551.64, 2);
    expect(payoff.interestSaved).toBeCloseTo(514551.64, 2);
    expect(payoff.prepayAmount).toBeCloseTo(940354.16, 2);

    const shorten = calcTqhk({
      originalAmount: 1000000,
      originalMonths: 360,
      paidMonths: 36,
      annualRatePct: 3.5,
      mode: "shorten",
      prepayAmount: 100000,
    });
    expect(shorten).toMatchObject({ remainingMonthsAfter: 272, newMonthlyPayment: 4490.45, prepayAmount: 100000 });
    expect(shorten.remainingInterestAfter).toBeCloseTo(381048.24, 2);
    expect(shorten.interestSaved).toBeCloseTo(133503.4, 2);
    expect(shorten.interestSaved).toBeCloseTo(shorten.remainingInterestBefore - shorten.remainingInterestAfter, 1);

    const onlyRemaining = calcTqhk({ remainingPrincipal: 500000, originalMonths: 240, paidMonths: 60, annualRatePct: 4, mode: "payoff" });
    expect(onlyRemaining.monthlyPayment).toBeCloseTo(3698.44, 2);
    expect(onlyRemaining.remainingMonthsBefore).toBe(180);
    expect(() =>
      calcTqhk({
        originalAmount: 100000,
        remainingPrincipal: 900000,
        originalMonths: 360,
        paidMonths: 0,
        annualRatePct: 12,
        mode: "shorten",
        prepayAmount: 10000,
      }),
    ).toThrow("payment_too_low");
  });

  it("职工养老金粗算：公式、计发月数与插值", () => {
    expect(calcYanglao({ years: 30, indexedWage: 8000, avgWage: 10000, accountBalance: 120000, retireAge: 60 })).toEqual({
      years: 30,
      indexedWage: 8000,
      avgWage: 10000,
      accountBalance: 120000,
      retireAge: 60,
      payoutMonths: 139,
      basicMonthly: 2700,
      accountMonthly: 863.31,
      totalMonthly: 3563.31,
    });
    const custom = calcYanglao({ years: 25, indexedWage: 6000, avgWage: 8000, accountBalance: 80000, payoutMonths: 139 });
    expect(custom).toMatchObject({ retireAge: null, payoutMonths: 139, basicMonthly: 1750, accountMonthly: 575.54, totalMonthly: 2325.54 });
    const same = calcYanglao({ years: 20, indexedWage: 7000, accountBalance: 0, retireAge: 55 });
    expect(same.avgWage).toBe(7000);
    expect(same.payoutMonths).toBe(170);
    expect(same.basicMonthly).toBe(1400);
    expect(payoutMonthsForAge(40)).toBe(233);
    expect(payoutMonthsForAge(47)).toBe(208);
    expect(payoutMonthsForAge(65)).toBe(101);
    expect(payoutMonthsForAge(70)).toBe(56);
    expect(() => payoutMonthsForAge(39)).toThrow("invalid");
    expect(() => calcYanglao({ years: 30, indexedWage: 8000, accountBalance: 0, payoutMonths: 0 })).toThrow("invalid");
  });
});
