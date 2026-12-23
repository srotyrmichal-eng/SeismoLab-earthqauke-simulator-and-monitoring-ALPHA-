import { LatLon, RegionConfig, RegionId } from './types';

export const REGIONS: Record<RegionId, RegionConfig> = {
  japan: {
    id: 'japan',
    label: 'Japonsko',
    shortLabel: 'JP',
    subtitle: 'Subdukční zóna Tichého oceánu a příkop Nankai',
    bounds: {
      minLon: 127.0,
      maxLon: 147.8,
      minLat: 29.8,
      maxLat: 46.2,
    },
    defaultEpicenter: { lat: 37.8, lon: 142.1 },
    defaultTargetStationId: 'jp-tyo',
    defaultMagnitude: 7.4,
    defaultDepthKm: 28,
    defaultTimeScale: 4,
    maxWaveRadiusKm: 2400,
    gridStepDeg: 2,
    scaleBarKm: 200,
    land: [
      // Hokkaido
      {
        points: [
          [140.1, 41.5], [140.6, 41.4], [141.3, 41.8], [142.0, 42.0], [143.2, 42.1],
          [143.9, 42.8], [144.8, 43.0], [145.6, 43.4], [145.3, 44.3], [144.2, 44.1],
          [143.0, 44.6], [141.9, 45.5], [141.5, 45.3], [141.6, 44.2], [141.3, 43.2],
          [140.4, 43.1], [139.9, 42.4], [140.1, 41.5],
        ],
      },
      // Honshu
      {
        points: [
          [140.3, 41.2], [141.1, 41.4], [141.5, 40.9], [142.0, 39.8], [141.7, 38.7],
          [141.2, 38.2], [141.0, 37.4], [140.9, 36.4], [140.8, 35.7], [140.1, 35.0],
          [139.8, 35.4], [139.1, 34.7], [138.2, 34.6], [137.1, 34.7], [136.0, 33.6],
          [135.2, 33.5], [134.9, 34.5], [133.9, 34.5], [132.4, 34.3], [131.0, 34.0],
          [130.9, 34.4], [131.8, 34.9], [132.8, 35.5], [134.3, 35.6], [135.6, 35.7],
          [136.6, 36.7], [137.2, 37.5], [136.7, 37.3], [137.4, 36.9], [138.6, 37.3],
          [139.2, 38.1], [139.7, 38.8], [139.9, 39.7], [139.8, 40.5], [140.3, 41.2],
        ],
      },
      // Shikoku
      {
        points: [
          [132.1, 33.1], [133.0, 32.8], [134.2, 33.3], [134.7, 33.9], [134.3, 34.3],
          [133.1, 34.1], [132.4, 33.7], [132.1, 33.1],
        ],
      },
      // Kyushu
      {
        points: [
          [129.8, 32.8], [130.1, 31.5], [130.6, 31.0], [131.3, 31.4], [131.8, 32.5],
          [131.9, 33.4], [131.1, 33.9], [130.1, 33.6], [129.6, 33.2], [129.8, 32.8],
        ],
      },
      // Okinawa
      {
        points: [
          [127.6, 26.1], [128.3, 26.8], [128.1, 26.9], [127.5, 26.2], [127.6, 26.1],
        ],
      },
      // Korean peninsula eastern edge (context)
      {
        points: [
          [126.0, 34.5], [127.9, 34.9], [129.1, 35.1], [129.5, 36.2], [129.3, 37.5],
          [128.4, 38.7], [127.6, 39.9], [129.7, 41.3], [130.9, 42.3], [133.5, 43.2],
          [135.8, 44.3], [137.8, 46.5], [126.0, 46.5], [126.0, 34.5],
        ],
      },
      // Sakhalin south tip (context)
      {
        points: [
          [141.9, 46.6], [142.3, 45.9], [143.5, 46.0], [143.7, 46.6], [141.9, 46.6],
        ],
      },
    ],
    faults: [
      {
        name: 'Japonský příkop',
        type: 'subduction',
        points: [
          [144.8, 41.5], [144.3, 39.8], [143.7, 38.2], [143.0, 36.7], [142.4, 35.2], [142.0, 34.0],
        ],
      },
      {
        name: 'Příkop Nankai',
        type: 'subduction',
        points: [
          [139.6, 34.2], [138.0, 33.4], [136.1, 32.8], [134.3, 32.2], [132.5, 31.3], [131.5, 30.2],
        ],
      },
      {
        name: 'Kurilský příkop',
        type: 'subduction',
        points: [
          [144.8, 41.5], [146.5, 42.4], [148.2, 43.5],
        ],
      },
      {
        name: 'Středová tektonická linie',
        type: 'transform',
        points: [
          [139.0, 35.6], [137.3, 35.0], [135.7, 34.3], [134.0, 34.0], [132.2, 33.4], [130.8, 32.8],
        ],
      },
    ],
    stations: [
      { id: 'jp-spk', code: 'HOK-01', name: 'Sapporo', lat: 43.06, lon: 141.35, isMajorCity: true },
      { id: 'jp-ksr', code: 'HOK-02', name: 'Kuširo', lat: 42.98, lon: 144.38 },
      { id: 'jp-wkn', code: 'HOK-03', name: 'Wakkanai', lat: 45.41, lon: 141.67 },
      { id: 'jp-hkd', code: 'HOK-04', name: 'Hakodate', lat: 41.77, lon: 140.73 },
      { id: 'jp-aom', code: 'TOH-01', name: 'Aomori', lat: 40.82, lon: 140.74 },
      { id: 'jp-mrk', code: 'TOH-02', name: 'Morioka', lat: 39.70, lon: 141.15 },
      { id: 'jp-akt', code: 'TOH-03', name: 'Akita', lat: 39.72, lon: 140.10 },
      { id: 'jp-sdj', code: 'TOH-04', name: 'Sendai', lat: 38.27, lon: 140.87, isMajorCity: true },
      { id: 'jp-iwk', code: 'TOH-05', name: 'Iwaki', lat: 37.05, lon: 140.89 },
      { id: 'jp-ngt', code: 'CHB-01', name: 'Niigata', lat: 37.91, lon: 139.04 },
      { id: 'jp-mit', code: 'KNT-01', name: 'Mito', lat: 36.37, lon: 140.47 },
      { id: 'jp-tyo', code: 'KNT-02', name: 'Tokio', lat: 35.68, lon: 139.77, isMajorCity: true },
      { id: 'jp-yok', code: 'KNT-03', name: 'Jokohama', lat: 35.44, lon: 139.64 },
      { id: 'jp-chb', code: 'KNT-04', name: 'Čiba', lat: 35.61, lon: 140.12 },
      { id: 'jp-ngn', code: 'CHB-02', name: 'Nagano', lat: 36.65, lon: 138.18 },
      { id: 'jp-szk', code: 'CHB-03', name: 'Šizuoka', lat: 34.98, lon: 138.38 },
      { id: 'jp-knz', code: 'CHB-04', name: 'Kanazawa', lat: 36.56, lon: 136.66 },
      { id: 'jp-ngy', code: 'CHB-05', name: 'Nagoja', lat: 35.18, lon: 136.91, isMajorCity: true },
      { id: 'jp-osa', code: 'KNS-01', name: 'Ósaka', lat: 34.69, lon: 135.50, isMajorCity: true },
      { id: 'jp-wky', code: 'KNS-02', name: 'Wakajama', lat: 34.23, lon: 135.17 },
      { id: 'jp-oky', code: 'CHG-01', name: 'Okajama', lat: 34.66, lon: 133.92 },
      { id: 'jp-hrs', code: 'CHG-02', name: 'Hirošima', lat: 34.39, lon: 132.46, isMajorCity: true },
      { id: 'jp-mtc', code: 'CHG-03', name: 'Macue', lat: 35.47, lon: 133.05 },
      { id: 'jp-kch', code: 'SHK-01', name: 'Kóči', lat: 33.56, lon: 133.53 },
      { id: 'jp-mts', code: 'SHK-02', name: 'Macujama', lat: 33.84, lon: 132.77 },
      { id: 'jp-fuk', code: 'KYU-01', name: 'Fukuoka', lat: 33.59, lon: 130.40, isMajorCity: true },
      { id: 'jp-kmm', code: 'KYU-02', name: 'Kumamoto', lat: 32.80, lon: 130.71 },
      { id: 'jp-myz', code: 'KYU-03', name: 'Mijazaki', lat: 31.91, lon: 131.42 },
      { id: 'jp-kgs', code: 'KYU-04', name: 'Kagošima', lat: 31.60, lon: 130.56 },
    ],
    presets: [
      {
        name: 'Tóhoku Megathrust',
        lat: 38.2,
        lon: 142.4,
        magnitude: 9.0,
        depthKm: 24,
        description: 'Mohutný subdukční otřes v Japonském příkopu',
      },
      {
        name: 'Nankai Trough',
        lat: 33.1,
        lon: 136.4,
        magnitude: 8.2,
        depthKm: 20,
        description: 'Silné zemětřesení ohrožující Ósaku a Nagoju',
      },
      {
        name: 'Tokio (hluboké)',
        lat: 35.6,
        lon: 140.1,
        magnitude: 6.4,
        depthKm: 75,
        description: 'Hlubší zlom přímo pod metropolitní oblastí',
      },
    ],
  },

  europe: {
    id: 'europe',
    label: 'Střední Evropa',
    shortLabel: 'EU',
    subtitle: 'Český masiv, Chebská pánev, Alpy a Vídeňská pánev',
    bounds: {
      minLon: 5.5,
      maxLon: 24.5,
      minLat: 44.2,
      maxLat: 54.4,
    },
    defaultEpicenter: { lat: 50.25, lon: 12.45 },
    defaultTargetStationId: 'eu-prg',
    defaultMagnitude: 5.6,
    defaultDepthKm: 12,
    defaultTimeScale: 3,
    maxWaveRadiusKm: 1800,
    gridStepDeg: 2,
    scaleBarKm: 150,
    land: [
      // Mainland Europe silhouette filling view nicely
      {
        points: [
          [4.0, 51.0], [5.1, 52.8], [6.9, 53.4], [8.6, 53.9], [8.5, 55.2], [11.5, 55.2],
          [11.0, 54.4], [12.1, 54.2], [14.3, 53.9], [16.5, 54.5], [18.8, 54.8], [21.0, 54.7],
          [26.0, 54.7], [26.0, 44.0], [18.4, 44.0], [16.5, 43.9], [14.9, 44.9], [13.7, 45.7],
          [12.3, 45.4], [12.6, 44.1], [10.4, 43.7], [8.9, 44.4], [7.3, 43.7], [4.0, 43.7],
          [4.0, 51.0],
        ],
      },
    ],
    borders: [
      // Czech Republic
      {
        highlight: true,
        points: [
          [12.10, 50.25], [12.38, 50.32], [13.02, 50.45], [13.72, 50.72], [14.25, 50.88],
          [14.82, 50.85], [15.48, 50.78], [16.22, 50.62], [16.78, 50.25], [17.45, 50.32],
          [18.15, 49.98], [18.86, 49.55], [18.12, 49.15], [17.42, 48.88], [16.95, 48.62],
          [16.08, 48.75], [15.05, 48.95], [14.32, 48.62], [13.78, 48.82], [13.22, 49.12],
          [12.65, 49.58], [12.35, 49.95], [12.10, 50.25],
        ],
      },
      // Slovakia (approximate)
      {
        points: [
          [16.95, 48.62], [17.42, 48.88], [18.12, 49.15], [18.86, 49.55], [19.85, 49.25],
          [21.25, 49.40], [22.56, 49.08], [22.15, 48.45], [20.55, 48.55], [18.85, 47.82],
          [17.16, 48.02], [16.95, 48.62],
        ],
      },
      // Austria (approximate)
      {
        points: [
          [9.53, 47.52], [10.45, 47.55], [12.18, 47.62], [12.92, 48.05], [13.78, 48.82],
          [14.32, 48.62], [15.05, 48.95], [16.08, 48.75], [16.95, 48.62], [17.16, 48.02],
          [16.32, 47.02], [15.10, 46.62], [13.68, 46.54], [12.15, 46.92], [10.45, 46.85],
          [9.53, 47.52],
        ],
      },
      // Germany / Poland / Alps rough dividers
      {
        points: [
          [14.3, 53.9], [14.38, 52.8], [14.82, 51.4], [14.82, 50.85],
        ],
      },
      {
        points: [
          [6.1, 49.5], [7.55, 49.0], [7.62, 47.6], [9.53, 47.52],
        ],
      },
      {
        points: [
          [18.86, 49.55], [19.85, 49.25], [21.25, 49.40], [22.56, 49.08],
        ],
      },
      {
        points: [
          [10.45, 46.85], [12.15, 46.92], [13.68, 46.54], [15.10, 46.62],
        ],
      },
    ],
    faults: [
      {
        name: 'Chebsko-Vogtlandský zlom',
        type: 'rift',
        points: [
          [12.05, 49.95], [12.42, 50.25], [12.68, 50.52], [13.15, 50.72],
        ],
      },
      {
        name: 'Sudetský okrajový zlom',
        type: 'transform',
        points: [
          [15.65, 51.15], [16.52, 50.72], [17.28, 50.22], [17.85, 49.85],
        ],
      },
      {
        name: 'Vídeňsko-murzský zlom',
        type: 'thrust',
        points: [
          [15.15, 47.25], [15.95, 47.72], [16.65, 48.22], [17.32, 48.68], [18.12, 49.05],
        ],
      },
      {
        name: 'Alpská fronta',
        type: 'thrust',
        points: [
          [7.8, 45.8], [9.9, 46.3], [11.8, 46.6], [13.7, 46.5], [15.5, 46.2],
        ],
      },
      {
        name: 'Rýnský prolom',
        type: 'rift',
        points: [
          [7.6, 47.6], [7.8, 48.8], [8.3, 49.9],
        ],
      },
    ],
    stations: [
      { id: 'eu-prg', code: 'CZ-PRG', name: 'Praha', lat: 50.08, lon: 14.44, isMajorCity: true },
      { id: 'eu-chb', code: 'CZ-NKC', name: 'Cheb (Nový Kostel)', lat: 50.23, lon: 12.45 },
      { id: 'eu-plz', code: 'CZ-PLZ', name: 'Plzeň', lat: 49.74, lon: 13.38 },
      { id: 'eu-lbc', code: 'CZ-LBC', name: 'Liberec', lat: 50.77, lon: 15.06 },
      { id: 'eu-hkr', code: 'CZ-HKR', name: 'Hradec Králové', lat: 50.21, lon: 15.83 },
      { id: 'eu-cb', code: 'CZ-CBU', name: 'České Budějovice', lat: 48.97, lon: 14.47 },
      { id: 'eu-brq', code: 'CZ-BRQ', name: 'Brno', lat: 49.20, lon: 16.61, isMajorCity: true },
      { id: 'eu-osr', code: 'CZ-OSR', name: 'Ostrava', lat: 49.82, lon: 18.26, isMajorCity: true },
      { id: 'eu-btv', code: 'SK-BTS', name: 'Bratislava', lat: 48.15, lon: 17.11, isMajorCity: true },
      { id: 'eu-ksc', code: 'SK-KSC', name: 'Košice', lat: 48.72, lon: 21.26 },
      { id: 'eu-vie', code: 'AT-VIE', name: 'Vídeň', lat: 48.21, lon: 16.37, isMajorCity: true },
      { id: 'eu-grz', code: 'AT-GRZ', name: 'Štýrský Hradec', lat: 47.07, lon: 15.44 },
      { id: 'eu-inn', code: 'AT-INN', name: 'Innsbruck', lat: 47.27, lon: 11.40 },
      { id: 'eu-muc', code: 'DE-MUC', name: 'Mnichov', lat: 48.14, lon: 11.58, isMajorCity: true },
      { id: 'eu-dre', code: 'DE-DRE', name: 'Drážďany', lat: 51.05, lon: 13.74 },
      { id: 'eu-ber', code: 'DE-BER', name: 'Berlín', lat: 52.52, lon: 13.40, isMajorCity: true },
      { id: 'eu-fra', code: 'DE-FRA', name: 'Frankfurt', lat: 50.11, lon: 8.68 },
      { id: 'eu-wro', code: 'PL-WRO', name: 'Vratislav', lat: 51.11, lon: 17.04 },
      { id: 'eu-krk', code: 'PL-KRK', name: 'Krakov', lat: 50.06, lon: 19.95, isMajorCity: true },
      { id: 'eu-poz', code: 'PL-POZ', name: 'Poznaň', lat: 52.41, lon: 16.93 },
      { id: 'eu-bud', code: 'HU-BUD', name: 'Budapešť', lat: 47.50, lon: 19.04, isMajorCity: true },
      { id: 'eu-zur', code: 'CH-ZUR', name: 'Curych', lat: 47.37, lon: 8.54 },
      { id: 'eu-mil', code: 'IT-MIL', name: 'Milán', lat: 45.46, lon: 9.19, isMajorCity: true },
      { id: 'eu-ven', code: 'IT-VEN', name: 'Benátky', lat: 45.44, lon: 12.33 },
      { id: 'eu-zag', code: 'HR-ZAG', name: 'Záhřeb', lat: 45.81, lon: 15.98 },
      { id: 'eu-str', code: 'FR-STR', name: 'Štrasburk', lat: 48.57, lon: 7.75 },
    ],
    presets: [
      {
        name: 'Chebský roj (silný)',
        lat: 50.25,
        lon: 12.45,
        magnitude: 5.5,
        depthKm: 10,
        description: 'Mělké zemětřesení v západočeské zlomové zóně',
      },
      {
        name: 'Vídeňská pánev',
        lat: 48.10,
        lon: 16.65,
        magnitude: 6.1,
        depthKm: 14,
        description: 'Historicky známý zlom mezi Vídní a Bratislavou',
      },
      {
        name: 'Severní Itálie (Alpy)',
        lat: 46.32,
        lon: 13.08,
        magnitude: 6.8,
        depthKm: 18,
        description: 'Silný alpský otřes pocítitelný až v Česku',
      },
    ],
  },

  world: {
    id: 'world',
    label: 'Svět',
    shortLabel: 'GL',
    subtitle: 'Globální síť stanic a Ohnivý kruh (GlobalQuake mód)',
    bounds: {
      minLon: -175,
      maxLon: 175,
      minLat: -58,
      maxLat: 74,
    },
    defaultEpicenter: { lat: 35.5, lon: 141.0 },
    defaultTargetStationId: 'gl-tyo',
    defaultMagnitude: 8.4,
    defaultDepthKm: 35,
    defaultTimeScale: 45,
    maxWaveRadiusKm: 18500,
    gridStepDeg: 20,
    scaleBarKm: 2000,
    land: [
      // North America
      {
        points: [
          [-168, 65], [-162, 70], [-140, 70], [-125, 70], [-110, 68], [-95, 69], [-80, 63],
          [-64, 60], [-56, 52], [-66, 44], [-74, 40], [-81, 25], [-85, 29], [-97, 26],
          [-96, 18], [-88, 21], [-83, 10], [-78, 8], [-82, 9], [-92, 14], [-105, 20],
          [-112, 31], [-117, 32], [-124, 40], [-125, 49], [-136, 57], [-152, 60], [-164, 55],
          [-168, 65],
        ],
      },
      // Greenland
      {
        points: [
          [-45, 60], [-36, 65], [-20, 73], [-32, 80], [-55, 78], [-58, 70], [-50, 62], [-45, 60],
        ],
      },
      // South America
      {
        points: [
          [-78, 9], [-68, 11], [-58, 6], [-49, 0], [-35, -6], [-39, -15], [-43, -23],
          [-53, -34], [-65, -43], [-68, -55], [-74, -52], [-73, -40], [-71, -20], [-81, -5],
          [-78, 9],
        ],
      },
      // Europe + Asia (Eurasia)
      {
        points: [
          [-9, 37], [-9, 43], [-2, 48], [4, 52], [9, 55], [10, 63], [19, 69], [31, 70],
          [42, 67], [60, 69], [78, 72], [104, 76], [132, 72], [156, 70], [174, 65], [162, 56],
          [157, 51], [142, 55], [136, 44], [129, 35], [122, 31], [119, 24], [108, 20], [109, 12],
          [102, 12], [103, 2], [96, 16], [88, 22], [80, 9], [72, 20], [66, 25], [56, 26],
          [59, 21], [44, 13], [36, 28], [32, 31], [36, 36], [26, 37], [24, 41], [19, 40],
          [14, 45], [16, 39], [9, 44], [3, 41], [-5, 36], [-9, 37],
        ],
      },
      // UK + Ireland
      {
        points: [
          [-6, 50], [2, 51], [0, 58], [-6, 58], [-6, 50],
        ],
      },
      // Iceland
      {
        points: [
          [-23, 64], [-14, 64.5], [-15, 66.2], [-23, 66], [-23, 64],
        ],
      },
      // Africa
      {
        points: [
          [-17, 15], [-16, 28], [-6, 36], [11, 37], [25, 32], [32, 31], [43, 12], [51, 11],
          [41, -3], [40, -16], [35, -24], [28, -33], [18, -34], [14, -22], [12, -6], [8, 4],
          [0, 5], [-11, 6], [-17, 15],
        ],
      },
      // Madagascar
      {
        points: [
          [44, -25], [47, -25], [50, -15], [49, -12], [44, -20], [44, -25],
        ],
      },
      // Japan
      {
        points: [
          [130, 31], [134, 34], [139, 35], [142, 39], [145, 44], [141, 45], [139, 39], [131, 34], [130, 31],
        ],
      },
      // Indonesia (Sumatra/Java/Borneo)
      {
        points: [
          [95, 5], [104, -5], [114, -8], [116, -7], [105, -2], [97, 6], [95, 5],
        ],
      },
      {
        points: [
          [109, 1], [116, 5], [118, 0], [114, -3], [109, 1],
        ],
      },
      // Philippines
      {
        points: [
          [120, 14], [123, 18], [126, 8], [122, 7], [120, 14],
        ],
      },
      // Australia
      {
        points: [
          [114, -22], [123, -17], [132, -12], [141, -13], [146, -18], [153, -27],
          [150, -37], [139, -36], [128, -32], [115, -34], [113, -25], [114, -22],
        ],
      },
      // New Zealand
      {
        points: [
          [167, -46], [174, -41], [177, -36], [174, -37], [172, -41], [167, -46],
        ],
      },
    ],
    faults: [
      {
        name: 'Tichomořský ohnivý kruh (Západ)',
        type: 'subduction',
        points: [
          [176, -42], [178, -28], [166, -16], [150, -8], [128, 3], [126, 15], [123, 25],
          [139, 32], [144, 40], [158, 52], [174, 54],
        ],
      },
      {
        name: 'Aleutský příkop',
        type: 'subduction',
        points: [
          [-174, 52], [-160, 54], [-146, 59], [-134, 56],
        ],
      },
      {
        name: 'San Andreas & Andy',
        type: 'transform',
        points: [
          [-126, 44], [-122, 37], [-116, 32], [-105, 19], [-92, 14], [-80, 6],
          [-78, -8], [-72, -22], [-73, -38], [-74, -52],
        ],
      },
      {
        name: 'Středoatlantský hřbet',
        type: 'rift',
        points: [
          [-18, 65], [-28, 52], [-34, 38], [-44, 24], [-30, 8], [-16, -2],
          [-14, -20], [-14, -38], [-5, -52],
        ],
      },
      {
        name: 'Alpsko-himálajský pás',
        type: 'thrust',
        points: [
          [-8, 36], [12, 43], [24, 39], [38, 38], [52, 34], [68, 32],
          [82, 28], [94, 22], [96, 4], [108, -7], [124, -8],
        ],
      },
    ],
    stations: [
      { id: 'gl-prg', code: 'CZ-PRG', name: 'Praha', lat: 50.08, lon: 14.44, isMajorCity: true },
      { id: 'gl-lon', code: 'GB-LON', name: 'Londýn', lat: 51.51, lon: -0.13 },
      { id: 'gl-rey', code: 'IS-REY', name: 'Reykjavík', lat: 64.15, lon: -21.94 },
      { id: 'gl-rom', code: 'IT-ROM', name: 'Řím', lat: 41.90, lon: 12.50 },
      { id: 'gl-ist', code: 'TR-IST', name: 'Istanbul', lat: 41.01, lon: 28.98, isMajorCity: true },
      { id: 'gl-cai', code: 'EG-CAI', name: 'Káhira', lat: 30.04, lon: 31.24 },
      { id: 'gl-nbo', code: 'KE-NBO', name: 'Nairobi', lat: -1.29, lon: 36.82 },
      { id: 'gl-cpt', code: 'ZA-CPT', name: 'Kapské Město', lat: -33.92, lon: 18.42 },
      { id: 'gl-dak', code: 'SN-DAK', name: 'Dakar', lat: 14.72, lon: -17.47 },
      { id: 'gl-mow', code: 'RU-MOW', name: 'Moskva', lat: 55.75, lon: 37.62 },
      { id: 'gl-teh', code: 'IR-TEH', name: 'Teherán', lat: 35.69, lon: 51.39 },
      { id: 'gl-del', code: 'IN-DEL', name: 'Nové Dillí', lat: 28.61, lon: 77.21, isMajorCity: true },
      { id: 'gl-ktm', code: 'NP-KTM', name: 'Káthmándú', lat: 27.72, lon: 85.32 },
      { id: 'gl-bkk', code: 'TH-BKK', name: 'Bangkok', lat: 13.76, lon: 100.50 },
      { id: 'gl-jkt', code: 'ID-JKT', name: 'Jakarta', lat: -6.21, lon: 106.85, isMajorCity: true },
      { id: 'gl-mnl', code: 'PH-MNL', name: 'Manila', lat: 14.60, lon: 120.98 },
      { id: 'gl-bjs', code: 'CN-BJS', name: 'Peking', lat: 39.90, lon: 116.40, isMajorCity: true },
      { id: 'gl-sel', code: 'KR-SEL', name: 'Soul', lat: 37.57, lon: 126.98 },
      { id: 'gl-tyo', code: 'JP-TYO', name: 'Tokio', lat: 35.68, lon: 139.77, isMajorCity: true },
      { id: 'gl-spk', code: 'JP-SPK', name: 'Sapporo', lat: 43.06, lon: 141.35 },
      { id: 'gl-pet', code: 'RU-PET', name: 'Kamčatka', lat: 53.02, lon: 158.65 },
      { id: 'gl-syd', code: 'AU-SYD', name: 'Sydney', lat: -33.87, lon: 151.21, isMajorCity: true },
      { id: 'gl-per', code: 'AU-PER', name: 'Perth', lat: -31.95, lon: 115.86 },
      { id: 'gl-akl', code: 'NZ-AKL', name: 'Auckland', lat: -36.85, lon: 174.76 },
      { id: 'gl-anc', code: 'US-ANC', name: 'Anchorage', lat: 61.22, lon: -149.90 },
      { id: 'gl-sea', code: 'US-SEA', name: 'Seattle', lat: 47.61, lon: -122.33 },
      { id: 'gl-sfo', code: 'US-SFO', name: 'San Francisco', lat: 37.77, lon: -122.42, isMajorCity: true },
      { id: 'gl-lax', code: 'US-LAX', name: 'Los Angeles', lat: 34.05, lon: -118.24 },
      { id: 'gl-nyc', code: 'US-NYC', name: 'New York', lat: 40.71, lon: -74.01, isMajorCity: true },
      { id: 'gl-mia', code: 'US-MIA', name: 'Miami', lat: 25.76, lon: -80.19 },
      { id: 'gl-mex', code: 'MX-MEX', name: 'Ciudad de México', lat: 19.43, lon: -99.13, isMajorCity: true },
      { id: 'gl-bog', code: 'CO-BOG', name: 'Bogotá', lat: 4.71, lon: -74.07 },
      { id: 'gl-lim', code: 'PE-LIM', name: 'Lima', lat: -12.05, lon: -77.04, isMajorCity: true },
      { id: 'gl-scl', code: 'CL-SCL', name: 'Santiago', lat: -33.45, lon: -70.67, isMajorCity: true },
      { id: 'gl-bue', code: 'AR-BUE', name: 'Buenos Aires', lat: -34.60, lon: -58.38 },
      { id: 'gl-sao', code: 'BR-SAO', name: 'São Paulo', lat: -23.55, lon: -46.63 },
      { id: 'gl-hnl', code: 'US-HNL', name: 'Honolulu', lat: 21.31, lon: -157.86 },
      { id: 'gl-fij', code: 'FJ-SUV', name: 'Fidži', lat: -18.14, lon: 178.44 },
    ],
    presets: [
      {
        name: 'Japonský příkop',
        lat: 38.2,
        lon: 142.4,
        magnitude: 9.0,
        depthKm: 25,
        description: 'Globálně měřitelný megathrust otřes',
      },
      {
        name: 'San Andreas (Kalifornie)',
        lat: 35.8,
        lon: -120.4,
        magnitude: 7.9,
        depthKm: 14,
        description: 'Mělký transformační zlom v Kalifornii',
      },
      {
        name: 'Valdivia (Chile)',
        lat: -38.1,
        lon: -73.4,
        magnitude: 9.3,
        depthKm: 33,
        description: 'Historicky nejsilnější subdukční typ zemětřesení',
      },
      {
        name: 'Turecko (Anatolie)',
        lat: 37.2,
        lon: 37.0,
        magnitude: 7.8,
        depthKm: 18,
        description: 'Silný vnitrozemský zlom v Malé Asii',
      },
    ],
  },
};

