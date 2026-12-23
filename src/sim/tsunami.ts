import { RegionConfig } from './types';
import { isPointInOcean } from './worldGeo';

export type TsunamiLevel = 'none' | 'advisory' | 'warning' | 'major';

export interface TsunamiAssessment {
  level: TsunamiLevel;
  isOffshore: boolean;
  estimatedHeightM: string;
  labelCz: string;
  labelJp: string;
  color: string;
  bgClass: string;
}

export function isEpicenterOffshore(region: RegionConfig, lat: number, lon: number): boolean {
  // Landlocked Central Europe focus has no ocean basin for tsunami warnings
  if (region.id === 'europe' && lon > 6 && lon < 24 && lat > 45.5 && lat < 53.5) {
    return false;
  }
  return isPointInOcean(lat, lon);
}

/**
 * Evaluates official 3-tier Japanese tsunami warning system based on offshore location, magnitude, and depth.
 * - Inland epicenter => NONE
 * - Deep epicenter (> 120 km) => NONE
 * - Offshore Mw >= 7.8 => Major Tsunami Warning (pink/magenta-white)
 * - Offshore Mw >= 6.8 => Tsunami Warning (red)
 * - Offshore Mw >= 5.8 => Tsunami Advisory (yellow)
 */
export function assessTsunamiRisk(
  region: RegionConfig,
  lat: number,
  lon: number,
  magnitude: number,
  depthKm: number
): TsunamiAssessment {
  const isOffshore = isEpicenterOffshore(region, lat, lon);

  if (!isOffshore || depthKm > 120 || magnitude < 5.8) {
    return {
      level: 'none',
      isOffshore,
      estimatedHeightM: '0 m',
      labelCz: 'Bez rizika tsunami',
      labelJp: '津波の心配なし',
      color: '#64748b',
      bgClass: 'bg-slate-600',
    };
  }

  if (magnitude >= 7.8) {
    const h =
      magnitude >= 10.5
        ? '30 m+'
        : magnitude >= 10.0
          ? '20 m+'
          : magnitude >= 8.8
            ? '10 m+'
            : magnitude >= 8.2
              ? '5–10 m'
              : '3–5 m';
    return {
      level: 'major',
      isOffshore,
      estimatedHeightM: h,
      labelCz: 'Velké varování před tsunami',
      labelJp: '大津波警報',
      color: '#ec4899', // pink/magenta
      bgClass: 'bg-pink-600',
    };
  }

  if (magnitude >= 6.8) {
    const h = magnitude >= 7.3 ? '3 m' : '1–3 m';
    return {
      level: 'warning',
      isOffshore,
      estimatedHeightM: h,
      labelCz: 'Varování před tsunami',
      labelJp: '津波警報',
      color: '#ef4444', // red
      bgClass: 'bg-red-600',
    };
  }

  return {
    level: 'advisory',
    isOffshore,
    estimatedHeightM: '0.2–1 m',
    labelCz: 'Upozornění na tsunami',
    labelJp: '津波注意報',
    color: '#facc15', // yellow
    bgClass: 'bg-yellow-400',
  };
}

export interface TsunamiUpgradeChance {
  firstChance: number;
  secondChance: number;
  maxUpgrades: number;
  labelCz: string;
}

/**
 * Estimates the probability that JMA would issue one or two live mid-broadcast
 * tsunami warning upgrades for an offshore earthquake (e.g. 2011 M9.1 or 1960 M9.5).
 */
export function getTsunamiUpgradeChance(
  assessment: TsunamiAssessment,
  magnitude: number
): TsunamiUpgradeChance {
  if (!assessment.isOffshore || assessment.level === 'none' || magnitude < 6.5) {
    return { firstChance: 0, secondChance: 0, maxUpgrades: 0, labelCz: 'Žádná' };
  }
  if (magnitude >= 10.0) {
    return { firstChance: 1.0, secondChance: 1.0, maxUpgrades: 9, labelCz: 'Extrémní (9×)' };
  }
  if (magnitude >= 9.0) {
    return { firstChance: 0.96, secondChance: 0.78, maxUpgrades: 4, labelCz: 'Velmi vysoká' };
  }
  if (magnitude >= 8.2) {
    return { firstChance: 0.85, secondChance: 0.45, maxUpgrades: 3, labelCz: 'Vysoká' };
  }
  if (magnitude >= 7.3) {
    return { firstChance: 0.55, secondChance: 0.15, maxUpgrades: 2, labelCz: 'Střední' };
  }
  return { firstChance: 0.25, secondChance: 0, maxUpgrades: 1, labelCz: 'Nízká' };
}

/**
 * Returns the active tsunami assessment and effective magnitude for a given upgrade stage.
 * When multiple live upgrades are planned (up to 9× for Mw 10.0–10.9), the initial warning
 * starts underestimated and escalates step-by-step up to the true magnitude.
 */
export function getStagedTsunamiAssessment(
  region: RegionConfig,
  lat: number,
  lon: number,
  magnitude: number,
  depthKm: number,
  upgradeStep: number,
  totalPlannedUpgrades: number
): { assessment: TsunamiAssessment; effectiveMagnitude: number } {
  const remaining = Math.max(0, totalPlannedUpgrades - upgradeStep);
  if (totalPlannedUpgrades <= 0 || remaining === 0) {
    return {
      assessment: assessTsunamiRisk(region, lat, lon, magnitude, depthKm),
      effectiveMagnitude: magnitude,
    };
  }

  const startMw =
    magnitude >= 10.0
      ? 6.9
      : magnitude >= 9.0
        ? 7.2
        : magnitude >= 8.0
          ? 6.8
          : magnitude >= 7.3
            ? 6.4
            : Math.max(5.9, magnitude - 0.7);

  const progress = Math.max(0, Math.min(1, upgradeStep / totalPlannedUpgrades));
  const effectiveMw = Number((startMw + (magnitude - startMw) * progress).toFixed(1));

  return {
    assessment: assessTsunamiRisk(region, lat, lon, effectiveMw, depthKm),
    effectiveMagnitude: effectiveMw,
  };
}

