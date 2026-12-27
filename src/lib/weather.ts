import { INDIAN_CITIES } from '@/lib/india-style-rules';
import type { CityWeather, IndianCityId, SessionTime } from '@/types/stylist';

const CACHE_TTL_MS = 30 * 60 * 1000;
const weatherCache = new Map<string, { expiresAt: number; data: CityWeather }>();

const SESSION_HOURS: Record<SessionTime, [number, number]> = {
  morning: [7, 11],
  afternoon: [12, 16],
  evening: [17, 21],
  night: [21, 23],
  'full-day': [8, 21],
};

function todayIndiaISO(): string {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata' }).format(new Date());
}

function buildAdvisories(
  cityLabel: string,
  tempC: number,
  feelsLikeC: number,
  humidityPct: number,
  rainProbPct: number
): { summary: string; advisories: string[] } {
  const advisories: string[] = [];
  if (rainProbPct >= 40) {
    advisories.push(`Rain risk (${rainProbPct}%) — skip suede footwear, carry a shell, and cuff wide hems.`);
  }
  if (humidityPct >= 75 || feelsLikeC >= 33) {
    advisories.push(`High heat/humidity (${humidityPct}%, feels ${feelsLikeC}°C) — favor linen, chanderi, or pique.`);
  }
  if (tempC <= 22 && rainProbPct < 40) {
    advisories.push(`Cool air (${tempC}°C) — overshirts, Harringtons, blazers, or Nehru jackets layer comfortably.`);
  }

  const rainLabel =
    rainProbPct >= 60 ? 'likely rain' : rainProbPct >= 35 ? 'chance of showers' : 'dry';
  const summary = `${cityLabel} ${tempC}°C (feels ${feelsLikeC}°C) · ${humidityPct}% humidity · ${rainLabel}`;
  return { summary, advisories };
}

export function getSeasonalFallbackWeather(
  cityId: IndianCityId = 'bengaluru',
  dateISO?: string,
  session: SessionTime = 'evening'
): CityWeather {
  const city = INDIAN_CITIES[cityId] ?? INDIAN_CITIES.bengaluru;
  const targetDate = dateISO && /^\d{4}-\d{2}-\d{2}$/.test(dateISO) ? dateISO : todayIndiaISO();
  const parsed = new Date(`${targetDate}T12:00:00+05:30`);
  const monthIdx = Number.isNaN(parsed.getTime()) ? new Date().getMonth() : parsed.getMonth();
  const base = city.monthly[monthIdx] ?? city.monthly[11];

  const tempC =
    session === 'afternoon'
      ? base.maxC
      : session === 'night'
      ? base.minC + 2
      : session === 'morning'
      ? Math.round((base.minC + base.maxC) * 0.44)
      : Math.round((base.minC + base.maxC) * 0.52);

  const feelsLikeC = tempC + (base.humidityPct >= 78 ? 3 : base.humidityPct <= 40 ? 0 : 1);
  const { summary, advisories } = buildAdvisories(
    city.label,
    tempC,
    feelsLikeC,
    base.humidityPct,
    base.rainProbPct
  );

  return {
    cityId: city.id,
    cityLabel: city.label,
    dateISO: targetDate,
    session,
    tempC,
    feelsLikeC,
    humidityPct: base.humidityPct,
    rainProbPct: base.rainProbPct,
    precipitationMm: base.rainProbPct >= 60 ? 3.5 : 0,
    source: 'seasonal-fallback',
    summary: `${summary} (${base.seasonLabel})`,
    advisories,
  };
}