export interface ProjectionViewport {
  width: number;
  height: number;
  scale: number; // px per lon degree
  centerLon: number;
  centerLat: number;
  cosLat: number; // longitude compression factor for realistic circles
  zoom: number;
  offsetX: number;
  offsetY: number;
}

export function buildProjection(
  region: RegionConfig,
  width: number,
  height: number,
  zoom: number,
  offsetX: number,
  offsetY: number
): ProjectionViewport {
  const { minLon, maxLon, minLat, maxLat } = region.bounds;
  const centerLon = (minLon + maxLon) / 2;
  const centerLat = (minLat + maxLat) / 2;
  const cosLat = region.id === 'world' ? 1 : Math.cos((centerLat * Math.PI) / 180);

  const lonSpan = (maxLon - minLon) * cosLat;
  const latSpan = maxLat - minLat;

  const padFactor = region.id === 'world' ? 0.99 : 0.96;
  const scaleX = (width * padFactor) / lonSpan;
  const scaleY = (height * padFactor) / latSpan;
  const baseScale = Math.min(scaleX, scaleY);

  return {
    width,
    height,
    scale: baseScale * zoom,
    centerLon,
    centerLat,
    cosLat,
    zoom,
    offsetX,
    offsetY,
  };
}

export function projectLatLon(proj: ProjectionViewport, lat: number, lon: number): { x: number; y: number } {
  const x = proj.width / 2 + (lon - proj.centerLon) * proj.cosLat * proj.scale + proj.offsetX;
  const y = proj.height / 2 - (lat - proj.centerLat) * proj.scale + proj.offsetY;
  return { x, y };
}

export function unprojectXY(proj: ProjectionViewport, x: number, y: number): LatLon {
  const lon = proj.centerLon + (x - proj.width / 2 - proj.offsetX) / (proj.cosLat * proj.scale);
  const lat = proj.centerLat - (y - proj.height / 2 - proj.offsetY) / proj.scale;
  return {
    lat: Math.max(-85, Math.min(85, lat)),
    lon: Math.max(-180, Math.min(180, lon)),
  };
}

export function kmToPixelsAt(proj: ProjectionViewport, km: number): number {
  // 1 degree latitude ≈ 111.32 km
  const deg = km / 111.32;
  return deg * proj.scale;
}
