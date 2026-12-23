import { describe, expect, it } from "vitest";
import { buildIcs, formatDateTimeLocal, parseDateTimeLocal } from "./index";

describe("ics 日历事件", () => {
  it("解析 / 格式化 datetime-local（拒绝非法日期）", () => {
    const date = parseDateTimeLocal("2026-12-25T09:30");
    expect(date).not.toBeNull();
    expect([date!.getFullYear(), date!.getMonth() + 1, date!.getDate(), date!.getHours(), date!.getMinutes()]).toEqual([
      2026, 12, 25, 9, 30,
    ]);
    expect(formatDateTimeLocal(date!)).toBe("2026-12-25T09:30");
    expect(parseDateTimeLocal("2026-12-25T09:30:45")?.getSeconds()).toBe(45);
    expect(parseDateTimeLocal("2026-02-30T09:30")).toBeNull();
    expect(parseDateTimeLocal("2026-12-25")).toBeNull();
    expect(parseDateTimeLocal("2026-12-25T25:00")).toBeNull();
  });

  it("生成 VEVENT：UTC 时间戳、转义与校验", () => {
    const start = new Date(Date.UTC(2026, 11, 25, 1, 0, 0));
    const end = new Date(Date.UTC(2026, 11, 25, 2, 30, 0));
    const ics = buildIcs({ title: "发布会", start, end, location: "北京", note: "带资料" });
    expect(ics).toContain("BEGIN:VCALENDAR\r\nVERSION:2.0");
    expect(ics).toContain("PRODID:-//Haoyang Toolbox//Calendar//ZH");
    expect(ics).toContain("DTSTART:20261225T010000Z");
    expect(ics).toContain("DTEND:20261225T023000Z");
    expect(ics).toContain("SUMMARY:发布会");
    expect(ics).toContain("LOCATION:北京");
    expect(ics).toContain("DESCRIPTION:带资料");
    expect(ics).toContain("UID:haoyang-toolbox-20261225T010000Z-");
    expect(ics.endsWith("END:VCALENDAR")).toBe(true);

    const escaped = buildIcs({ title: "会议, 讨论; A\\B", start, end, location: "", note: "" });
    expect(escaped).toContain("SUMMARY:会议\\, 讨论\\; A\\\\B");
    expect(escaped).not.toContain("LOCATION:");
    expect(escaped).not.toContain("DESCRIPTION:");

    expect(() => buildIcs({ title: "  ", start, end, location: "", note: "" })).toThrow("empty");
    expect(() => buildIcs({ title: "x", start: end, end: start, location: "", note: "" })).toThrow("order");
  });
});
