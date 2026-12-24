<script setup lang="ts">
import { computed, onMounted, ref } from "vue";
import { useI18n } from "vue-i18n";
import { appFetch } from "./nativeFetch";
import { weatherIcon, weatherLabelKey, weatherTheme, windArrow } from "@haoyang/net-tools";

const { t, locale } = useI18n();

interface GeoResult {
  name: string;
  country: string;
  admin1?: string;
  latitude: number;
  longitude: number;
}

interface Forecast {
  current: {
    time: string;
    temperature_2m: number;
    relative_humidity_2m: number;
    apparent_temperature: number;
    weather_code: number;
    wind_speed_10m: number;
    wind_direction_10m: number;
    precipitation: number;
    uv_index?: number;
    is_day: number;
  };
  hourly: {
    time: string[];
    temperature_2m: number[];
    weather_code: number[];
    precipitation_probability: number[];
  };
  daily: {
    time: string[];
    temperature_2m_max: number[];
    temperature_2m_min: number[];
    weather_code: number[];
    sunrise: string[];
    sunset: string[];
    precipitation_sum: number[];
    precipitation_probability_max: number[];
    uv_index_max: number[];
  };
}

interface HourlyItem {
  time: string;
  temp: number;
  code: number;
  pop: number;
}

const city = ref(t("tools.weather.defaultCity"));
const loading = ref(false);
const locating = ref(false);
const error = ref("");
const place = ref<GeoResult | null>(null);
const forecast = ref<Forecast | null>(null);
const fromLocate = ref(false);
const candidates = ref<GeoResult[]>([]);

function geoLanguage(): string {
  const value = locale.value;
  if (value === "zh-CN" || value === "zh-Hans") return "zh-Hans";
  if (value === "zh-TW" || value === "zh-HK" || value === "zh-Hant") return "zh-Hant";
  return value.startsWith("zh") ? "zh-Hans" : "en";
}

function weatherLabel(code: number): string {
  const key = weatherLabelKey(code);
  return key ? t(`tools.weather.${key}`) : t("tools.weather.code", { code });
}

function formatHour(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "—";
  return d.toLocaleTimeString(locale.value, { hour: "2-digit", minute: "2-digit", hour12: false });
}

function formatWeekday(iso: string, index: number): string {
  if (index === 0) return t("tools.weather.today");
  const d = new Date(`${iso}T12:00:00`);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleDateString(locale.value, { weekday: "short", month: "numeric", day: "numeric" });
}

async function fetchWithTimeout(url: string, timeoutMs = 10000): Promise<Response> {
  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await appFetch(url, { signal: controller.signal });
  } finally {
    window.clearTimeout(timer);
  }
}

async function geocode(name: string, count: number): Promise<GeoResult[]> {
  const language = locale.value.startsWith("zh") ? "zh" : "en";
  const res = await fetchWithTimeout(
    `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(name)}&count=${count}&language=${language}`,
    10000,
  );
  if (!res.ok) throw new Error("geocode");
  try {
    const json = (await res.json()) as { results?: GeoResult[] };
    return Array.isArray(json.results) ? json.results : [];
  } catch {
    throw new Error("geocode");
  }
}

async function fetchForecast(latitude: number, longitude: number): Promise<Forecast> {
  const params = new URLSearchParams({
    latitude: String(latitude),
    longitude: String(longitude),
    timezone: "auto",
    current:
      "temperature_2m,relative_humidity_2m,apparent_temperature,weather_code,wind_speed_10m,wind_direction_10m,precipitation,uv_index,is_day",
    hourly: "temperature_2m,weather_code,precipitation_probability",
    daily:
      "weather_code,temperature_2m_max,temperature_2m_min,sunrise,sunset,precipitation_sum,precipitation_probability_max,uv_index_max",
    forecast_days: "7",
  });
  const res = await fetchWithTimeout(`https://api.open-meteo.com/v1/forecast?${params}`, 10000);
  if (!res.ok) throw new Error(t("tools.weather.failed"));
  try {
    return (await res.json()) as Forecast;
  } catch {
    throw new Error(t("tools.weather.failed"));
  }
}

