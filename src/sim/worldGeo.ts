import { feature, mesh } from 'topojson-client';
import worldAtlasRaw from 'world-atlas/countries-50m.json';

export interface GeoRing {
  points: [number, number][]; // [lon, lat]
  minLon: number;
  maxLon: number;
  minLat: number;
  maxLat: number;
}

export interface CountryFeature {
  id: string;
  name: string;
  rings: GeoRing[];
  minLon: number;
  maxLon: number;
  minLat: number;
  maxLat: number;
  labelLon: number;
  labelLat: number;
  areaScore: number; // rough bbox area used for label priority
  isCzechia: boolean;
  isJapan: boolean;
  shade: number; // 0..3 subtle land tone variation so neighboring countries read cleanly
}

export interface LineSegmentSet {
  lines: [number, number][][];
}

export interface WorldCity {
  name: string;
  lat: number;
  lon: number;
  tier: 1 | 2 | 3; // 1 = always visible on world overview, 2 = medium zoom, 3 = close zoom
  capital?: boolean;
}

export interface GlobalPlateLine {
  name: string;
  type: 'subduction' | 'transform' | 'rift' | 'thrust';
  points: [number, number][];
}

const COUNTRY_NAME_CZ: Record<string, string> = {
  '203': 'Česko',
  '703': 'Slovensko',
  '276': 'Německo',
  '616': 'Polsko',
  '040': 'Rakousko',
  '348': 'Maďarsko',
  '756': 'Švýcarsko',
  '250': 'Francie',
  '380': 'Itálie',
  '724': 'Španělsko',
  '620': 'Portugalsko',
  '826': 'Velká Británie',
  '372': 'Irsko',
  '528': 'Nizozemsko',
  '056': 'Belgie',
  '208': 'Dánsko',
  '578': 'Norsko',
  '752': 'Švédsko',
  '246': 'Finsko',
  '352': 'Island',
  '804': 'Ukrajina',
  '112': 'Bělorusko',
  '642': 'Rumunsko',
  '100': 'Bulharsko',
  '300': 'Řecko',
  '191': 'Chorvatsko',
  '705': 'Slovinsko',
  '688': 'Srbsko',
  '070': 'Bosna a Herc.',
  '792': 'Turecko',
  '643': 'Rusko',
  '392': 'Japonsko',
  '410': 'Jižní Korea',
  '408': 'KLDR',
  '156': 'Čína',
  '158': 'Tchaj-wan',
  '496': 'Mongolsko',
  '398': 'Kazachstán',
  '356': 'Indie',
  '586': 'Pákistán',
  '004': 'Afghánistán',
  '364': 'Írán',
  '368': 'Irák',
  '682': 'Saúdská Arábie',
  '818': 'Egypt',
  '504': 'Maroko',
  '012': 'Alžírsko',
  '434': 'Libye',
  '710': 'Jihoafrická rep.',
  '566': 'Nigérie',
  '231': 'Etiopie',
  '404': 'Keňa',
  '834': 'Tanzanie',
  '180': 'DR Kongo',
  '024': 'Angola',
  '516': 'Namibie',
  '450': 'Madagaskar',
  '360': 'Indonésie',
  '608': 'Filipíny',
  '704': 'Vietnam',
  '764': 'Thajsko',
  '104': 'Myanmar',
  '458': 'Malajsie',
  '598': 'Papua-Nová Guinea',
  '036': 'Austrálie',
  '554': 'Nový Zéland',
  '840': 'USA',
  '124': 'Kanada',
  '484': 'Mexiko',
  '304': 'Grónsko',
  '076': 'Brazílie',
  '032': 'Argentina',
  '152': 'Chile',
  '604': 'Peru',
  '170': 'Kolumbie',
  '862': 'Venezuela',
  '218': 'Ekvádor',
  '068': 'Bolívie',
  '600': 'Paraguay',
  '858': 'Uruguay',
  '192': 'Kuba',
  '524': 'Nepál',
  '050': 'Bangladéš',
};

function computeRingBbox(coords: number[][]): GeoRing {
  let minLon = Infinity;
  let maxLon = -Infinity;
  let minLat = Infinity;
  let maxLat = -Infinity;
  const points: [number, number][] = new Array(coords.length);
  for (let i = 0; i < coords.length; i++) {
    const lon = coords[i][0];
    const lat = coords[i][1];
    points[i] = [lon, lat];
    if (lon < minLon) minLon = lon;
    if (lon > maxLon) maxLon = lon;
    if (lat < minLat) minLat = lat;
    if (lat > maxLat) maxLat = lat;
  }
  return { points, minLon, maxLon, minLat, maxLat };
}

