// Distances, reference cities and the nearby-alert policy. Pure, like feed.ts.
import { isActiveWarning, type NotifyReason, type QuakeEvent, type SourceId } from "./feed";

export interface City {
  id: string;
  en: string;
  ja: string;
  zh: string;
  latitude: number;
  longitude: number;
}

/**
 * A curated list instead of geocoding: no extra network dependency and no
 * location permission. The cities are references for the distance filter only.
 */
export const CITIES: City[] = [
  { id: "tokyo", en: "Tokyo", ja: "東京", zh: "东京", latitude: 35.6762, longitude: 139.6503 },
  { id: "yokohama", en: "Yokohama", ja: "横浜", zh: "横滨", latitude: 35.4437, longitude: 139.638 },
  { id: "osaka", en: "Osaka", ja: "大阪", zh: "大阪", latitude: 34.6937, longitude: 135.5023 },
  { id: "kyoto", en: "Kyoto", ja: "京都", zh: "京都", latitude: 35.0116, longitude: 135.7681 },
  { id: "nagoya", en: "Nagoya", ja: "名古屋", zh: "名古屋", latitude: 35.1815, longitude: 136.9066 },
  { id: "sendai", en: "Sendai", ja: "仙台", zh: "仙台", latitude: 38.2682, longitude: 140.8694 },
  { id: "sapporo", en: "Sapporo", ja: "札幌", zh: "札幌", latitude: 43.0618, longitude: 141.3545 },
  { id: "hiroshima", en: "Hiroshima", ja: "広島", zh: "广岛", latitude: 34.3853, longitude: 132.4553 },
  { id: "fukuoka", en: "Fukuoka", ja: "福岡", zh: "福冈", latitude: 33.5904, longitude: 130.4017 },
  { id: "naha", en: "Naha", ja: "那覇", zh: "那霸", latitude: 26.2124, longitude: 127.6809 },
  { id: "beijing", en: "Beijing", ja: "北京", zh: "北京市", latitude: 39.9042, longitude: 116.4074 },
  { id: "tianjin", en: "Tianjin", ja: "天津", zh: "天津市", latitude: 39.3434, longitude: 117.3616 },
  { id: "shanghai", en: "Shanghai", ja: "上海", zh: "上海市", latitude: 31.2304, longitude: 121.4737 },
  { id: "chongqing", en: "Chongqing", ja: "重慶", zh: "重庆市", latitude: 29.563, longitude: 106.5516 },
  { id: "chengdu", en: "Chengdu", ja: "成都", zh: "成都市", latitude: 30.5728, longitude: 104.0668 },
  { id: "mianyang", en: "Mianyang", ja: "綿陽", zh: "绵阳市", latitude: 31.4675, longitude: 104.679 },
  { id: "guangzhou", en: "Guangzhou", ja: "広州", zh: "广州市", latitude: 23.1291, longitude: 113.2644 },
  { id: "shenzhen", en: "Shenzhen", ja: "深圳", zh: "深圳市", latitude: 22.5431, longitude: 114.0579 },
  { id: "hangzhou", en: "Hangzhou", ja: "杭州", zh: "杭州市", latitude: 30.2741, longitude: 120.1551 },
  { id: "nanjing", en: "Nanjing", ja: "南京", zh: "南京市", latitude: 32.0603, longitude: 118.7969 },
  { id: "wuhan", en: "Wuhan", ja: "武漢", zh: "武汉市", latitude: 30.5928, longitude: 114.3055 },
  { id: "xian", en: "Xi'an", ja: "西安", zh: "西安市", latitude: 34.3416, longitude: 108.9398 },
  { id: "fuzhou", en: "Fuzhou", ja: "福州", zh: "福州市", latitude: 26.0745, longitude: 119.2965 },
  { id: "xiamen", en: "Xiamen", ja: "アモイ", zh: "厦门市", latitude: 24.4798, longitude: 118.0894 },
  { id: "quanzhou", en: "Quanzhou", ja: "泉州", zh: "泉州市", latitude: 24.8741, longitude: 118.6757 },
  { id: "shenyang", en: "Shenyang", ja: "瀋陽", zh: "沈阳市", latitude: 41.8057, longitude: 123.4315 },
  { id: "changchun", en: "Changchun", ja: "長春", zh: "长春市", latitude: 43.8171, longitude: 125.3235 },
  { id: "harbin", en: "Harbin", ja: "ハルビン", zh: "哈尔滨市", latitude: 45.8038, longitude: 126.535 },
  { id: "jinan", en: "Jinan", ja: "済南", zh: "济南市", latitude: 36.6512, longitude: 117.1201 },
  { id: "qingdao", en: "Qingdao", ja: "青島", zh: "青岛市", latitude: 36.0671, longitude: 120.3826 },
  { id: "zhengzhou", en: "Zhengzhou", ja: "鄭州", zh: "郑州市", latitude: 34.7466, longitude: 113.6254 },
  { id: "changsha", en: "Changsha", ja: "長沙", zh: "长沙市", latitude: 28.2282, longitude: 112.9388 },
  { id: "nanchang", en: "Nanchang", ja: "南昌", zh: "南昌市", latitude: 28.682, longitude: 115.8579 },
  { id: "hefei", en: "Hefei", ja: "合肥", zh: "合肥市", latitude: 31.8206, longitude: 117.2272 },
  { id: "taiyuan", en: "Taiyuan", ja: "太原", zh: "太原市", latitude: 37.8706, longitude: 112.5489 },
  { id: "shijiazhuang", en: "Shijiazhuang", ja: "石家荘", zh: "石家庄市", latitude: 38.0428, longitude: 114.5149 },
  { id: "lanzhou", en: "Lanzhou", ja: "蘭州", zh: "兰州市", latitude: 36.0611, longitude: 103.8343 },
  { id: "xining", en: "Xining", ja: "西寧", zh: "西宁市", latitude: 36.6171, longitude: 101.7782 },
  { id: "yinchuan", en: "Yinchuan", ja: "銀川", zh: "银川市", latitude: 38.4872, longitude: 106.2309 },
  { id: "urumqi", en: "Urumqi", ja: "ウルムチ", zh: "乌鲁木齐市", latitude: 43.8256, longitude: 87.6168 },
  { id: "lhasa", en: "Lhasa", ja: "ラサ", zh: "拉萨市", latitude: 29.652, longitude: 91.1721 },
  { id: "kunming", en: "Kunming", ja: "昆明", zh: "昆明市", latitude: 25.0389, longitude: 102.7183 },
  { id: "guiyang", en: "Guiyang", ja: "貴陽", zh: "贵阳市", latitude: 26.647, longitude: 106.6302 },
  { id: "nanning", en: "Nanning", ja: "南寧", zh: "南宁市", latitude: 22.817, longitude: 108.3665 },
  { id: "haikou", en: "Haikou", ja: "海口", zh: "海口市", latitude: 20.0444, longitude: 110.1999 },
];

