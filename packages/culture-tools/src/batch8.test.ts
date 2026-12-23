import { describe, expect, it } from "vitest";
import {
  calcPhoneBundle,
  calcSanbaoDeadline,
  chineseToNumber,
  convertCnUnit,
  countWorkdays,
  formatCnUnit,
  getAlmanacDay,
  getCalendarMonth,
  getHolidayMonthView,
  getXianxing,
  hasHolidayData,
  holidayOffId,
  holidaySchedule,
  isMakeupWork,
  nextHolidayFrom,
  numberToChinese,
  searchYimiao,
  starOfDate,
  tailsForWeekday,
  westernSign,
  YIMIAO_AGE_COUNT,
  yimiaoAgeLabel,
  yimiaoVaccineName,
  yimiaoVaccineNote,
} from "./index";

describe("almanac 万年历", () => {
  it("单日黄历：2026-12-23 干支、宜忌、时辰", () => {
    const day = getAlmanacDay("2026-12-23");
    expect(day.solarDate).toBe("2026-12-23");
    expect(day.lunarDate).toContain("丙午");
    expect(day.lunarMonthDay).toBe("十一月十五");
    expect(day.ganZhiYear).toBe("丙午");
    expect(day.ganZhiMonth).toBe("庚子");
    expect(day.ganZhiDay).toBe("辛未");
    expect(day.shengXiao).toBe("马");
    expect(day.naYin).toBe("路旁土");
    expect(day.chong).toBe("冲牛");
    expect(day.sha).toBe("西");
    expect(day.xiu).toBe("壁");
    expect(day.xiuLuck).toBe("吉");
    expect(day.zhiXing).toBe("危");
    expect(day.tianShen).toBe("勾陈");
    expect(day.tianShenType).toBe("黑道");
    expect(day.constellation).toBe("摩羯");
    expect(day.yueXiang).toBe("盈凸月");
    expect(day.yi).toContain("安床");
    expect(day.ji).toContain("作灶");
    expect(day.jiShen).toContain("要安");
    expect(day.xiongSha).toContain("月煞");
    expect(day.pengZu).toContain("辛不合酱");
    expect(day.hours.length).toBe(13);
    expect(day.hours[0].zhi).toBe("子");
    expect(day.hours[0].start).toBe("00:00");
    expect(day.hours[0].end).toBe("01:00");
    expect(day.hours[0].ganZhi).toBe("戊子");
    expect(day.hours[0].yi.length).toBeGreaterThan(0);
  });

  it("单日黄历：春节与节气（2026-02-17 / 2026-04-05）", () => {
    const spring = getAlmanacDay("2026-02-17");
    expect(spring.lunarMonthDay).toBe("正月初一");
    expect(spring.festivals).toContain("春节");
    expect(spring.legalHoliday).toEqual({ name: "春节", work: false });

    const qingming = getAlmanacDay("2026-04-05");
    expect(qingming.jieQi).toBe("清明");
    expect(qingming.festivals).toContain("清明节");
    expect(qingming.legalHoliday).toEqual({ name: "清明节", work: false });

    const makeup = getAlmanacDay("2026-02-14");
    expect(makeup.legalHoliday).toEqual({ name: "春节", work: true });
    expect(() => getAlmanacDay("2026-02-30")).toThrow();
  });

  it("月历网格：2026-02 周一起始并补齐整周", () => {
    const month = getCalendarMonth(2026, 2);
    expect(month.title).toBe("2026年2月");
    expect(month.days.length).toBe(35);
    expect(month.days[0].solarDate).toBe("2026-01-26");
    expect(month.days[0].inMonth).toBe(false);
    const inMonth = month.days.filter((d) => d.inMonth);
    expect(inMonth.length).toBe(28);
    const chunjie = month.days.find((d) => d.solarDate === "2026-02-17")!;
    expect(chunjie.secondaryLabel).toBe("春节");
    expect(chunjie.legalHoliday?.work).toBe(false);
    const chuxi = month.days.find((d) => d.solarDate === "2026-02-16")!;
    expect(chuxi.festivals).toContain("除夕");
    expect(month.days[month.days.length - 1].solarDate).toBe("2026-03-01");
    expect(() => getCalendarMonth(2026, 13)).toThrow();
  });
});