export async function getCityWeather(
  cityId: IndianCityId = 'bengaluru',
  dateISO?: string,
  session: SessionTime = 'evening'
): Promise<CityWeather> {
  const city = INDIAN_CITIES[cityId] ?? INDIAN_CITIES.bengaluru;
  const targetDate = dateISO && /^\d{4}-\d{2}-\d{2}$/.test(dateISO) ? dateISO : todayIndiaISO();
  const cacheKey = `${city.id}:${targetDate}:${session}`;
  const cached = weatherCache.get(cacheKey);
  if (cached && cached.expiresAt > Date.now()) {
    return cached.data;
  }

  const today = new Date(`${todayIndiaISO()}T00:00:00+05:30`).getTime();
  const targetTs = new Date(`${targetDate}T00:00:00+05:30`).getTime();
  const diffDays = (targetTs - today) / (1000 * 60 * 60 * 24);
  if (Number.isNaN(diffDays) || diffDays < -1 || diffDays > 14) {
    return getSeasonalFallbackWeather(city.id, targetDate, session);
  }

  const url =
    `https://api.open-meteo.com/v1/forecast?latitude=${city.lat}&longitude=${city.lon}` +
    `&hourly=temperature_2m,apparent_temperature,relative_humidity_2m,precipitation_probability,precipitation` +
    `&timezone=Asia%2FKolkata&start_date=${targetDate}&end_date=${targetDate}`;

  try {
    const res = await fetch(url, {
      signal: AbortSignal.timeout(4500),
      cache: 'no-store',
    });
    if (!res.ok) throw new Error(`open-meteo ${res.status}`);
    const data = (await res.json()) as {
      hourly?: {
        time?: string[];
        temperature_2m?: number[];
        apparent_temperature?: number[];
        relative_humidity_2m?: number[];
        precipitation_probability?: number[];
        precipitation?: number[];
      };
    };

    const h = data.hourly;
    if (!h?.time?.length) throw new Error('missing hourly');

    const [startH, endH] = SESSION_HOURS[session];
    const indices: number[] = [];
    for (let i = 0; i < h.time.length; i++) {
      const hour = Number(h.time[i].slice(11, 13));
      if (hour >= startH && hour <= endH) indices.push(i);
    }
    if (indices.length === 0) throw new Error('empty slice');

    const avg = (arr: number[] | undefined, fallback: number) => {
      if (!arr) return fallback;
      const vals = indices.map((i) => arr[i]).filter((v) => typeof v === 'number');
      return vals.length ? Math.round(vals.reduce((a, b) => a + b, 0) / vals.length) : fallback;
    };
    const max = (arr: number[] | undefined, fallback: number) => {
      if (!arr) return fallback;
      const vals = indices.map((i) => arr[i]).filter((v) => typeof v === 'number');
      return vals.length ? Math.round(Math.max(...vals)) : fallback;
    };

    const tempC = avg(h.temperature_2m, 27);
    const feelsLikeC = avg(h.apparent_temperature, tempC + 1);
    const humidityPct = avg(h.relative_humidity_2m, 65);
    const rainProbPct = max(h.precipitation_probability, 15);
    const precipitationMm = Number(
      Math.max(0, ...indices.map((i) => h.precipitation?.[i] ?? 0)).toFixed(1)
    );

    const { summary, advisories } = buildAdvisories(
      city.label,
      tempC,
      feelsLikeC,
      humidityPct,
      rainProbPct
    );
    const result: CityWeather = {
      cityId: city.id,
      cityLabel: city.label,
      dateISO: targetDate,
      session,
      tempC,
      feelsLikeC,
      humidityPct,
      rainProbPct,
      precipitationMm,
      source: 'open-meteo',
      summary,
      advisories,
    };
    weatherCache.set(cacheKey, { expiresAt: Date.now() + CACHE_TTL_MS, data: result });
    return result;
  } catch {
    return getSeasonalFallbackWeather(city.id, targetDate, session);
  }
}

export function detectCityFromText(text: string, fallback: IndianCityId = 'bengaluru'): IndianCityId {
  const t = text.toLowerCase();
  if (/\b(kochi|cochin|ernakulam|fort kochi|kerala)\b/.test(t)) return 'kochi';
  if (/\b(mumbai|bombay|bandra|colaba|andheri|powai)\b/.test(t)) return 'mumbai';
  if (/\b(delhi|ncr|gurgaon|gurugram|noida|new delhi)\b/.test(t)) return 'delhi';
  if (/\b(bengaluru|bangalore|indiranagar|koramangala|blr)\b/.test(t)) return 'bengaluru';
  return fallback;
}