async function reverseGeocode(latitude: number, longitude: number): Promise<GeoResult> {
  try {
    const url =
      "https://api.bigdatacloud.net/data/reverse-geocode-client?latitude=" +
      latitude +
      "&longitude=" +
      longitude +
      "&localityLanguage=" +
      geoLanguage();
    const res = await fetchWithTimeout(url, 8000);
    if (res.ok) {
      const json = (await res.json()) as {
        city?: string;
        locality?: string;
        principalSubdivision?: string;
        countryName?: string;
      };
      const name = json.city || json.locality || json.principalSubdivision || `${latitude.toFixed(2)}, ${longitude.toFixed(2)}`;
      return {
        name,
        admin1:
          json.principalSubdivision && json.principalSubdivision !== name ? json.principalSubdivision : undefined,
        country: json.countryName || "",
        latitude,
        longitude,
      };
    }
  } catch {
    /* fall through */
  }
  return { name: `${latitude.toFixed(2)}, ${longitude.toFixed(2)}`, country: "", latitude, longitude };
}

let reqSeq = 0;

async function loadPlace(next: GeoResult, located: boolean, seq: number): Promise<void> {
  const data = await fetchForecast(next.latitude, next.longitude);
  if (seq !== reqSeq) return;
  place.value = next;
  forecast.value = data;
  fromLocate.value = located;
  city.value = next.name;
  error.value = "";
}

async function applyPlace(next: GeoResult, located: boolean): Promise<void> {
  const seq = ++reqSeq;
  loading.value = true;
  error.value = "";
  try {
    await loadPlace(next, located, seq);
  } catch {
    if (seq === reqSeq) error.value = t("tools.weather.failed");
  } finally {
    if (seq === reqSeq) loading.value = false;
  }
}

async function locateMe(silent: boolean, expected?: number): Promise<boolean> {
  const seq = expected ?? ++reqSeq;
  if (!navigator.geolocation) {
    if (!silent) error.value = t("tools.weather.locateUnsupported");
    return false;
  }
  locating.value = true;
  if (!silent) error.value = "";
  try {
    let geo: GeoResult;
    try {
      const position = await new Promise<GeolocationPosition>((resolve, reject) => {
        navigator.geolocation.getCurrentPosition(resolve, reject, {
          enableHighAccuracy: false,
          timeout: 12000,
          maximumAge: 10 * 60 * 1000,
        });
      });
      if (seq !== reqSeq) return false;
      const { latitude, longitude } = position.coords;
      geo = await reverseGeocode(latitude, longitude);
      geo.latitude = latitude;
      geo.longitude = longitude;
      if (seq !== reqSeq) return false;
    } catch (err) {
      if (!silent && seq === reqSeq) {
        const code = err && typeof err === "object" && "code" in err ? Number((err as GeolocationPositionError).code) : 0;
        if (code === 1) error.value = t("tools.weather.locateDenied");
        else if (code === 3) error.value = t("tools.weather.locateTimeout");
        else error.value = t("tools.weather.locateFailed");
      }
      return false;
    }
    candidates.value = [];
    try {
      await loadPlace(geo, true, seq);
    } catch {
      if (!silent && seq === reqSeq) error.value = t("tools.weather.failed");
      return false;
    }
    return seq === reqSeq;
  } finally {
    locating.value = false;
  }
}

async function lookup(): Promise<void> {
  const seq = ++reqSeq;
  loading.value = true;
  error.value = "";
  try {
    const list = await geocode(city.value, 5);
    if (seq !== reqSeq) return;
    if (!list.length) throw new Error(t("tools.weather.notFound"));
    candidates.value = list;
    await loadPlace(list[0]!, false, seq);
  } catch (err) {
    if (seq !== reqSeq) return;
    forecast.value = null;
    place.value = null;
    fromLocate.value = false;
    const notFound = t("tools.weather.notFound");
    error.value = err instanceof Error && err.message === notFound ? notFound : t("tools.weather.failed");
  } finally {
    if (seq === reqSeq) loading.value = false;
  }
}

