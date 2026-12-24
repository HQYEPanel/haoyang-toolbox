/** 天气 WMO 代码 → 图标、主题与 i18n 标签键（组件负责取数，这里只做纯映射）。 */

export type WeatherTheme = "night" | "clear" | "cloudy" | "overcast" | "fog" | "rain" | "snow" | "storm";

/** WMO weather_code + 是否白天 → emoji 图标。 */
export function weatherIcon(code: number, isDay = true): string {
  if (code === 0) return isDay ? "☀️" : "🌙";
  if (code === 1) return isDay ? "🌤️" : "🌙";
  if (code === 2) return "⛅";
  if (code === 3) return "☁️";
  if (code === 45 || code === 48) return "🌫️";
  if (code >= 51 && code <= 57) return "🌦️";
  if (code >= 61 && code <= 67) return "🌧️";
  if (code >= 71 && code <= 77) return "🌨️";
  if (code >= 80 && code <= 82) return "🌦️";
  if (code >= 85 && code <= 86) return "🌨️";
  if (code >= 95) return "⛈️";
  return "🌡️";
}

/** WMO weather_code + 是否白天 → 背景主题名（对应组件 .is-<theme> 渐变）。 */
export function weatherTheme(code: number, isDay = true): WeatherTheme {
  if (!isDay) return "night";
  if (code === 0 || code === 1) return "clear";
  if (code === 2) return "cloudy";
  if (code === 3) return "overcast";
  if (code === 45 || code === 48) return "fog";
  if (code >= 51 && code <= 67) return "rain";
  if (code >= 80 && code <= 82) return "rain";
  if (code >= 71 && code <= 77) return "snow";
  if (code >= 85 && code <= 86) return "snow";
  if (code >= 95) return "storm";
  return "clear";
}

/** WMO weather_code → `tools.weather.<key>` 的键名（如 clear / lightRain）；未知代码返回空串。 */
export function weatherLabelKey(code: number): string {
  const named: Record<number, string> = {
    0: "clear",
    1: "mainlyClear",
    2: "partlyCloudy",
    3: "overcast",
    45: "fog",
    48: "rimeFog",
    51: "lightDrizzle",
    61: "lightRain",
    63: "rain",
    65: "heavyRain",
    71: "lightSnow",
    73: "snow",
    75: "heavySnow",
    80: "showers",
    95: "thunder",
  };
  if (named[code]) return named[code]!;
  if (code >= 51 && code <= 57) return "drizzle";
  if (code >= 61 && code <= 67) return "rain";
  if (code >= 71 && code <= 77) return "snow";
  if (code >= 80 && code <= 82) return "showers";
  if (code >= 85 && code <= 86) return "snowShowers";
  if (code >= 95) return "thunder";
  return "";
}

/** 风向角度 → 八方位英文缩写（N / NE / E / SE / S / SW / W / NW）。 */
export function windArrow(deg: number): string {
  const dirs = ["N", "NE", "E", "SE", "S", "SW", "W", "NW"];
  const index = Number.isFinite(deg) ? Math.round(deg / 45) % 8 : 0;
  return dirs[(index + 8) % 8]!;
}
