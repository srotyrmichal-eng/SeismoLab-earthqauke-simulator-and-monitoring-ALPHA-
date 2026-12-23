import { estimatePgaGal, haversineKm, pgaToMmi } from './physics';

export interface JapanLiveCamera {
  id: string;
  labelCz: string;
  labelJp: string;
  prefectureCz: string;
  prefectureJp: string;
  lat: number;
  lon: number;
  imageUrl: string;
}

export const JAPAN_LIVE_CAMERAS: JapanLiveCamera[] = [
  {
    id: 'cam_sapporo',
    labelCz: 'Sapporo',
    labelJp: '札幌',
    prefectureCz: 'Hokkaidó',
    prefectureJp: '北海道',
    lat: 43.06,
    lon: 141.35,
    imageUrl: '/src/assets/images/tv_cam_sapporo_hokkaido_1798047663052.jpg',
  },
  {
    id: 'cam_sendai',
    labelCz: 'Sendai',
    labelJp: '仙台',
    prefectureCz: 'Mijagi (Tóhoku)',
    prefectureJp: '宮城・東北',
    lat: 38.27,
    lon: 140.87,
    imageUrl: '/src/assets/images/tv_cam_sendai_tohoku_1798047661567.jpg',
  },
  {
    id: 'cam_tokyo',
    labelCz: 'Tokio',
    labelJp: '東京',
    prefectureCz: 'Kantó',
    prefectureJp: '関東',
    lat: 35.68,
    lon: 139.69,
    imageUrl: '/src/assets/images/tv_sample_city_tokyo_1797976003100.jpg',
  },
  {
    id: 'cam_nagoya',
    labelCz: 'Nagoja',
    labelJp: '名古屋',
    prefectureCz: 'Aiči (Čúbu)',
    prefectureJp: '愛知・中部',
    lat: 35.18,
    lon: 136.91,
    imageUrl: '/src/assets/images/tv_cam_nagoya_chubu_1798047664169.jpg',
  },
  {
    id: 'cam_osaka',
    labelCz: 'Ósaka',
    labelJp: '大阪',
    prefectureCz: 'Kansai',
    prefectureJp: '関西',
    lat: 34.69,
    lon: 135.5,
    imageUrl: '/src/assets/images/tv_cam_osaka_kansai_1798047662257.jpg',
  },
  {
    id: 'cam_fukuoka',
    labelCz: 'Fukuoka',
    labelJp: '福岡',
    prefectureCz: 'Kjúšú',
    prefectureJp: '九州',
    lat: 33.59,
    lon: 130.4,
    imageUrl: '/src/assets/images/tv_cam_fukuoka_kyushu_1798047662182.jpg',
  },
  {
    id: 'cam_naha',
    labelCz: 'Naha',
    labelJp: '那覇',
    prefectureCz: 'Okinawa',
    prefectureJp: '沖縄',
    lat: 26.21,
    lon: 127.68,
    imageUrl: '/src/assets/images/tv_cam_naha_okinawa_1798047662903.jpg',
  },
];

export interface RankedLiveCamera {
  camera: JapanLiveCamera;
  distKm: number;
  pgaGal: number;
  mmi: number;
  /** Physical camera shake amplitude in CSS pixels scaled smoothly from MMI 1..9+ */
  shakePx: number;
}

/**
 * Converts a local shaking intensity (MMI / Shindo-like 1..12) to realistic live camera shake px:
 * - MMI <= 2.2: almost completely still (0.4 - 1.2 px subtle micro-vibration)
 * - MMI 3..4: gentle noticeable sway (2 - 6 px)
 * - MMI 5..6-: strong camera shake (11 - 24 px)
 * - MMI 6+..7: violent shaking (26 - 46 px)
 */
export function mmiToCameraShakePx(mmi: number): number {
  if (mmi <= 1.8) return 0.3;
  if (mmi <= 2.6) return 0.5 + (mmi - 1.8) * 1.1;
  if (mmi <= 4.0) return 1.4 + (mmi - 2.6) * 3.4;
  if (mmi <= 5.5) return 6.2 + (mmi - 4.0) * 6.8;
  if (mmi <= 7.0) return 16.4 + (mmi - 5.5) * 11.5;
  return Math.min(48, 33.6 + (mmi - 7.0) * 6.5);
}

/**
 * Ranks all Japanese regional live cameras by local shaking strength for the given earthquake.
 */
export function rankJapanCamerasForQuake(
  epiLat: number,
  epiLon: number,
  magnitude: number,
  depthKm: number
): RankedLiveCamera[] {
  return JAPAN_LIVE_CAMERAS.map((camera) => {
    const distKm = haversineKm(epiLat, epiLon, camera.lat, camera.lon);
    const pgaGal = estimatePgaGal(magnitude, distKm, depthKm);
    const mmi = pgaToMmi(pgaGal);
    return {
      camera,
      distKm,
      pgaGal,
      mmi,
      shakePx: mmiToCameraShakePx(mmi),
    };
  }).sort((a, b) => b.mmi - a.mmi || a.distKm - b.distKm);
}