async function onLocateClick(): Promise<void> {
  const seq = ++reqSeq;
  loading.value = true;
  await locateMe(false, seq);
  if (seq === reqSeq) loading.value = false;
}

onMounted(async () => {
  const seq = ++reqSeq;
  loading.value = true;
  try {
    const ok = await locateMe(true, seq);
    if (ok || seq !== reqSeq) return;
    const list = await geocode(t("tools.weather.defaultCity"), 1);
    if (seq !== reqSeq) return;
    const first = list[0];
    if (first) await loadPlace(first, false, seq);
  } catch {
    /* keep empty until the user searches */
  } finally {
    if (seq === reqSeq) loading.value = false;
  }
});

const hourlySlice = computed<HourlyItem[]>(() => {
  const f = forecast.value;
  if (!f) return [];
  const now = Date.now();
  const items: HourlyItem[] = [];
  for (let i = 0; i < f.hourly.time.length; i += 1) {
    const time = f.hourly.time[i]!;
    const ts = new Date(time).getTime();
    if (ts + 3600_000 < now) continue;
    items.push({
      time,
      temp: f.hourly.temperature_2m[i] ?? 0,
      code: f.hourly.weather_code[i] ?? 0,
      pop: f.hourly.precipitation_probability[i] ?? 0,
    });
    if (items.length >= 24) break;
  }
  return items;
});

const dayRange = computed(() => {
  const f = forecast.value;
  if (!f) return { min: 0, max: 1 };
  return { min: Math.min(...f.daily.temperature_2m_min), max: Math.max(...f.daily.temperature_2m_max) };
});

const current = computed(() => forecast.value?.current ?? null);
const isDay = computed(() => Boolean(current.value?.is_day));
const busy = computed(() => loading.value || locating.value);
const heroClass = computed(() =>
  current.value ? `wx-hero is-${weatherTheme(current.value.weather_code, isDay.value)}` : "wx-hero",
);
const uvValue = computed(() => Math.round(current.value?.uv_index ?? forecast.value?.daily.uv_index_max[0] ?? 0));

function dailyMin(index: number): number {
  return forecast.value?.daily.temperature_2m_min[index] ?? 0;
}
function dailyMax(index: number): number {
  return forecast.value?.daily.temperature_2m_max[index] ?? 0;
}
function dailyCode(index: number): number {
  return forecast.value?.daily.weather_code[index] ?? 0;
}
function dailyPop(index: number): number {
  return forecast.value?.daily.precipitation_probability_max[index] ?? 0;
}
function dayLeft(index: number): string {
  const span = Math.max(dayRange.value.max - dayRange.value.min, 1);
  return `${((dailyMin(index) - dayRange.value.min) / span) * 100}%`;
}
function dayWidth(index: number): string {
  const span = Math.max(dayRange.value.max - dayRange.value.min, 1);
  return `${Math.max(((dailyMax(index) - dailyMin(index)) / span) * 100, 6)}%`;
}
function placeLabel(item: GeoResult): string {
  return [item.name, item.admin1, item.country].filter(Boolean).join(" · ");
}
function isActiveCandidate(item: GeoResult): boolean {
  return Boolean(place.value && place.value.latitude === item.latitude && place.value.longitude === item.longitude);
}
</script>