export function cityById(id: string | null | undefined): City | undefined {
  return id ? CITIES.find((city) => city.id === id) : undefined;
}

/** The city's name in the language the app shows (`ja…`, `zh…`, else English). */
export function cityName(city: City, language: string): string {
  if (language.startsWith("ja")) return city.ja;
  if (language.startsWith("zh")) return city.zh;
  return city.en;
}

const EARTH_RADIUS_KM = 6371;

/** Great-circle distance in kilometres. */
export function haversineKm(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const rad = Math.PI / 180;
  const dLat = (lat2 - lat1) * rad;
  const dLon = (lon2 - lon1) * rad;
  const a = Math.sin(dLat / 2) ** 2 + Math.cos(lat1 * rad) * Math.cos(lat2 * rad) * Math.sin(dLon / 2) ** 2;
  return 2 * EARTH_RADIUS_KM * Math.asin(Math.min(1, Math.sqrt(a)));
}

export function distanceKm(event: Pick<QuakeEvent, "latitude" | "longitude">, city: City | undefined): number | null {
  if (!city || event.latitude === null || event.longitude === null) return null;
  return haversineKm(city.latitude, city.longitude, event.latitude, event.longitude);
}

const COMPASS = ["N", "NE", "E", "SE", "S", "SW", "W", "NW"] as const;
export type Compass = (typeof COMPASS)[number];

/** The direction from the city to the epicenter, on an 8-point compass. */
export function bearing(city: City, event: Pick<QuakeEvent, "latitude" | "longitude">): Compass | null {
  if (event.latitude === null || event.longitude === null) return null;
  const rad = Math.PI / 180;
  const y = Math.sin((event.longitude - city.longitude) * rad) * Math.cos(event.latitude * rad);
  const x =
    Math.cos(city.latitude * rad) * Math.sin(event.latitude * rad) -
    Math.sin(city.latitude * rad) * Math.cos(event.latitude * rad) * Math.cos((event.longitude - city.longitude) * rad);
  const degrees = (Math.atan2(y, x) / rad + 360) % 360;
  return COMPASS[Math.round(degrees / 45) % 8];
}

/** S waves travel at about 3.5 km/s near the surface. */
const S_WAVE_KM_PER_S = 3.5;

/**
 * Seconds until strong shaking may reach the city, from the origin time, or
 * null without the data. Zero or less means it may already have arrived.
 * An estimate for orientation only: it ignores depth and local geology.
 */
export function secondsUntilShaking(event: QuakeEvent, city: City | undefined, nowMs = Date.now()): number | null {
  const distance = distanceKm(event, city);
  const origin = Date.parse(event.originTimeUtc ?? "");
  if (distance === null || !Number.isFinite(origin)) return null;
  return Math.round((origin + (distance / S_WAVE_KM_PER_S) * 1000 - nowMs) / 1000);
}

export interface AlertPreferences {
  notifications: boolean;
  sources: SourceId[];
  minMagnitude: number;
  radiusKm: number;
  includeTraining: boolean;
}

/**
 * Whether a revision may alert the user: their sources and magnitude, and —
 * when a city is set — inside their radius. Without a city every region counts,
 * so a new install is not silent; the Home screen asks for a city.
 */
export function shouldAlert(
  event: QuakeEvent,
  reason: NotifyReason | null,
  preferences: AlertPreferences,
  city: City | undefined,
): boolean {
  if (!reason || reason === "report") return false;
  if (!preferences.notifications) return false;
  if (!preferences.sources.includes(event.sourceId)) return false;
  if (event.isTraining && !preferences.includeTraining) return false;
  if ((event.magnitude ?? 0) < preferences.minMagnitude) return false;
  if (city) {
    const distance = distanceKm(event, city);
    if (distance === null || distance > preferences.radiusKm) return false;
  }
  return true;
}

/** Only a fresh, active warning (or a training drill the user opted into) takes over the screen. */
export function isEmergency(event: QuakeEvent, reason: NotifyReason | null, nowMs = Date.now()): boolean {
  if (reason === "training") return true;
  return (reason === "new" || reason === "updated") && isActiveWarning(event, nowMs);
}