describe("holidays 节假日年历与工作日", () => {
  it("内置 2025 / 2026 放假安排与调休", () => {
    expect(hasHolidayData(2026)).toBe(true);
    expect(hasHolidayData(2027)).toBe(false);
    expect(holidayOffId("2026-02-17")).toBe("spring");
    expect(holidayOffId("2026-02-14")).toBeNull();
    expect(isMakeupWork("2026-02-14")).toBe(true);
    expect(isMakeupWork("2026-02-17")).toBe(false);
    expect(holidaySchedule(2026)?.spans.length).toBe(7);
    expect(holidaySchedule(2027)).toBeNull();
  });

  it("工作日统计：2026-02 全月（含 / 不含法定安排）", () => {
    const from = new Date(2026, 1, 1, 12);
    const to = new Date(2026, 1, 28, 12);
    expect(countWorkdays(from, to, true)).toEqual({
      natural: 28,
      weekend: 3,
      holiday: 9,
      makeup: 2,
      work: 16,
    });
    expect(countWorkdays(from, to, false)).toEqual({
      natural: 28,
      weekend: 8,
      holiday: 0,
      makeup: 0,
      work: 20,
    });
    expect(() => countWorkdays(to, from, true)).toThrow("order");
  });

  it("节假日月历视图与下一个假期", () => {
    const view = getHolidayMonthView(2026, 2);
    expect(view.cells.length).toBe(28);
    const kindOf = (iso: string) => view.cells.find((c) => c.iso === iso && c.inMonth);
    expect(kindOf("2026-02-15")).toMatchObject({ kind: "off", holidayId: "spring" });
    expect(kindOf("2026-02-14")).toMatchObject({ kind: "makeup", holidayId: null });
    expect(kindOf("2026-02-01")).toMatchObject({ kind: "weekend", holidayId: null });
    expect(kindOf("2026-02-10")).toMatchObject({ kind: "workday", holidayId: null });

    expect(nextHolidayFrom(new Date(2025, 11, 20, 12))).toEqual({
      id: "newyear",
      from: "2026-01-01",
      to: "2026-01-03",
      daysUntil: 12,
    });
    expect(nextHolidayFrom(new Date(2026, 0, 2, 12))).toMatchObject({ id: "newyear", daysUntil: 0 });
    expect(nextHolidayFrom(new Date(2026, 0, 10, 12))).toEqual({
      id: "spring",
      from: "2026-02-15",
      to: "2026-02-23",
      daysUntil: 36,
    });
    expect(nextHolidayFrom(new Date(2026, 11, 23, 12))).toBeNull();
  });
});

describe("cnnum 中文数字", () => {
  it("整数与中文数字双向转换", () => {
    expect(numberToChinese(12345)).toBe("一万二千三百四十五");
    expect(numberToChinese(0)).toBe("零");
    expect(numberToChinese(10)).toBe("十");
    expect(numberToChinese(11)).toBe("十一");
    expect(numberToChinese(105)).toBe("一百零五");
    expect(numberToChinese(1001)).toBe("一千零一");
    expect(numberToChinese(10000)).toBe("一万");
    expect(numberToChinese(100000000)).toBe("一亿");
    expect(numberToChinese(100000001)).toBe("一亿零一");
    expect(numberToChinese(-105)).toBe("负一百零五");
    expect(chineseToNumber("一万二千三百四十五")).toBe(12345);
    expect(chineseToNumber("十")).toBe(10);
    expect(chineseToNumber("一百零五")).toBe(105);
    expect(chineseToNumber("一万零五")).toBe(10005);
    expect(chineseToNumber("两万")).toBe(20000);
    expect(chineseToNumber("负一百零五")).toBe(-105);
    expect(chineseToNumber("12345")).toBe(12345);
    expect(() => chineseToNumber("abc")).toThrow();
    expect(() => numberToChinese(1.5)).toThrow();
  });
});