<template>
  <div class="tool-stack">
    <section class="hy-panel">
      <div class="hy-panel__head">
        <h2>{{ t("tools.weather.name") }}</h2>
      </div>
      <form class="wx-search" @submit.prevent="lookup">
        <input
          id="weather-city"
          v-model="city"
          class="hy-input wx-city"
          type="text"
          :placeholder="t('tools.weather.placeholder')"
          autocomplete="off"
        />
        <button id="weather-locate" type="button" class="hy-btn hy-btn--ghost" :disabled="busy" @click="onLocateClick">
          {{ locating ? t("tools.weather.locating") : t("tools.weather.locate") }}
        </button>
        <button id="weather-submit" type="submit" class="hy-btn hy-btn--primary" :disabled="busy || !city.trim()">
          {{ loading && !locating ? t("tools.weather.loading") : t("tools.weather.submit") }}
        </button>
      </form>
      <p v-if="error" class="hy-error" role="alert">{{ error }}</p>
      <div v-if="candidates.length > 1" class="wx-candidates">
        <span class="wx-candidates__label">{{ t("tools.weather.candidates") }}</span>
        <div class="wx-candidate-list">
          <button
            v-for="c in candidates"
            :key="`${c.name}-${c.latitude}-${c.longitude}`"
            type="button"
            class="wx-candidate"
            :class="{ 'is-active': isActiveCandidate(c) }"
            @click="applyPlace(c, false)"
          >
            {{ placeLabel(c) }}
          </button>
        </div>
      </div>
    </section>

    <section v-if="place && forecast && current" id="weather-result" class="wx-result">
      <div :class="heroClass">
        <div class="wx-hero__top">
          <div class="wx-place">
            <span v-if="fromLocate">📍 {{ t("tools.weather.currentLocation") }} · </span>
            <span id="weather-place">{{ place.name }}</span>
            <template v-if="place.admin1"> · {{ place.admin1 }}</template>
            <template v-if="place.country"> · {{ place.country }}</template>
          </div>
          <div class="wx-now">
            <span id="weather-icon" class="wx-icon">{{ weatherIcon(current.weather_code, isDay) }}</span>
            <div>
              <p id="weather-temp" class="wx-temp">
                {{ Math.round(current.temperature_2m) }}<span class="wx-unit">°C</span>
              </p>
              <p id="weather-label" class="wx-label">{{ weatherLabel(current.weather_code) }}</p>
              <p class="wx-feels">{{ t("tools.weather.feelsLike", { temp: Math.round(current.apparent_temperature) }) }}</p>
            </div>
          </div>
        </div>
        <div class="wx-metrics">
          <div class="wx-metric">
            <p class="wx-metric__label">{{ t("tools.weather.humidity") }}</p>
            <p class="wx-metric__value">{{ Math.round(current.relative_humidity_2m) }}%</p>
          </div>
          <div class="wx-metric">
            <p class="wx-metric__label">{{ t("tools.weather.windLabel") }}</p>
            <p class="wx-metric__value">
              {{ Math.round(current.wind_speed_10m) }} km/h {{ windArrow(current.wind_direction_10m) }}
            </p>
          </div>
          <div class="wx-metric">
            <p class="wx-metric__label">{{ t("tools.weather.uv") }}</p>
            <p class="wx-metric__value">{{ uvValue }}</p>
          </div>
          <div class="wx-metric">
            <p class="wx-metric__label">{{ t("tools.weather.precip") }}</p>
            <p class="wx-metric__value">{{ (current.precipitation ?? 0).toFixed(1) }} mm</p>
          </div>
          <div class="wx-metric">
            <p class="wx-metric__label">{{ t("tools.weather.sunrise") }}</p>
            <p class="wx-metric__value">{{ formatHour(forecast.daily.sunrise[0] ?? "") }}</p>
          </div>
          <div class="wx-metric">
            <p class="wx-metric__label">{{ t("tools.weather.sunset") }}</p>
            <p class="wx-metric__value">{{ formatHour(forecast.daily.sunset[0] ?? "") }}</p>
          </div>
        </div>
      </div>

      <div class="wx-card">
        <h3 class="wx-card__title">{{ t("tools.weather.hourly") }}</h3>
        <div id="weather-hourly" class="wx-hourly">
          <div v-for="(item, index) in hourlySlice" :key="item.time" class="wx-hour">
            <span class="wx-hour__time">{{ index === 0 ? t("tools.weather.now") : formatHour(item.time) }}</span>
            <span class="wx-hour__icon">{{ weatherIcon(item.code, true) }}</span>
            <span class="wx-hour__temp">{{ Math.round(item.temp) }}°</span>
            <span class="wx-hour__pop">{{ item.pop }}%</span>
          </div>
        </div>
      </div>

      <div class="wx-card">
        <h3 class="wx-card__title">{{ t("tools.weather.daily") }}</h3>
        <div id="weather-daily" class="wx-daily">
          <div v-for="(day, index) in forecast.daily.time" :key="day" class="wx-day">
            <span class="wx-day__name">{{ formatWeekday(day, index) }}</span>
            <span class="wx-day__icon">{{ weatherIcon(dailyCode(index), true) }}</span>
            <div class="wx-day__bar">
              <span class="wx-day__min">{{ Math.round(dailyMin(index)) }}°</span>
              <span class="wx-day__track">
                <span class="wx-day__range" :style="{ left: dayLeft(index), width: dayWidth(index) }"></span>
              </span>
              <span class="wx-day__max">{{ Math.round(dailyMax(index)) }}°</span>
            </div>
            <div class="wx-day__meta">
              <span class="wx-day__hi">{{ Math.round(dailyMax(index)) }}°</span>
              <span class="wx-day__lo"> / {{ Math.round(dailyMin(index)) }}°</span>
              <p class="wx-day__desc">
                {{ weatherLabel(dailyCode(index)) }}<template v-if="dailyPop(index) > 0"> · {{ dailyPop(index) }}%</template>
              </p>
            </div>
          </div>
        </div>
      </div>
      <p class="wx-source">{{ t("tools.weather.dataSource") }}</p>
    </section>

    <p v-else-if="busy" class="wx-loading">
      {{ locating ? t("tools.weather.locating") : t("tools.weather.loading") }}
    </p>
  </div>