/**
 * Pure Japanese localized station/region names for 100% Japanese broadcast mode.
 */
export const STATION_NAMES_JP: Record<string, string> = {
  // Japan
  'jp-spk': '札幌',
  'jp-ksr': '釧路',
  'jp-wkn': '稚内',
  'jp-hkd': '函館',
  'jp-aom': '青森',
  'jp-mrk': '盛岡',
  'jp-akt': '秋田',
  'jp-sdj': '仙台',
  'jp-iwk': 'いわき',
  'jp-ngt': '新潟',
  'jp-mit': '水戸',
  'jp-tyo': '東京',
  'jp-yok': '横浜',
  'jp-chb': '千葉',
  'jp-ngn': '長野',
  'jp-szk': '静岡',
  'jp-knz': '金沢',
  'jp-ngy': '名古屋',
  'jp-osa': '大阪',
  'jp-wky': '和歌山',
  'jp-oky': '岡山',
  'jp-hrs': '広島',
  'jp-mtc': '松江',
  'jp-kch': '高知',
  'jp-mts': '松山',
  'jp-fuk': '福岡',
  'jp-kmm': '熊本',
  'jp-myz': '宮崎',
  'jp-kgs': '鹿児島',
  // Europe (transliterated Japanese)
  'eu-prg': 'プラハ',
  'eu-chb': 'ヘプ',
  'eu-plz': 'プルゼニ',
  'eu-lbc': 'リベレツ',
  'eu-hkr': 'フラデツ',
  'eu-cb': 'ブジェヨヴィツェ',
  'eu-brq': 'ブルノ',
  'eu-osr': 'オストラヴァ',
  'eu-btv': 'ブラチスラヴァ',
  'eu-ksc': 'コシツェ',
  'eu-vie': 'ウィーン',
  'eu-grz': 'グラーツ',
  'eu-inn': 'インスブルック',
  'eu-muc': 'ミュンヘン',
  'eu-dre': 'ドレスデン',
  'eu-ber': 'ベルリン',
  'eu-fra': 'フランクフルト',
  'eu-wro': 'ヴロツワフ',
  'eu-krk': 'クラクフ',
  'eu-poz': 'ポズナン',
  'eu-bud': 'ブダペスト',
  'eu-zur': 'チューリッヒ',
  'eu-mil': 'ミラノ',
  'eu-ven': 'ヴェネツィア',
  'eu-zag': 'ザグレブ',
  'eu-str': 'ストラスブール',
  // World
  'gl-prg': 'プラハ',
  'gl-lon': 'ロンドン',
  'gl-rey': 'レイキャヴィク',
  'gl-rom': 'ローマ',
  'gl-ist': 'イスタンブール',
  'gl-cai': 'カイロ',
  'gl-nbo': 'ナイロビ',
  'gl-cpt': 'ケープタウン',
  'gl-dak': 'ダカール',
  'gl-mow': 'モスクワ',
  'gl-teh': 'テヘラン',
  'gl-del': 'デリー',
  'gl-ktm': 'カトマンズ',
  'gl-bkk': 'バンコク',
  'gl-jkt': 'ジャカルタ',
  'gl-mnl': 'マニラ',
  'gl-bjs': '北京',
  'gl-sel': 'ソウル',
  'gl-tyo': '東京',
  'gl-spk': '札幌',
  'gl-pet': 'カムチャツカ',
  'gl-syd': 'シドニー',
  'gl-per': 'パース',
  'gl-akl': 'オークランド',
  'gl-anc': 'アンカレッジ',
  'gl-sea': 'シアトル',
  'gl-sfo': 'サンフランシスコ',
  'gl-lax': 'ロサンゼルス',
  'gl-nyc': 'ニューヨーク',
  'gl-mia': 'マイアミ',
  'gl-mex': 'メキシコシティ',
  'gl-bog': 'ボゴタ',
  'gl-lim': 'リマ',
  'gl-scl': 'サンティアゴ',
  'gl-bue': 'ブエノスアイレス',
  'gl-sao': 'サンパウロ',
  'gl-hnl': 'ホノルル',
  'gl-fij': 'フィジー',
};

export function localizeLabelToJp(label: string, region: RegionConfig): string {
  // Replace Czech "Oblast <City>" with "<JP City>地方"
  const clean = label.replace(/^Oblast\s+/i, '').trim();
  const st = region.stations.find((s) => s.name.toLowerCase() === clean.toLowerCase());
  if (st && STATION_NAMES_JP[st.id]) {
    return `${STATION_NAMES_JP[st.id]}沖・周辺`;
  }
  return clean === 'Ukázkový otřes' ? '太平洋沿岸' : `${clean}地方`;
}

export function getStationDisplayName(
  stationId: string,
  fallbackName: string,
  lang: 'jp' | 'cz'
): string {
  if (lang === 'jp') {
    return STATION_NAMES_JP[stationId] || fallbackName;
  }
  return fallbackName;
}