function hashIdToShade(id: string): number {
  let h = 0;
  for (let i = 0; i < id.length; i++) {
    h = (h * 31 + id.charCodeAt(i)) | 0;
  }
  return Math.abs(h) % 4;
}

// Parse world-atlas TopoJSON once at startup (241 crisp 1:50m countries)
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const topology = worldAtlasRaw as any;
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const countriesGeo = feature(topology, topology.objects.countries) as any;

export const WORLD_COUNTRIES: CountryFeature[] = (() => {
  const out: CountryFeature[] = [];
  for (const f of countriesGeo.features || []) {
    const id = String(f.id ?? '');
    const geom = f.geometry;
    if (!geom) continue;

    const rawPolys: number[][][][] =
      geom.type === 'Polygon'
        ? [geom.coordinates]
        : geom.type === 'MultiPolygon'
          ? geom.coordinates
          : [];

    const rings: GeoRing[] = [];
    let minLon = Infinity;
    let maxLon = -Infinity;
    let minLat = Infinity;
    let maxLat = -Infinity;
    let bestRing: GeoRing | null = null;
    let bestRingArea = -1;

    for (const poly of rawPolys) {
      const outer = poly[0];
      if (!outer || outer.length < 3) continue;
      const ring = computeRingBbox(outer);
      rings.push(ring);

      const rArea = Math.min(80, ring.maxLon - ring.minLon) * (ring.maxLat - ring.minLat);
      if (rArea > bestRingArea) {
        bestRingArea = rArea;
        bestRing = ring;
      }

      if (ring.minLon < minLon) minLon = ring.minLon;
      if (ring.maxLon > maxLon) maxLon = ring.maxLon;
      if (ring.minLat < minLat) minLat = ring.minLat;
      if (ring.maxLat > maxLat) maxLat = ring.maxLat;
    }

    if (rings.length === 0) continue;

    // Avoid labeling antimeridian-crossing Russia/USA in the middle of the Atlantic
    const labelRing = bestRing || rings[0];
    let labelLon = (labelRing.minLon + labelRing.maxLon) / 2;
    let labelLat = (labelRing.minLat + labelRing.maxLat) / 2;
    if (id === '643') {
      labelLon = 92;
      labelLat = 62;
    } else if (id === '840') {
      labelLon = -99;
      labelLat = 39;
    } else if (id === '250') {
      labelLon = 2.4;
      labelLat = 46.8;
    } else if (id === '578') {
      labelLon = 9.5;
      labelLat = 61.5;
    } else if (id === '392') {
      labelLon = 138.8;
      labelLat = 36.2;
    }

    const czName = COUNTRY_NAME_CZ[id] || String(f.properties?.name || '');

    out.push({
      id,
      name: czName,
      rings,
      minLon,
      maxLon,
      minLat,
      maxLat,
      labelLon,
      labelLat,
      areaScore: bestRingArea,
      isCzechia: id === '203',
      isJapan: id === '392',
      shade: hashIdToShade(id),
    });
  }
  return out.sort((a, b) => b.areaScore - a.areaScore);
})();

// Precomputed crisp shared internal country borders (never double-drawn!)
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const internalBordersMesh = mesh(topology, topology.objects.countries, (a: any, b: any) => a !== b);
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const coastlinesMesh = mesh(topology, topology.objects.countries, (a: any, b: any) => a === b);

export const WORLD_INTERNAL_BORDERS: LineSegmentSet = {
  lines: ((internalBordersMesh?.coordinates || []) as [number, number][][]),
};

export const WORLD_COASTLINES: LineSegmentSet = {
  lines: ((coastlinesMesh?.coordinates || []) as [number, number][][]),
};

/**
 * Curated major cities worldwide with tiered zoom visibility for clean, overlap-free labels.
 */