</template>

<style scoped>
.wx-search {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}
.wx-city {
  flex: 1 1 220px;
  min-width: 0;
}
.wx-candidates {
  margin-top: 12px;
  padding: 10px 12px;
  border: 1px solid var(--hy-border);
  border-radius: var(--hy-radius-sm);
  background: var(--hy-surface-2);
}
.wx-candidates__label {
  display: block;
  margin-bottom: 8px;
  font-size: 12px;
  color: var(--hy-muted);
}
.wx-candidate-list {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}
.wx-candidate {
  padding: 5px 12px;
  border: 1px solid var(--hy-border);
  border-radius: 999px;
  background: var(--hy-surface);
  color: var(--hy-text);
  font-size: 13px;
  cursor: pointer;
}
.wx-candidate.is-active {
  border-color: var(--hy-accent);
  background: var(--hy-accent-soft);
  color: var(--hy-accent-strong);
}
.wx-result {
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  gap: 14px;
  min-width: 0;
}
.wx-hero {
  min-width: 0;
  padding: 22px;
  border-radius: 18px;
  color: #ffffff;
  background: linear-gradient(135deg, #38bdf8, #2563eb);
  box-shadow: var(--hy-shadow);
}
.wx-hero.is-night {
  background: linear-gradient(135deg, #1e293b, #312e81 55%, #020617);
}
.wx-hero.is-cloudy {
  background: linear-gradient(135deg, #7dd3fc, #60a5fa, #64748b);
}
.wx-hero.is-overcast {
  background: linear-gradient(135deg, #94a3b8, #64748b, #334155);
}
.wx-hero.is-fog {
  background: linear-gradient(135deg, #cbd5e1, #94a3b8, #475569);
}
.wx-hero.is-rain {
  background: linear-gradient(135deg, #64748b, #2563eb, #1e3a8a);
}
.wx-hero.is-snow {
  background: linear-gradient(135deg, #cbd5e1, #bfdbfe, #64748b);
}
.wx-hero.is-storm {
  background: linear-gradient(135deg, #4338ca, #334155, #0f172a);
}
.wx-hero__top {
  display: flex;
  flex-wrap: wrap;
  justify-content: space-between;
  gap: 16px;
}
.wx-place {
  font-size: 14px;
  opacity: 0.85;
}
.wx-now {
  display: flex;
  align-items: flex-end;
  gap: 14px;
  margin-top: 10px;
}
.wx-icon {
  font-size: 56px;
  line-height: 1;
}
.wx-temp {
  margin: 0;
  font-size: 52px;
  font-weight: 700;
  line-height: 1;
}
.wx-unit {
  font-size: 22px;
  font-weight: 400;
  vertical-align: top;
}
.wx-label {
  margin: 6px 0 0;
  font-size: 18px;
}
.wx-feels {
  margin: 4px 0 0;
  font-size: 13px;
  opacity: 0.8;
}
.wx-metrics {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(120px, 1fr));
  gap: 10px;
  margin-top: 16px;
}
.wx-metric {
  padding: 8px 10px;
  border-radius: 10px;
  background: rgba(255, 255, 255, 0.16);
}
.wx-metric__label {
  margin: 0;
  font-size: 11px;
  letter-spacing: 0.02em;
  opacity: 0.78;
}
.wx-metric__value {
  margin: 2px 0 0;
  font-size: 14px;
  font-weight: 600;
}
.wx-card {
  min-width: 0;
  padding: 16px;
  border: 1px solid var(--hy-border);
  border-radius: var(--hy-radius);
  background: var(--hy-surface);
}
.wx-card__title {
  margin: 0 0 10px;
  font-size: 14px;
  color: var(--hy-text);
}
.wx-hourly {
  display: flex;
  gap: 8px;
  overflow-x: auto;
  padding-bottom: 4px;
}
.wx-hour {
  display: flex;
  flex: 0 0 68px;
  flex-direction: column;
  align-items: center;
  gap: 4px;
  padding: 10px 4px;
  border-radius: 12px;
  background: var(--hy-surface-2);
  text-align: center;
}
.wx-hour__time {
  font-size: 12px;
  color: var(--hy-muted);
}
.wx-hour__icon {
  font-size: 22px;
  line-height: 1;
}
.wx-hour__temp {
  font-size: 14px;
  font-weight: 600;
}
.wx-hour__pop {
  font-size: 11px;
  color: var(--hy-accent);
}
.wx-daily {
  display: grid;
}
.wx-day {
  display: grid;
  grid-template-columns: 6.5rem 2.2rem 1fr 5.5rem;
  align-items: center;
  gap: 10px;
  padding: 10px 0;
  border-top: 1px solid var(--hy-border);
}
.wx-day:first-child {
  border-top: 0;
}
.wx-day__name {
  font-size: 14px;
  font-weight: 500;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.wx-day__icon {
  text-align: center;
  font-size: 20px;
}
.wx-day__bar {
  display: flex;
  align-items: center;
  gap: 6px;
}
.wx-day__min,
.wx-day__max {
  width: 30px;
  font-size: 12px;
  color: var(--hy-muted);
  text-align: right;
}
.wx-day__max {
  color: var(--hy-text);
  text-align: left;
}
.wx-day__track {
  position: relative;
  flex: 1;
  height: 8px;
  border-radius: 999px;
  background: var(--hy-surface-2);
}
.wx-day__range {
  position: absolute;
  top: 0;
  height: 8px;
  border-radius: 999px;
  background: linear-gradient(90deg, #7dd3fc, #fb923c);
}
.wx-day__meta {
  min-width: 0;
  text-align: right;
  font-size: 13px;
}
.wx-day__hi {
  font-weight: 600;
}
.wx-day__lo {
  color: var(--hy-muted);
}
.wx-day__desc {
  margin: 2px 0 0;
  font-size: 11px;
  color: var(--hy-muted);
}
.wx-source {
  margin: 0;
  text-align: center;
  font-size: 12px;
  color: var(--hy-muted);
}
.wx-loading {
  margin: 0;
  padding: 32px 16px;
  border: 1px dashed var(--hy-border);
  border-radius: var(--hy-radius);
  background: var(--hy-surface-2);
  text-align: center;
  font-size: 14px;
  color: var(--hy-muted);
}
</style>