describe("cnunit 市制 / 公制换算", () => {
  it("重量、面积、长度换算与格式化", () => {
    expect(convertCnUnit(1, "jin", "kg")).toBe(0.5);
    expect(convertCnUnit(2, "jin", "liang")).toBe(20);
    expect(convertCnUnit(1, "mu", "m2")).toBeCloseTo(2000 / 3, 10);
    expect(convertCnUnit(1, "ha", "mu")).toBe(15);
    expect(convertCnUnit(1, "li", "km")).toBe(0.5);
    expect(convertCnUnit(1, "zhang", "m")).toBeCloseTo(10 / 3, 10);
    expect(convertCnUnit(3, "chi", "cun")).toBe(30);
    expect(() => convertCnUnit(1, "jin", "m")).toThrow("cat");
    expect(() => convertCnUnit(Number.NaN, "jin", "kg")).toThrow("invalid");
    expect(formatCnUnit(0.5)).toBe("0.5");
    expect(formatCnUnit(0)).toBe("0");
    expect(formatCnUnit(666.6666666666666)).toBe("666.66666667");
    expect(formatCnUnit(1000)).toBe("1000");
  });
});

describe("star 星座生肖", () => {
  it("星座边界与农历生肖", () => {
    expect(westernSign(9, 15)).toBe("virgo");
    expect(westernSign(1, 19)).toBe("capricorn");
    expect(westernSign(1, 20)).toBe("aquarius");
    expect(westernSign(12, 21)).toBe("sagittarius");
    expect(westernSign(12, 22)).toBe("capricorn");
    expect(() => westernSign(2, 30)).toThrow();
    expect(starOfDate("1990-09-15")).toEqual({ sign: "virgo", zodiacId: "horse" });
    // 2026-02-16 仍在乙巳（蛇）年，2026-02-17 春节起为丙午（马）年
    expect(starOfDate("2026-02-16")).toEqual({ sign: "aquarius", zodiacId: "snake" });
    expect(starOfDate("2026-02-17")).toEqual({ sign: "aquarius", zodiacId: "horse" });
    expect(() => starOfDate("2026-02-30")).toThrow();
  });
});

describe("sanbao 三包 / 七日无理由时效", () => {
  it("单条规则与手机组合", () => {
    expect(calcSanbaoDeadline("online7", "2026-12-20")).toEqual({
      catId: "online7",
      anchor: "2026-12-20",
      days: 7,
      deadline: "2026-12-27",
    });
    expect(calcSanbaoDeadline("replace15", "2026-12-20").deadline).toBe("2027-01-04");
    expect(calcPhoneBundle("2026-12-20").map((r) => `${r.catId}:${r.deadline}`)).toEqual([
      "return7:2026-12-27",
      "replace15:2027-01-04",
      "repair1y:2027-12-20",
    ]);
    expect(() => calcSanbaoDeadline("phone_bundle", "2026-12-20")).toThrow("bundle");
    expect(() => calcSanbaoDeadline("online7", "2026-02-30")).toThrow("invalid");
  });
});

describe("xianxing 尾号限行示意", () => {
  it("城市与工作日尾号配对", () => {
    expect(getXianxing("beijing").asOf).toBe("2025-01");
    expect(tailsForWeekday("beijing", 1)).toEqual(["1", "6"]);
    expect(tailsForWeekday("beijing", 5)).toEqual(["5", "0"]);
    expect(() => getXianxing("shanghai" as never)).toThrow();
  });
});

describe("yimiao 儿童免疫规划时间表", () => {
  it("搜索与本地化标签", () => {
    expect(YIMIAO_AGE_COUNT).toBe(14);
    expect(searchYimiao("")).toHaveLength(14);
    const hepb = searchYimiao("乙肝");
    expect(hepb.length).toBeGreaterThan(0);
    expect(hepb.every((age) => age.vaccines.every((v) => v.nameZh.includes("乙肝")))).toBe(true);
    const ipv = searchYimiao("IPV");
    expect(ipv[0].vaccines[0].nameEn).toContain("IPV");
    expect(searchYimiao("zzz")).toHaveLength(0);
    const birth = searchYimiao("出生")[0];
    expect(yimiaoAgeLabel(birth, "zh-CN")).toBe("出生");
    expect(yimiaoAgeLabel(birth, "en-US")).toBe("Birth");
    expect(yimiaoVaccineName(birth.vaccines[0], "en-US")).toBe("BCG");
    expect(yimiaoVaccineNote(birth.vaccines[0], "en-US")).toBe("NIP");
    expect(yimiaoVaccineNote(birth.vaccines[0], "zh-CN")).toBe("国家免疫规划");
  });
});