export const WORLD_CITIES: WorldCity[] = [
  // Europe & Czechia
  { name: 'Praha', lat: 50.08, lon: 14.44, tier: 1, capital: true },
  { name: 'Brno', lat: 49.19, lon: 16.61, tier: 3 },
  { name: 'Ostrava', lat: 49.82, lon: 18.26, tier: 3 },
  { name: 'Plzeň', lat: 49.74, lon: 13.38, tier: 3 },
  { name: 'Bratislava', lat: 48.15, lon: 17.11, tier: 2, capital: true },
  { name: 'Vídeň', lat: 48.21, lon: 16.37, tier: 2, capital: true },
  { name: 'Berlín', lat: 52.52, lon: 13.41, tier: 2, capital: true },
  { name: 'Mnichov', lat: 48.14, lon: 11.58, tier: 3 },
  { name: 'Varšava', lat: 52.23, lon: 21.01, tier: 2, capital: true },
  { name: 'Krakov', lat: 50.06, lon: 19.94, tier: 3 },
  { name: 'Budapešť', lat: 47.50, lon: 19.04, tier: 2, capital: true },
  { name: 'Londýn', lat: 51.51, lon: -0.13, tier: 1, capital: true },
  { name: 'Paříž', lat: 48.86, lon: 2.35, tier: 1, capital: true },
  { name: 'Madrid', lat: 40.42, lon: -3.70, tier: 2, capital: true },
  { name: 'Lisabon', lat: 38.72, lon: -9.14, tier: 2, capital: true },
  { name: 'Řím', lat: 41.90, lon: 12.50, tier: 2, capital: true },
  { name: 'Milán', lat: 45.46, lon: 9.19, tier: 3 },
  { name: 'Curych', lat: 47.37, lon: 8.54, tier: 3 },
  { name: 'Athény', lat: 37.98, lon: 23.73, tier: 2, capital: true },
  { name: 'Záhřeb', lat: 45.81, lon: 15.98, tier: 3, capital: true },
  { name: 'Bělehrad', lat: 44.79, lon: 20.45, tier: 3, capital: true },
  { name: 'Bukurešť', lat: 44.43, lon: 26.10, tier: 2, capital: true },
  { name: 'Kyjev', lat: 50.45, lon: 30.52, tier: 2, capital: true },
  { name: 'Stockholm', lat: 59.33, lon: 18.07, tier: 2, capital: true },
  { name: 'Oslo', lat: 59.91, lon: 10.75, tier: 2, capital: true },
  { name: 'Helsinky', lat: 60.17, lon: 24.94, tier: 2, capital: true },
  { name: 'Reykjavík', lat: 64.15, lon: -21.94, tier: 1, capital: true },
  { name: 'Amsterdam', lat: 52.37, lon: 4.90, tier: 3, capital: true },
  { name: 'Istanbul', lat: 41.01, lon: 28.98, tier: 1 },
  { name: 'Ankara', lat: 39.93, lon: 32.86, tier: 2, capital: true },
  { name: 'Moskva', lat: 55.75, lon: 37.62, tier: 1, capital: true },

  // Asia & Japan
  { name: 'Tokio', lat: 35.68, lon: 139.77, tier: 1, capital: true },
  { name: 'Ósaka', lat: 34.69, lon: 135.50, tier: 2 },
  { name: 'Sapporo', lat: 43.06, lon: 141.35, tier: 2 },
  { name: 'Sendai', lat: 38.27, lon: 140.87, tier: 3 },
  { name: 'Nagoja', lat: 35.18, lon: 136.91, tier: 3 },
  { name: 'Hirošima', lat: 34.39, lon: 132.46, tier: 3 },
  { name: 'Fukuoka', lat: 33.59, lon: 130.40, tier: 2 },
  { name: 'Naha', lat: 26.21, lon: 127.68, tier: 3 },
  { name: 'Soul', lat: 37.57, lon: 126.98, tier: 2, capital: true },
  { name: 'Peking', lat: 39.90, lon: 116.40, tier: 1, capital: true },
  { name: 'Šanghaj', lat: 31.23, lon: 121.47, tier: 2 },
  { name: 'Tchaj-pej', lat: 25.03, lon: 121.57, tier: 2, capital: true },
  { name: 'Hongkong', lat: 22.32, lon: 114.17, tier: 2 },
  { name: 'Manila', lat: 14.60, lon: 120.98, tier: 1, capital: true },
  { name: 'Jakarta', lat: -6.21, lon: 106.85, tier: 1, capital: true },
  { name: 'Bangkok', lat: 13.76, lon: 100.50, tier: 2, capital: true },
  { name: 'Singapur', lat: 1.35, lon: 103.82, tier: 2, capital: true },
  { name: 'Nové Dillí', lat: 28.61, lon: 77.21, tier: 1, capital: true },
  { name: 'Bombaj', lat: 19.08, lon: 72.88, tier: 2 },
  { name: 'Káthmándú', lat: 27.72, lon: 85.32, tier: 2, capital: true },
  { name: 'Teherán', lat: 35.69, lon: 51.39, tier: 1, capital: true },
  { name: 'Dubaj', lat: 25.20, lon: 55.27, tier: 2 },
  { name: 'Rijád', lat: 24.71, lon: 46.68, tier: 2, capital: true },
  { name: 'Kamčatka', lat: 53.02, lon: 158.65, tier: 2 },
  { name: 'Novosibirsk', lat: 55.01, lon: 82.93, tier: 2 },
  { name: 'Vladivostok', lat: 43.12, lon: 131.89, tier: 2 },

  // Africa
  { name: 'Káhira', lat: 30.04, lon: 31.24, tier: 1, capital: true },
  { name: 'Casablanca', lat: 33.57, lon: -7.59, tier: 2 },
  { name: 'Alžír', lat: 36.75, lon: 3.06, tier: 2, capital: true },
  { name: 'Lagos', lat: 6.52, lon: 3.38, tier: 2 },
  { name: 'Dakar', lat: 14.72, lon: -17.47, tier: 2, capital: true },
  { name: 'Nairobi', lat: -1.29, lon: 36.82, tier: 1, capital: true },
  { name: 'Addis Abeba', lat: 9.03, lon: 38.75, tier: 2, capital: true },
  { name: 'Johannesburg', lat: -26.20, lon: 28.04, tier: 2 },
  { name: 'Kapské Město', lat: -33.92, lon: 18.42, tier: 1 },

  // Americas
  { name: 'New York', lat: 40.71, lon: -74.01, tier: 1 },
  { name: 'Washington', lat: 38.91, lon: -77.04, tier: 2, capital: true },
  { name: 'Toronto', lat: 43.65, lon: -79.38, tier: 2 },
  { name: 'Chicago', lat: 41.88, lon: -87.63, tier: 2 },
  { name: 'Miami', lat: 25.76, lon: -80.19, tier: 2 },
  { name: 'Los Angeles', lat: 34.05, lon: -118.24, tier: 1 },
  { name: 'San Francisco', lat: 37.77, lon: -122.42, tier: 2 },
  { name: 'Seattle', lat: 47.61, lon: -122.33, tier: 2 },
  { name: 'Anchorage', lat: 61.22, lon: -149.90, tier: 1 },
  { name: 'Vancouver', lat: 49.28, lon: -123.12, tier: 2 },
  { name: 'Honolulu', lat: 21.31, lon: -157.86, tier: 1 },
  { name: 'Ciudad de México', lat: 19.43, lon: -99.13, tier: 1, capital: true },
  { name: 'Havana', lat: 23.11, lon: -82.37, tier: 2, capital: true },
  { name: 'Bogotá', lat: 4.71, lon: -74.07, tier: 2, capital: true },
  { name: 'Quito', lat: -0.18, lon: -78.47, tier: 2, capital: true },
  { name: 'Lima', lat: -12.05, lon: -77.04, tier: 1, capital: true },
  { name: 'Santiago', lat: -33.45, lon: -70.67, tier: 1, capital: true },
  { name: 'Buenos Aires', lat: -34.60, lon: -58.38, tier: 1, capital: true },
  { name: 'São Paulo', lat: -23.55, lon: -46.63, tier: 1 },
  { name: 'Rio de Janeiro', lat: -22.91, lon: -43.17, tier: 2 },
  { name: 'Brasília', lat: -15.79, lon: -47.88, tier: 2, capital: true },

  // Oceania
  { name: 'Sydney', lat: -33.87, lon: 151.21, tier: 1 },
  { name: 'Melbourne', lat: -37.81, lon: 144.96, tier: 2 },
  { name: 'Perth', lat: -31.95, lon: 115.86, tier: 2 },
  { name: 'Auckland', lat: -36.85, lon: 174.76, tier: 1 },
  { name: 'Wellington', lat: -41.29, lon: 174.78, tier: 2, capital: true },
  { name: 'Port Moresby', lat: -9.44, lon: 147.18, tier: 2, capital: true },
];

