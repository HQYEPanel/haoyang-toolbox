import { describe, expect, it } from "vitest";
import { imageAspect, wifiQrPayload } from "./index";

describe("image aspect tiny dimensions", () => {
  it("rounds tiny positive sides up to one pixel", () => {
    expect(imageAspect(0.4, 10)).toMatchObject({ width: 1, height: 10, ratio: "1:10" });
    expect(imageAspect(10, 0.2).ratio).toBe("10:1");
    expect(imageAspect(1920.4, 1080.2).ratio).toBe("16:9");
  });
});

describe("wifi qr auth guard", () => {
  it("rejects unknown auth types and escapes reserved characters", () => {
    expect(() => wifiQrPayload("Home", "pw", "WPA2" as never, false)).toThrow("auth");
    expect(wifiQrPayload("My;Wifi", "p:a\\ss", "WPA", true)).toBe("WIFI:T:WPA;S:My\\;Wifi;P:p\\:a\\\\ss;H:true;;");
  });
});
