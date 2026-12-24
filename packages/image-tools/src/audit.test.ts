import { describe, expect, it } from "vitest";
import { imageAspect, mosaicImageData, wifiQrPayload } from "./index";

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

describe("mosaic block size guard", () => {
  it("falls back to the minimum block for non-finite input", () => {
    const make = () => ({ width: 8, height: 8, data: new Uint8ClampedArray(8 * 8 * 4).fill(200) });
    const nan = make();
    expect(mosaicImageData(nan, 0, 0, 8, 8, Number.NaN)).toBe(4);
    expect(Number.isFinite(nan.data[0])).toBe(true);
    const huge = make();
    expect(mosaicImageData(huge, 0, 0, 8, 8, 500)).toBe(80);
  });
});