/**
 * Major global tectonic plate boundaries (simplified USGS plate boundary dataset).
 */
export const GLOBAL_TECTONIC_PLATES: GlobalPlateLine[] = [
  // Pacific Ring of Fire (West: Aleutians -> Kamchatka -> Japan -> Philippines -> Indonesia)
  {
    name: 'Aleutský příkop',
    type: 'subduction',
    points: [
      [-150, 59], [-156, 55], [-164, 53], [-172, 51.5], [-179, 51.8],
    ],
  },
  {
    name: 'Kurilsko-kamčatský a japonský příkop',
    type: 'subduction',
    points: [
      [179, 51.8], [168, 53.5], [161, 52.5], [156, 48.0], [148, 43.2],
      [144.5, 41.5], [143.6, 38.2], [142.3, 35.0], [142.0, 31.0], [145.5, 22.0], [146.5, 13.5],
    ],
  },
  {
    name: 'Příkop Nankai a Rjúkjú',
    type: 'subduction',
    points: [
      [140.0, 34.5], [137.0, 33.0], [133.5, 32.0], [130.5, 30.0], [126.0, 25.0], [122.0, 22.0],
    ],
  },
  {
    name: 'Filipínský a sundský příkop',
    type: 'subduction',
    points: [
      [122.5, 21.0], [125.5, 14.0], [127.0, 6.0], [129.0, 0.5], [131.5, -3.5],
      [122.0, -9.8], [114.0, -10.4], [105.0, -8.5], [97.5, -1.0], [92.5, 8.5], [94.0, 17.5],
    ],
  },
  {
    name: 'Tonga-Kermadec a Nový Zéland',
    type: 'subduction',
    points: [
      [148, -6.5], [158, -10.5], [166, -15.5], [174, -18.5], [178, -24.0],
      [-175, -18.0], [-177, -28.0], [-179, -35.0], [175, -40.5], [168, -45.5],
    ],
  },
  // Pacific Ring of Fire (East: Alaska -> San Andreas -> Central America -> Andes)
  {
    name: 'Kaskádie a San Andreas',
    type: 'transform',
    points: [
      [-149, 60], [-141, 59], [-135, 55], [-128, 49.5], [-125, 42.5],
      [-122.8, 38.0], [-120.2, 35.5], [-115.5, 32.5], [-111.0, 25.0], [-104.5, 18.0],
    ],
  },
  {
    name: 'Středoamerický příkop',
    type: 'subduction',
    points: [
      [-105, 18.5], [-98, 15.8], [-92, 13.5], [-86, 10.2], [-80, 6.5],
    ],
  },
  {
    name: 'Andský příkop (Peru–Chile)',
    type: 'subduction',
    points: [
      [-80, 5.5], [-81.5, -2.5], [-79.0, -10.5], [-74.5, -17.5], [-72.0, -25.0],
      [-72.8, -33.0], [-74.5, -42.0], [-75.5, -51.0],
    ],
  },
  // Alpine–Himalayan belt
  {
    name: 'Alpsko-himálajské pásmo',
    type: 'thrust',
    points: [
      [-9.5, 36.2], [-2.0, 36.5], [6.5, 37.0], [12.5, 40.5], [10.0, 46.2], [16.5, 47.0],
      [20.5, 41.5], [24.0, 35.8], [30.5, 36.5], [37.5, 37.4], [44.0, 38.8], [51.0, 36.0],
      [60.0, 29.0], [67.0, 25.5], [73.5, 34.0], [82.0, 29.2], [90.0, 27.0], [95.0, 21.5],
    ],
  },
  // Mid-Atlantic Ridge
  {
    name: 'Středoatlantský hřbet',
    type: 'rift',
    points: [
      [-16, 70], [-19, 64.5], [-28, 52], [-31, 40], [-42, 28], [-45, 16],
      [-32, 4], [-18, -3], [-14, -15], [-13, -28], [-11, -40], [-4, -52],
    ],
  },
  // East African Rift
  {
    name: 'Východoafrický příkop',
    type: 'rift',
    points: [
      [35, 31], [38, 22], [41, 13], [39, 5], [36, -3], [35, -13], [36, -23],
    ],
  },
  // Indian Ocean Ridge
  {
    name: 'Indický středooceánský hřbet',
    type: 'rift',
    points: [
      [43, 12], [58, 12], [65, -2], [69, -15], [74, -26], [85, -38], [105, -45], [130, -50],
    ],
  },
];

function pointInRing(lon: number, lat: number, ring: GeoRing): boolean {
  if (lon < ring.minLon || lon > ring.maxLon || lat < ring.minLat || lat > ring.maxLat) {
    return false;
  }
  const pts = ring.points;
  let inside = false;
  for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
    const xi = pts[i][0];
    const yi = pts[i][1];
    const xj = pts[j][0];
    const yj = pts[j][1];
    const intersect =
      yi > lat !== yj > lat && lon < ((xj - xi) * (lat - yi)) / (yj - yi + 1e-12) + xi;
    if (intersect) inside = !inside;
  }
  return inside;
}

/**
 * Exact real-world offshore check against 241 real 1:50m country polygons.
 */
export function isPointInOcean(lat: number, lon: number): boolean {
  for (const c of WORLD_COUNTRIES) {
    if (lon < c.minLon || lon > c.maxLon || lat < c.minLat || lat > c.maxLat) continue;
    for (const r of c.rings) {
      if (pointInRing(lon, lat, r)) return false;
    }
  }
  return true;
}
