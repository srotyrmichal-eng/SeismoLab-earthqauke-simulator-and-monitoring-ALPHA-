// Real active seismic stations fetched from IRIS/FDSNWS (networks: IU, II, GE, CZ, JP, G)
export interface RealFdsnStation {
  id: string;
  net: string;
  code: string;
  name: string;
  lat: number;
  lon: number;
  elev: number;
}

export const REAL_FDSN_STATIONS: RealFdsnStation[] = [
  {
    "id": "CZ.ACDC",
    "net": "CZ",
    "code": "ACDC",
    "name": "Adrspach",
    "lat": 50.63,
    "lon": 16.0863,
    "elev": 654
  },
  {
    "id": "CZ.BEDC",
    "net": "CZ",
    "code": "BEDC",
    "name": "Bedrichov",
    "lat": 50.7893,
    "lon": 15.1698,
    "elev": 148
  },
  {
    "id": "CZ.CHVC",
    "net": "CZ",
    "code": "CHVC",
    "name": "Chvalec",
    "lat": 50.5881,
    "lon": 16.0547,
    "elev": 580
  },
  {
    "id": "CZ.CKRC",
    "net": "CZ",
    "code": "CKRC",
    "name": "Cesky Krumlov",
    "lat": 48.8199,
    "lon": 14.3095,
    "elev": 500
  },
  {
    "id": "CZ.DPC",
    "net": "CZ",
    "code": "DPC",
    "name": "Dobruska/Polom",
    "lat": 50.3502,
    "lon": 16.3222,
    "elev": 748
  },
  {
    "id": "CZ.HSKC",
    "net": "CZ",
    "code": "HSKC",
    "name": "Hora Svate Kateriny",
    "lat": 50.6075,
    "lon": 13.432,
    "elev": 590
  },
  {
    "id": "CZ.JAVC",
    "net": "CZ",
    "code": "JAVC",
    "name": "Velka Javorina",
    "lat": 48.8591,
    "lon": 17.6707,
    "elev": 828
  },
  {
    "id": "CZ.KHC",
    "net": "CZ",
    "code": "KHC",
    "name": "Kasperske Hory",
    "lat": 49.1309,
    "lon": 13.5782,
    "elev": 700
  },
  {
    "id": "CZ.KRLC",
    "net": "CZ",
    "code": "KRLC",
    "name": "Kraliky",
    "lat": 50.0966,
    "lon": 16.8341,
    "elev": 614
  },
  {
    "id": "CZ.KRUC",
    "net": "CZ",
    "code": "KRUC",
    "name": "Moravsky Krumlov",
    "lat": 49.0619,
    "lon": 16.3952,
    "elev": 341
  },
  {
    "id": "CZ.MAUC",
    "net": "CZ",
    "code": "MAUC",
    "name": "Maruska",
    "lat": 49.3655,
    "lon": 17.8278,
    "elev": 659
  },
  {
    "id": "CZ.MORC",
    "net": "CZ",
    "code": "MORC",
    "name": "Moravsky Beroun",
    "lat": 49.7768,
    "lon": 17.5425,
    "elev": 742
  },
  {
    "id": "CZ.NKC",
    "net": "CZ",
    "code": "NKC",
    "name": "Novy Kostel",
    "lat": 50.2331,
    "lon": 12.4479,
    "elev": 564
  },
  {
    "id": "CZ.OKC",
    "net": "CZ",
    "code": "OKC",
    "name": "Ostrava/Krasne Pole",
    "lat": 49.8346,
    "lon": 18.14,
    "elev": 250
  },
  {
    "id": "CZ.OSTC",
    "net": "CZ",
    "code": "OSTC",
    "name": "Ostas",
    "lat": 50.5565,
    "lon": 16.2156,
    "elev": 556
  },
  {
    "id": "CZ.PRA",
    "net": "CZ",
    "code": "PRA",
    "name": "Praha",
    "lat": 50.0703,
    "lon": 14.4331,
    "elev": 225
  },
  {
    "id": "CZ.PRIC",
    "net": "CZ",
    "code": "PRIC",
    "name": "Primda",
    "lat": 49.6693,
    "lon": 12.6782,
    "elev": 740
  },
  {
    "id": "CZ.PRU",
    "net": "CZ",
    "code": "PRU",
    "name": "Pruhonice",
    "lat": 49.9883,
    "lon": 14.5417,
    "elev": 302
  },
  {
    "id": "CZ.PVCC",
    "net": "CZ",
    "code": "PVCC",
    "name": "Panska Ves",
    "lat": 50.5282,
    "lon": 14.5689,
    "elev": 311
  },
  {
    "id": "CZ.RICC",
    "net": "CZ",
    "code": "RICC",
    "name": "Richard",
    "lat": 50.5401,
    "lon": 14.1005,
    "elev": 270
  },
  {
    "id": "CZ.SKAC",
    "net": "CZ",
    "code": "SKAC",
    "name": "Skalice",
    "lat": 50.5678,
    "lon": 14.1357,
    "elev": 349
  },
  {
    "id": "CZ.STAC",
    "net": "CZ",
    "code": "STAC",
    "name": "Stalkov",
    "lat": 49.0295,
    "lon": 15.2996,
    "elev": 627
  },
  {
    "id": "CZ.TREC",
    "net": "CZ",
    "code": "TREC",
    "name": "Trest",
    "lat": 49.2948,
    "lon": 15.4871,
    "elev": 559
  },
  {
    "id": "CZ.UPC",
    "net": "CZ",
    "code": "UPC",
    "name": "Upice",
    "lat": 50.5074,
    "lon": 16.0121,
    "elev": 416
  },
  {
    "id": "CZ.VRAC",
    "net": "CZ",
    "code": "VRAC",
    "name": "Vranov",
    "lat": 49.3084,
    "lon": 16.5933,
    "elev": 470
  },
  {
    "id": "CZ.ZVC",
    "net": "CZ",
    "code": "ZVC",
    "name": "Zvikov",
    "lat": 49.4392,
    "lon": 14.1928,
    "elev": 373
  },
  {
    "id": "G.AIS",
    "net": "G",
    "code": "AIS",
    "name": "Nouvelle-Amsterdam - TAAF, France",
    "lat": -37.7963,
    "lon": 77.5692,
    "elev": 36
  },
  {
    "id": "G.ATD",
    "net": "G",
    "code": "ATD",
    "name": "Arta Cave - Arta, Republic of Djibouti",
    "lat": 11.5307,
    "lon": 42.8466,
    "elev": 610
  },
  {
    "id": "G.CAN",
    "net": "G",
    "code": "CAN",
    "name": "Canberra, Australia",
    "lat": -35.3187,
    "lon": 148.9963,
    "elev": 700
  },
  {
    "id": "G.CCD",
    "net": "G",
    "code": "CCD",
    "name": "Concordia Base, Dome C, Antartica",
    "lat": -75.1065,
    "lon": 123.305,
    "elev": 3240
  },
  {
    "id": "G.COYC",
    "net": "G",
    "code": "COYC",
    "name": "Coyhaique, Chile",
    "lat": -45.573,
    "lon": -72.0814,
    "elev": 235
  },
  {
    "id": "G.CRZF",
    "net": "G",
    "code": "CRZF",
    "name": "Port Alfred - Ile de la Possession - Crozet Islands, France",
    "lat": -46.431,
    "lon": 51.8553,
    "elev": 140
  },
  {
    "id": "G.DRV",
    "net": "G",
    "code": "DRV",
    "name": "Dumont d'Urville - Terre Adelie, Antarctica",
    "lat": -66.6649,
    "lon": 140.0021,
    "elev": 40
  },
  {
    "id": "G.DZM",
    "net": "G",
    "code": "DZM",
    "name": "Dzumac - New Caledonia, France",
    "lat": -22.0716,
    "lon": 166.4438,
    "elev": 878
  },
  {
    "id": "G.ECH",
    "net": "G",
    "code": "ECH",
    "name": "Echery - Sainte Marie aux Mines, France",
    "lat": 48.2163,
    "lon": 7.159,
    "elev": 580
  },
  {
    "id": "G.EDA",
    "net": "G",
    "code": "EDA",
    "name": "Edea, Cameroon",
    "lat": 3.7789,
    "lon": 10.1534,
    "elev": 140
  },
  {
    "id": "G.FDFM",
    "net": "G",
    "code": "FDFM",
    "name": "Morne la Rosette, Martinique, France",
    "lat": 14.7349,
    "lon": -61.1597,
    "elev": 320
  },
  {
    "id": "G.FOMA",
    "net": "G",
    "code": "FOMA",
    "name": "Nahampoana Reserve - Fort Dauphin, Madagascar",
    "lat": -24.9757,
    "lon": 46.9789,
    "elev": 28
  },
  {
    "id": "G.FUTU",
    "net": "G",
    "code": "FUTU",
    "name": "Maopo'opo, Futuna",
    "lat": -14.3077,
    "lon": -178.1211,
    "elev": 97
  },
  {
    "id": "G.HDC",
    "net": "G",
    "code": "HDC",
    "name": "Heredia, Costa Rica",
    "lat": 10.002,
    "lon": -84.1114,
    "elev": 1186
  },
  {
    "id": "G.ICC",
    "net": "G",
    "code": "ICC",
    "name": "Iquique, Chile",
    "lat": -20.284,
    "lon": -70.035,
    "elev": 950
  },
  {
    "id": "G.INU",
    "net": "G",
    "code": "INU",
    "name": "Inuyama, Japan",
    "lat": 35.35,
    "lon": 137.029,
    "elev": 132
  },
  {
    "id": "G.IVI",
    "net": "G",
    "code": "IVI",
    "name": "Ivittuut, Greenland",
    "lat": 61.2058,
    "lon": -48.1712,
    "elev": 15
  },
  {
    "id": "G.KIP",
    "net": "G",
    "code": "KIP",
    "name": "Kipapa, Hawaii, USA",
    "lat": 21.42,
    "lon": -158.0112,
    "elev": 110
  },
  {
    "id": "G.MATO",
    "net": "G",
    "code": "MATO",
    "name": "Sao Jose dos Quatro Marcos, Brazil",
    "lat": -15.4968,
    "lon": -58.1596,
    "elev": 197
  },
  {
    "id": "G.MNMCX",
    "net": "G",
    "code": "MNMCX",
    "name": "Minimi, Chile",
    "lat": -19.1311,
    "lon": -69.5957,
    "elev": 2304
  },
  {
    "id": "G.MPG",
    "net": "G",
    "code": "MPG",
    "name": "Montagne des Peres - French Guiana, France",
    "lat": 5.1101,
    "lon": -52.6445,
    "elev": 147
  },
  {
    "id": "G.NOUC",
    "net": "G",
    "code": "NOUC",
    "name": "Port Laguerre - New Caledonia, France",
    "lat": -22.0986,
    "lon": 166.3066,
    "elev": 137
  },
  {
    "id": "G.PAF",
    "net": "G",
    "code": "PAF",
    "name": "Port aux Francais - Kerguelen - TAAF, France",
    "lat": -49.351,
    "lon": 70.2107,
    "elev": 17
  },
  {
    "id": "G.PEL",
    "net": "G",
    "code": "PEL",
    "name": "Peldehue, Chile",
    "lat": -33.1436,
    "lon": -70.6749,
    "elev": 700
  },
  {
    "id": "G.PPTF",
    "net": "G",
    "code": "PPTF",
    "name": "Pamatai - Papeete - Tahiti island - French Polynesia, France",
    "lat": -17.5896,
    "lon": -149.5652,
    "elev": 705
  },
  {
    "id": "G.RER",
    "net": "G",
    "code": "RER",
    "name": "Riviere de l'Est - Sainte Rose - La Reunion island, France",
    "lat": -21.1712,
    "lon": 55.7399,
    "elev": 834
  },
  {
    "id": "G.ROCAM",
    "net": "G",
    "code": "ROCAM",
    "name": "Leguat Reserve, Rodrigues Island, Republic of Mauritius",
    "lat": -19.7555,
    "lon": 63.3701,
    "elev": 52
  },
  {
    "id": "G.SANVU",
    "net": "G",
    "code": "SANVU",
    "name": "Espiritu Santo, Vanuatu",
    "lat": -15.4471,
    "lon": 167.2032,
    "elev": 56
  },
  {
    "id": "G.SOK",
    "net": "G",
    "code": "SOK",
    "name": "Sop - Niakhar, Senegal",
    "lat": 14.4944,
    "lon": -16.4562,
    "elev": 71
  },
  {
    "id": "G.SPB",
    "net": "G",
    "code": "SPB",
    "name": "Sao Paulo, Brazil",
    "lat": -23.5927,
    "lon": -47.427,
    "elev": 647
  },
  {
    "id": "G.SSB",
    "net": "G",
    "code": "SSB",
    "name": "Tunnel de Badole - Saint Sauveur en Rue, France",
    "lat": 45.279,
    "lon": 4.542,
    "elev": 700
  },
  {
    "id": "G.STPA",
    "net": "G",
    "code": "STPA",
    "name": "Saint-Paul, district d'Amsterdam, TAAF, France",
    "lat": -38.7142,
    "lon": 77.5312,
    "elev": 47
  },
  {
    "id": "G.TAM",
    "net": "G",
    "code": "TAM",
    "name": "Tamanrasset, Algeria",
    "lat": 22.7915,
    "lon": 5.5284,
    "elev": 1410
  },
  {
    "id": "G.TAOE",
    "net": "G",
    "code": "TAOE",
    "name": "Taiohae - Marquesas islands, France",
    "lat": -8.8549,
    "lon": -140.1482,
    "elev": 815
  },
  {
    "id": "G.TRIS",
    "net": "G",
    "code": "TRIS",
    "name": "Tristan da Cunha",
    "lat": -37.0681,
    "lon": -12.3152,
    "elev": 60
  },
  {
    "id": "G.UNM",
    "net": "G",
    "code": "UNM",
    "name": "Unam - Mexico, Mexico",
    "lat": 19.3297,
    "lon": -99.1781,
    "elev": 2280
  },
  {
    "id": "G.WUS",
    "net": "G",
    "code": "WUS",
    "name": "Wushi - Xinjiang Uygur, China",
    "lat": 41.2007,
    "lon": 79.2165,
    "elev": 1468
  },
  {
    "id": "GE.APE",
    "net": "GE",
    "code": "APE",
    "name": "GEOFON/NOA Station Apirathos, Naxos, Greece",
    "lat": 37.0689,
    "lon": 25.5306,
    "elev": 620
  },
  {
    "id": "GE.BKB",
    "net": "GE",
    "code": "BKB",
    "name": "GEOFON Station Balikpapan, Kalimantan, Indonesia",
    "lat": -1.1073,
    "lon": 116.9048,
    "elev": 110
  },
  {
    "id": "GE.BKNI",
    "net": "GE",
    "code": "BKNI",
    "name": "GEOFON Station Bangkinang, Sumatra, Indonesia",
    "lat": 0.3262,
    "lon": 101.0396,
    "elev": 65
  },
  {
    "id": "GE.BOA",
    "net": "GE",
    "code": "BOA",
    "name": "GEOFON Station Boaco, Nicaragua",
    "lat": 12.4493,
    "lon": -85.6659,
    "elev": 381
  },
  {
    "id": "GE.BOAB",
    "net": "GE",
    "code": "BOAB",
    "name": "INETER/GEOFON Station Boaco, Nicaragua",
    "lat": 12.4493,
    "lon": -85.6659,
    "elev": 381
  },
  {
    "id": "GE.BRNL",
    "net": "GE",
    "code": "BRNL",
    "name": "GRSN Station Berlin-Lankwitz, Germany",
    "lat": 52.4278,
    "lon": 13.358,
    "elev": 42
  },
  {
    "id": "GE.CISI",
    "net": "GE",
    "code": "CISI",
    "name": "GEOFON Station Cisomped, Java, Indonesia",
    "lat": -7.5557,
    "lon": 107.8153,
    "elev": 544
  },
  {
    "id": "GE.CSS",
    "net": "GE",
    "code": "CSS",
    "name": "GEOFON/GII Station Mathiatis, Cyprus",
    "lat": 34.9611,
    "lon": 33.331,
    "elev": 396
  },
  {
    "id": "GE.DAG",
    "net": "GE",
    "code": "DAG",
    "name": "GEOFON/AWI Station Danmarkshavn, Greenland",
    "lat": 76.7713,
    "lon": -18.655,
    "elev": 23
  },
  {
    "id": "GE.DAMY",
    "net": "GE",
    "code": "DAMY",
    "name": "GEOFON Station Dhamar, Yemen",
    "lat": 14.5725,
    "lon": 44.3917,
    "elev": 2488
  },
  {
    "id": "GE.DSB",
    "net": "GE",
    "code": "DSB",
    "name": "GEOFON Station Dublin, Ireland",
    "lat": 53.2452,
    "lon": -6.3762,
    "elev": 236
  },
  {
    "id": "GE.EIL",
    "net": "GE",
    "code": "EIL",
    "name": "GEOFON Station Eilat, Israel",
    "lat": 29.6699,
    "lon": 34.9512,
    "elev": 210
  },
  {
    "id": "GE.FAKI",
    "net": "GE",
    "code": "FAKI",
    "name": "GEOFON Station Fak Fak, Irian Jaya, Indonesia",
    "lat": -2.9192,
    "lon": 132.2489,
    "elev": 136
  },
  {
    "id": "GE.FLT1",
    "net": "GE",
    "code": "FLT1",
    "name": "Temp GEOFON Station Flechtingen, Germany",
    "lat": 52.3306,
    "lon": 11.2372,
    "elev": 100
  },
  {
    "id": "GE.GSI",
    "net": "GE",
    "code": "GSI",
    "name": "GEOFON Station Gunungsitoli, Nias, Indonesia",
    "lat": 1.3039,
    "lon": 97.5755,
    "elev": 107
  },
  {
    "id": "GE.GVD",
    "net": "GE",
    "code": "GVD",
    "name": "GEOFON Station Gavdos Island, Greece",
    "lat": 34.8392,
    "lon": 24.0873,
    "elev": 180
  },
  {
    "id": "GE.HLG",
    "net": "GE",
    "code": "HLG",
    "name": "UKiel/GEOFON Station Helgoland, Germany",
    "lat": 54.1847,
    "lon": 7.8839,
    "elev": 41
  },
  {
    "id": "GE.HMDM",
    "net": "GE",
    "code": "HMDM",
    "name": "GEOFON Station Hanimaadhoo, Maldives",
    "lat": 6.7731,
    "lon": 73.1822,
    "elev": 1
  },
  {
    "id": "GE.IBBN",
    "net": "GE",
    "code": "IBBN",
    "name": "RUB/GEOFON Station Ibbenbueren, Germany",
    "lat": 52.3063,
    "lon": 7.7592,
    "elev": 140
  },
  {
    "id": "GE.ISP",
    "net": "GE",
    "code": "ISP",
    "name": "GEOFON/MedNet Station Isparta, Turkey",
    "lat": 37.8433,
    "lon": 30.5093,
    "elev": 1100
  },
  {
    "id": "GE.JAGI",
    "net": "GE",
    "code": "JAGI",
    "name": "GEOFON Station Jajag, Java, Indonesia",
    "lat": -8.4702,
    "lon": 114.1521,
    "elev": 171
  },
  {
    "id": "GE.KAAM",
    "net": "GE",
    "code": "KAAM",
    "name": "GEOFON Station Kaadhehdhoo, Maldives",
    "lat": 0.4926,
    "lon": 72.9949,
    "elev": 1
  },
  {
    "id": "GE.KARN",
    "net": "GE",
    "code": "KARN",
    "name": "Karanos, Crete, Greece",
    "lat": 35.4019,
    "lon": 23.9174,
    "elev": 420
  },
  {
    "id": "GE.KBS",
    "net": "GE",
    "code": "KBS",
    "name": "IRIS/GEOFON/AWI Station Ny Alesund, Spitsbergen",
    "lat": 78.9256,
    "lon": 11.9417,
    "elev": 77
  },
  {
    "id": "GE.KBU",
    "net": "GE",
    "code": "KBU",
    "name": "GEOFON Station Kabul, Afghanistan",
    "lat": 34.5151,
    "lon": 69.1347,
    "elev": 1820
  },
  {
    "id": "GE.KMBO",
    "net": "GE",
    "code": "KMBO",
    "name": "IRIS/GEOFON Station Kilima Mbogo, Kenya",
    "lat": -1.1268,
    "lon": 37.2523,
    "elev": 1940
  },
  {
    "id": "GE.KSDI",
    "net": "GE",
    "code": "KSDI",
    "name": "GII Station Kfar Sold, Israel",
    "lat": 33.192,
    "lon": 35.659,
    "elev": 123
  },
  {
    "id": "GE.KWP",
    "net": "GE",
    "code": "KWP",
    "name": "KALWARIA, POLAND",
    "lat": 49.6305,
    "lon": 22.7078,
    "elev": 463
  },
  {
    "id": "GE.LAST",
    "net": "GE",
    "code": "LAST",
    "name": "GEOFON Station Lasithi, Greece",
    "lat": 35.1611,
    "lon": 25.4786,
    "elev": 870
  },
  {
    "id": "GE.LHMI",
    "net": "GE",
    "code": "LHMI",
    "name": "GEOFON Station Lhokseumave, Sumatra, Indonesia",
    "lat": 5.2288,
    "lon": 96.9472,
    "elev": 3
  },
  {
    "id": "GE.LUWI",
    "net": "GE",
    "code": "LUWI",
    "name": "GEOFON Station Luwuk, Sulawesi, Indonesia",
    "lat": -1.0418,
    "lon": 122.7717,
    "elev": 6
  },
  {
    "id": "GE.LVC",
    "net": "GE",
    "code": "LVC",
    "name": "IRIS/GEOFON Station Calama, Chile",
    "lat": -22.6182,
    "lon": -68.9113,
    "elev": 2915
  },
  {
    "id": "GE.MALT",
    "net": "GE",
    "code": "MALT",
    "name": "GEOFON/MedNet Station Malatya, Turkey",
    "lat": 38.3134,
    "lon": 38.4273,
    "elev": 1120
  },
  {
    "id": "GE.MATE",
    "net": "GE",
    "code": "MATE",
    "name": "U Basilicata/GEOFON Station Matera, Italy",
    "lat": 40.6491,
    "lon": 16.7044,
    "elev": 494
  },
  {
    "id": "GE.MMRI",
    "net": "GE",
    "code": "MMRI",
    "name": "GEOFON Station Maumere, Flores, Indonesia",
    "lat": -8.6357,
    "lon": 122.2376,
    "elev": 137
  },
  {
    "id": "GE.MNAI",
    "net": "GE",
    "code": "MNAI",
    "name": "GEOFON Station Manna, Sumatra, Indonesia",
    "lat": -4.3605,
    "lon": 102.9557,
    "elev": 154
  },
  {
    "id": "GE.MORC",
    "net": "GE",
    "code": "MORC",
    "name": "GEOFON Station Moravsky Beroun, Czech Republic, GEOFON Netwo",
    "lat": 49.7766,
    "lon": 17.5428,
    "elev": 740
  },
  {
    "id": "GE.MTE",
    "net": "GE",
    "code": "MTE",
    "name": "GEOFON Station Manteigas, Portugal",
    "lat": 40.3997,
    "lon": -7.5442,
    "elev": 815
  },
  {
    "id": "GE.PMBI",
    "net": "GE",
    "code": "PMBI",
    "name": "GEOFON Station Palembang, Sumatra, Indonesia",
    "lat": -2.9024,
    "lon": 104.6993,
    "elev": 25
  },
  {
    "id": "GE.PMG",
    "net": "GE",
    "code": "PMG",
    "name": "IRIS/GEOFON/PACIFIC21 Station Port Moresby, PNG",
    "lat": -9.4092,
    "lon": 147.1539,
    "elev": 67
  },
  {
    "id": "GE.PSZ",
    "net": "GE",
    "code": "PSZ",
    "name": "GKKI/GEOFON Station Piszkes, Hungary",
    "lat": 47.9182,
    "lon": 19.8934,
    "elev": 937
  },
  {
    "id": "GE.PUL",
    "net": "GE",
    "code": "PUL",
    "name": "GEOFON Station Pulkovo, Russia",
    "lat": 59.767,
    "lon": 30.317,
    "elev": 65
  },
  {
    "id": "GE.RGN",
    "net": "GE",
    "code": "RGN",
    "name": "GRSN/GEOFON Station Ruegen, Germany",
    "lat": 54.5477,
    "lon": 13.3214,
    "elev": 15
  },
  {
    "id": "GE.RUE",
    "net": "GE",
    "code": "RUE",
    "name": "GRSN/GEOFON Station Ruedersdorf, Germany",
    "lat": 52.4759,
    "lon": 13.78,
    "elev": 40
  },
  {
    "id": "GE.SANT",
    "net": "GE",
    "code": "SANT",
    "name": "GEOFON Station Santorini, Greece",
    "lat": 36.371,
    "lon": 25.459,
    "elev": 540
  },
  {
    "id": "GE.SAUI",
    "net": "GE",
    "code": "SAUI",
    "name": "GEOFON Station Saumlaki, Tanimbar, Indonesia",
    "lat": -7.9826,
    "lon": 131.2988,
    "elev": 110
  },
  {
    "id": "GE.SIVA",
    "net": "GE",
    "code": "SIVA",
    "name": "GEOFON Station Sivas, Crete, Greece",
    "lat": 35.0175,
    "lon": 24.81,
    "elev": 95
  },
  {
    "id": "GE.SLIT",
    "net": "GE",
    "code": "SLIT",
    "name": "LEGMA/GEOFON Station Slitere, Latvia",
    "lat": 57.6287,
    "lon": 22.2905,
    "elev": 15
  },
  {
    "id": "GE.SMRI",
    "net": "GE",
    "code": "SMRI",
    "name": "GEOFON Station Semarang, Java, Indonesia",
    "lat": -7.0492,
    "lon": 110.4407,
    "elev": 203
  },
  {
    "id": "GE.SNAA",
    "net": "GE",
    "code": "SNAA",
    "name": "GEOFON/AWI Station Sanae, Antarctica",
    "lat": -71.6707,
    "lon": -2.8379,
    "elev": 846
  },
  {
    "id": "GE.SOCY",
    "net": "GE",
    "code": "SOCY",
    "name": "GEOFON Station Socotra, Yemen",
    "lat": 12.187,
    "lon": 53.9874,
    "elev": 804
  },
  {
    "id": "GE.SOEI",
    "net": "GE",
    "code": "SOEI",
    "name": "GEOFON Station Soe, Timor, Indonesia",
    "lat": -9.7553,
    "lon": 124.2672,
    "elev": 1047
  },
  {
    "id": "GE.STU",
    "net": "GE",
    "code": "STU",
    "name": "VBB Station Stuttgart, Germany",
    "lat": 48.7719,
    "lon": 9.195,
    "elev": 360
  },
  {
    "id": "GE.SUMG",
    "net": "GE",
    "code": "SUMG",
    "name": "GEOFON Station Summit Camp, Greenland",
    "lat": 72.5742,
    "lon": -38.4626,
    "elev": 3202
  },
  {
    "id": "GE.SUW",
    "net": "GE",
    "code": "SUW",
    "name": "GEOFON Station Suwalki, Poland",
    "lat": 54.0125,
    "lon": 23.1808,
    "elev": 152
  },
  {
    "id": "GE.TIRR",
    "net": "GE",
    "code": "TIRR",
    "name": "GEOFON Station Tirgusor, Romania",
    "lat": 44.4581,
    "lon": 28.4128,
    "elev": 77
  },
  {
    "id": "GE.TNTI",
    "net": "GE",
    "code": "TNTI",
    "name": "GEOFON Station Ternate, Indonesia",
    "lat": 0.7718,
    "lon": 127.3667,
    "elev": 43
  },
  {
    "id": "GE.TOLI",
    "net": "GE",
    "code": "TOLI",
    "name": "GEOFON Station Tolitoli, Sulawesi, Indonesia",
    "lat": 1.1214,
    "lon": 120.7944,
    "elev": 86
  },
  {
    "id": "GE.UGM",
    "net": "GE",
    "code": "UGM",
    "name": "GEOFON Station Wanagama, Indonesia",
    "lat": -7.9125,
    "lon": 110.5231,
    "elev": 350
  },
  {
    "id": "GE.VAL",
    "net": "GE",
    "code": "VAL",
    "name": "DIAS/IMS/GEOFON Station Valentia, Ireland",
    "lat": 51.9394,
    "lon": -10.2442,
    "elev": 14
  },
  {
    "id": "GE.VSU",
    "net": "GE",
    "code": "VSU",
    "name": "GEOFON Station Vasula, Estonia",
    "lat": 58.462,
    "lon": 26.7347,
    "elev": 63
  },
  {
    "id": "GE.WIN",
    "net": "GE",
    "code": "WIN",
    "name": "GSN/GEOFON Station Windhoek, Namibia",
    "lat": -22.5691,
    "lon": 17.0915,
    "elev": 1720
  },
  {
    "id": "GE.WLF",
    "net": "GE",
    "code": "WLF",
    "name": "GEOFON Station Walferdange, Luxembourg",
    "lat": 49.6646,
    "lon": 6.1526,
    "elev": 295
  },
  {
    "id": "GE.ZKR",
    "net": "GE",
    "code": "ZKR",
    "name": "GEOFON Station Zakros, Crete",
    "lat": 35.1147,
    "lon": 26.217,
    "elev": 270
  },
  {
    "id": "II.AAK",
    "net": "II",
    "code": "AAK",
    "name": "Ala Archa, Kyrgyzstan",
    "lat": 42.6375,
    "lon": 74.4942,
    "elev": 1633
  },
  {
    "id": "II.ABPO",
    "net": "II",
    "code": "ABPO",
    "name": "Ambohimpanompo, Madagascar",
    "lat": -19.018,
    "lon": 47.229,
    "elev": 1528
  },
  {
    "id": "II.ALE",
    "net": "II",
    "code": "ALE",
    "name": "Alert, NU, Canada",
    "lat": 82.5033,
    "lon": -62.35,
    "elev": 60
  },
  {
    "id": "II.ARTI",
    "net": "II",
    "code": "ARTI",
    "name": "Arti, Russia",
    "lat": 56.3879,
    "lon": 58.3849,
    "elev": 320
  },
  {
    "id": "II.ASCN",
    "net": "II",
    "code": "ASCN",
    "name": "Butt Crater, Ascension Island",
    "lat": -7.9327,
    "lon": -14.3601,
    "elev": 173
  },
  {
    "id": "II.BFO",
    "net": "II",
    "code": "BFO",
    "name": "Black Forest Observatory, Schiltach, Germany",
    "lat": 48.3301,
    "lon": 8.3296,
    "elev": 638
  },
  {
    "id": "II.BORG",
    "net": "II",
    "code": "BORG",
    "name": "Borgarfjordur, Asbjarnarstadir, Iceland",
    "lat": 64.7474,
    "lon": -21.3268,
    "elev": 110
  },
  {
    "id": "II.BORK",
    "net": "II",
    "code": "BORK",
    "name": "Burabay, Kazakhstan",
    "lat": 53.0461,
    "lon": 70.3184,
    "elev": 334
  },
  {
    "id": "II.CMLA",
    "net": "II",
    "code": "CMLA",
    "name": "Cha de Macela, Sao Miguel Island, Azores",
    "lat": 37.7637,
    "lon": -25.5243,
    "elev": 429
  },
  {
    "id": "II.COCO",
    "net": "II",
    "code": "COCO",
    "name": "West Island, Cocos (Keeling) Islands",
    "lat": -12.1901,
    "lon": 96.8349,
    "elev": 1
  },
  {
    "id": "II.DGAR",
    "net": "II",
    "code": "DGAR",
    "name": "Diego Garcia, Chagos Islands, Indian Ocean",
    "lat": -7.4121,
    "lon": 72.4525,
    "elev": 1
  },
  {
    "id": "II.EFI",
    "net": "II",
    "code": "EFI",
    "name": "Mount Kent, East Falkland Island",
    "lat": -51.6753,
    "lon": -58.0637,
    "elev": 110
  },
  {
    "id": "II.ERM",
    "net": "II",
    "code": "ERM",
    "name": "Erimo, Hokkaido Island, Japan",
    "lat": 42.015,
    "lon": 143.1572,
    "elev": 40
  },
  {
    "id": "II.ESK",
    "net": "II",
    "code": "ESK",
    "name": "Eskdalemuir, Scotland, UK",
    "lat": 55.3167,
    "lon": -3.205,
    "elev": 242
  },
  {
    "id": "II.FFC",
    "net": "II",
    "code": "FFC",
    "name": "Flin Flon, Canada",
    "lat": 54.725,
    "lon": -101.9783,
    "elev": 338
  },
  {
    "id": "II.HOPE",
    "net": "II",
    "code": "HOPE",
    "name": "Hope Point, South Georgia Island",
    "lat": -54.2836,
    "lon": -36.4879,
    "elev": 20
  },
  {
    "id": "II.IBFO",
    "net": "II",
    "code": "IBFO",
    "name": "Black Forest Observatory, Schiltach, Germany",
    "lat": 48.3319,
    "lon": 8.3311,
    "elev": 589
  },
  {
    "id": "II.JTS",
    "net": "II",
    "code": "JTS",
    "name": "Las Juntas de Abangares, Costa Rica",
    "lat": 10.2908,
    "lon": -84.9525,
    "elev": 340
  },
  {
    "id": "II.JZAX",
    "net": "II",
    "code": "JZAX",
    "name": "Jizzax, Uzbekistan",
    "lat": 40.0928,
    "lon": 67.7118,
    "elev": 518
  },
  {
    "id": "II.KAPI",
    "net": "II",
    "code": "KAPI",
    "name": "Kappang, Sulawesi, Indonesia",
    "lat": -5.0142,
    "lon": 119.7517,
    "elev": 300
  },
  {
    "id": "II.KDAK",
    "net": "II",
    "code": "KDAK",
    "name": "Kodiak Island, Alaska, USA",
    "lat": 57.7828,
    "lon": -152.5835,
    "elev": 152
  },
  {
    "id": "II.KIV",
    "net": "II",
    "code": "KIV",
    "name": "Kislovodsk, Russia",
    "lat": 43.9553,
    "lon": 42.6863,
    "elev": 1054
  },
  {
    "id": "II.KURK",
    "net": "II",
    "code": "KURK",
    "name": "Kurchatov, Kazakhstan",
    "lat": 50.7154,
    "lon": 78.6202,
    "elev": 184
  },
  {
    "id": "II.KWJN",
    "net": "II",
    "code": "KWJN",
    "name": "Gagan, Kwajalein Atoll, Marshall Islands",
    "lat": 9.2873,
    "lon": 167.5369,
    "elev": 0
  },
  {
    "id": "II.LVZ",
    "net": "II",
    "code": "LVZ",
    "name": "Lovozero, Russia",
    "lat": 67.8979,
    "lon": 34.6514,
    "elev": 630
  },
  {
    "id": "II.MBAR",
    "net": "II",
    "code": "MBAR",
    "name": "Mbarara, Uganda",
    "lat": -0.6019,
    "lon": 30.7382,
    "elev": 1390
  },
  {
    "id": "II.MSEY",
    "net": "II",
    "code": "MSEY",
    "name": "Mahe, Seychelles",
    "lat": -4.6737,
    "lon": 55.4792,
    "elev": 475
  },
  {
    "id": "II.MSVF",
    "net": "II",
    "code": "MSVF",
    "name": "Monasavu, Fiji",
    "lat": -17.7448,
    "lon": 178.0528,
    "elev": 801
  },
  {
    "id": "II.NIL",
    "net": "II",
    "code": "NIL",
    "name": "Nilore, Pakistan",
    "lat": 33.6506,
    "lon": 73.2686,
    "elev": 629
  },
  {
    "id": "II.NNA",
    "net": "II",
    "code": "NNA",
    "name": "Nana, Peru",
    "lat": -11.9875,
    "lon": -76.8422,
    "elev": 575
  },
  {
    "id": "II.OBN",
    "net": "II",
    "code": "OBN",
    "name": "Obninsk, Russia",
    "lat": 55.1146,
    "lon": 36.5674,
    "elev": 160
  },
  {
    "id": "II.PALK",
    "net": "II",
    "code": "PALK",
    "name": "Pallekele, Sri Lanka",
    "lat": 7.2728,
    "lon": 80.7022,
    "elev": 460
  },
  {
    "id": "II.PFO",
    "net": "II",
    "code": "PFO",
    "name": "Pinon Flat, California, USA",
    "lat": 33.6107,
    "lon": -116.4544,
    "elev": 1280
  },
  {
    "id": "II.RAYN",
    "net": "II",
    "code": "RAYN",
    "name": "Ar Rayn, Saudi Arabia",
    "lat": 23.5225,
    "lon": 45.5032,
    "elev": 631
  },
  {
    "id": "II.RPN",
    "net": "II",
    "code": "RPN",
    "name": "Rapanui, Easter Island, Chile",
    "lat": -27.1267,
    "lon": -109.3344,
    "elev": 110
  },
  {
    "id": "II.SACV",
    "net": "II",
    "code": "SACV",
    "name": "Santiago Island, Cape Verde",
    "lat": 14.9702,
    "lon": -23.6085,
    "elev": 387
  },
  {
    "id": "II.SHEL",
    "net": "II",
    "code": "SHEL",
    "name": "Horse Pasture, St. Helena Island",
    "lat": -15.9594,
    "lon": -5.7455,
    "elev": 537
  },
  {
    "id": "II.SIMI",
    "net": "II",
    "code": "SIMI",
    "name": "Simiganj, Tajikistan",
    "lat": 38.6585,
    "lon": 69.0083,
    "elev": 1401
  },
  {
    "id": "II.SUR",
    "net": "II",
    "code": "SUR",
    "name": "Sutherland, South Africa",
    "lat": -32.3797,
    "lon": 20.8117,
    "elev": 1770
  },
  {
    "id": "II.TAU",
    "net": "II",
    "code": "TAU",
    "name": "Hobart, Tasmania, Australia",
    "lat": -42.9082,
    "lon": 147.321,
    "elev": 132
  },
  {
    "id": "II.TLY",
    "net": "II",
    "code": "TLY",
    "name": "Talaya, Russia",
    "lat": 51.6807,
    "lon": 103.6438,
    "elev": 579
  },
  {
    "id": "II.UOSS",
    "net": "II",
    "code": "UOSS",
    "name": "Univ. of Sharjah, Sharjah, United Arab Emirates",
    "lat": 24.9453,
    "lon": 56.2042,
    "elev": 284
  },
  {
    "id": "II.WRAB",
    "net": "II",
    "code": "WRAB",
    "name": "Tennant Creek, NT, Australia",
    "lat": -19.9335,
    "lon": 134.3594,
    "elev": 366
  },
  {
    "id": "II.XBFO",
    "net": "II",
    "code": "XBFO",
    "name": "Black Forest Observatory, Schiltach, Germany",
    "lat": 48.3301,
    "lon": 8.3296,
    "elev": 638
  },
  {
    "id": "II.XPFO",
    "net": "II",
    "code": "XPFO",
    "name": "Pinon Flat, California, USA",
    "lat": 33.6107,
    "lon": -116.4555,
    "elev": 1280
  },
  {
    "id": "IU.ADK",
    "net": "IU",
    "code": "ADK",
    "name": "Adak, Aleutian Islands, Alaska",
    "lat": 51.8823,
    "lon": -176.6842,
    "elev": 130
  },
  {
    "id": "IU.AFI",
    "net": "IU",
    "code": "AFI",
    "name": "Afiamalu, Samoa",
    "lat": -13.9085,
    "lon": -171.7826,
    "elev": 706
  },
  {
    "id": "IU.ANMO",
    "net": "IU",
    "code": "ANMO",
    "name": "Albuquerque, New Mexico, USA",
    "lat": 34.9459,
    "lon": -106.4572,
    "elev": 1820
  },
  {
    "id": "IU.ANTO",
    "net": "IU",
    "code": "ANTO",
    "name": "Ankara, Turkey",
    "lat": 39.8681,
    "lon": 32.7936,
    "elev": 1080
  },
  {
    "id": "IU.BBSR",
    "net": "IU",
    "code": "BBSR",
    "name": "Bermuda Institute of Ocean Sciences, St George's Bermuda",
    "lat": 32.3713,
    "lon": -64.6963,
    "elev": 30
  },
  {
    "id": "IU.BILL",
    "net": "IU",
    "code": "BILL",
    "name": "Bilibino, Russia",
    "lat": 68.0653,
    "lon": 166.4531,
    "elev": 320
  },
  {
    "id": "IU.CASY",
    "net": "IU",
    "code": "CASY",
    "name": "Casey, Antarctica",
    "lat": -66.2792,
    "lon": 110.5354,
    "elev": 10
  },
  {
    "id": "IU.CCM",
    "net": "IU",
    "code": "CCM",
    "name": "Cathedral Cave, Missouri, USA",
    "lat": 38.0557,
    "lon": -91.2446,
    "elev": 222
  },
  {
    "id": "IU.CHTO",
    "net": "IU",
    "code": "CHTO",
    "name": "Chiang Mai, Thailand",
    "lat": 18.814,
    "lon": 98.9445,
    "elev": 481
  },
  {
    "id": "IU.COLA",
    "net": "IU",
    "code": "COLA",
    "name": "College Outpost, Alaska, USA",
    "lat": 64.8736,
    "lon": -147.8618,
    "elev": 200
  },
  {
    "id": "IU.COR",
    "net": "IU",
    "code": "COR",
    "name": "Corvallis, Oregon, USA",
    "lat": 44.5855,
    "lon": -123.3046,
    "elev": 110
  },
  {
    "id": "IU.CTAO",
    "net": "IU",
    "code": "CTAO",
    "name": "Charters Towers, Australia",
    "lat": -20.0877,
    "lon": 146.25,
    "elev": 367
  },
  {
    "id": "IU.DAV",
    "net": "IU",
    "code": "DAV",
    "name": "Davao, Philippines",
    "lat": 7.0697,
    "lon": 125.5791,
    "elev": 151
  },
  {
    "id": "IU.DWPF",
    "net": "IU",
    "code": "DWPF",
    "name": "Disney Wilderness Preserve, Florida, USA",
    "lat": 28.1103,
    "lon": -81.4327,
    "elev": 30
  },
  {
    "id": "IU.FUNA",
    "net": "IU",
    "code": "FUNA",
    "name": "Funafuti, Tuvalu",
    "lat": -8.5259,
    "lon": 179.1966,
    "elev": 20
  },
  {
    "id": "IU.FURI",
    "net": "IU",
    "code": "FURI",
    "name": "Mt. Furi, Ethiopia",
    "lat": 8.8952,
    "lon": 38.6798,
    "elev": 2570
  },
  {
    "id": "IU.GNI",
    "net": "IU",
    "code": "GNI",
    "name": "Garni, Armenia",
    "lat": 40.148,
    "lon": 44.741,
    "elev": 1609
  },
  {
    "id": "IU.GRFO",
    "net": "IU",
    "code": "GRFO",
    "name": "Grafenberg, Germany",
    "lat": 49.6909,
    "lon": 11.2203,
    "elev": 384
  },
  {
    "id": "IU.GUMO",
    "net": "IU",
    "code": "GUMO",
    "name": "Guam, Mariana Islands",
    "lat": 13.5893,
    "lon": 144.8684,
    "elev": 142
  },
  {
    "id": "IU.HKT",
    "net": "IU",
    "code": "HKT",
    "name": "Hockley, Texas",
    "lat": 29.9648,
    "lon": -95.8381,
    "elev": 56
  },
  {
    "id": "IU.HNR",
    "net": "IU",
    "code": "HNR",
    "name": "Honiara, Solomon Islands",
    "lat": -9.4387,
    "lon": 159.9475,
    "elev": 100
  },
  {
    "id": "IU.HRV",
    "net": "IU",
    "code": "HRV",
    "name": "Adam Dziewonski Observatory (Oak Ridge), Massachusetts, USA",
    "lat": 42.5064,
    "lon": -71.5583,
    "elev": 200
  },
  {
    "id": "IU.INCN",
    "net": "IU",
    "code": "INCN",
    "name": "Inchon, Republic of Korea",
    "lat": 37.4777,
    "lon": 126.6244,
    "elev": 55
  },
  {
    "id": "IU.JOHN",
    "net": "IU",
    "code": "JOHN",
    "name": "Johnston Island, USA",
    "lat": 16.7329,
    "lon": -169.5292,
    "elev": 2
  },
  {
    "id": "IU.KBS",
    "net": "IU",
    "code": "KBS",
    "name": "Ny-Alesund, Spitzbergen, Norway",
    "lat": 78.9154,
    "lon": 11.9385,
    "elev": 90
  },
  {
    "id": "IU.KEV",
    "net": "IU",
    "code": "KEV",
    "name": "Kevo, Finland",
    "lat": 69.7565,
    "lon": 27.0035,
    "elev": 100
  },
  {
    "id": "IU.KIEV",
    "net": "IU",
    "code": "KIEV",
    "name": "Kiev, Ukraine",
    "lat": 50.7012,
    "lon": 29.2242,
    "elev": 180
  },
  {
    "id": "IU.KIP",
    "net": "IU",
    "code": "KIP",
    "name": "Kipapa, Hawaii, USA",
    "lat": 21.42,
    "lon": -158.0112,
    "elev": 110
  },
  {
    "id": "IU.KMBO",
    "net": "IU",
    "code": "KMBO",
    "name": "Kilima Mbogo, Kenya",
    "lat": -1.1271,
    "lon": 37.2525,
    "elev": 1950
  },
  {
    "id": "IU.KONO",
    "net": "IU",
    "code": "KONO",
    "name": "Kongsberg, Norway",
    "lat": 59.6521,
    "lon": 9.5946,
    "elev": 558
  },
  {
    "id": "IU.LCO",
    "net": "IU",
    "code": "LCO",
    "name": "Las Campanas Astronomical Observatory, Chile",
    "lat": -29.011,
    "lon": -70.7005,
    "elev": 2274
  },
  {
    "id": "IU.LSZ",
    "net": "IU",
    "code": "LSZ",
    "name": "Lusaka, Zambia",
    "lat": -15.2779,
    "lon": 28.1882,
    "elev": 1200
  },
  {
    "id": "IU.MA2",
    "net": "IU",
    "code": "MA2",
    "name": "Magadan, Russia",
    "lat": 59.5756,
    "lon": 150.77,
    "elev": 337
  },
  {
    "id": "IU.MACI",
    "net": "IU",
    "code": "MACI",
    "name": "Morro de la Arena, Canary Islands",
    "lat": 28.2502,
    "lon": -16.5082,
    "elev": 1674
  },
  {
    "id": "IU.MAJO",
    "net": "IU",
    "code": "MAJO",
    "name": "Matsushiro, Japan",
    "lat": 36.5457,
    "lon": 138.2041,
    "elev": 405
  },
  {
    "id": "IU.MAKZ",
    "net": "IU",
    "code": "MAKZ",
    "name": "Makanchi, Kazakhstan",
    "lat": 46.808,
    "lon": 81.977,
    "elev": 600
  },
  {
    "id": "IU.MBWA",
    "net": "IU",
    "code": "MBWA",
    "name": "Marble Bar, Western Australia",
    "lat": -21.159,
    "lon": 119.7313,
    "elev": 190
  },
  {
    "id": "IU.MIDW",
    "net": "IU",
    "code": "MIDW",
    "name": "Midway Island, USA",
    "lat": 28.2154,
    "lon": -177.3697,
    "elev": 9
  },
  {
    "id": "IU.NWAO",
    "net": "IU",
    "code": "NWAO",
    "name": "Narrogin, Australia",
    "lat": -32.9277,
    "lon": 117.239,
    "elev": 380
  },
  {
    "id": "IU.OTAV",
    "net": "IU",
    "code": "OTAV",
    "name": "Otavalo, Ecuador",
    "lat": 0.2376,
    "lon": -78.4508,
    "elev": 3491
  },
  {
    "id": "IU.PAB",
    "net": "IU",
    "code": "PAB",
    "name": "San Pablo, Spain",
    "lat": 39.5446,
    "lon": -4.3499,
    "elev": 950
  },
  {
    "id": "IU.PAYG",
    "net": "IU",
    "code": "PAYG",
    "name": "Puerto Ayora, Galapagos Islands",
    "lat": -0.6742,
    "lon": -90.2861,
    "elev": 270
  },
  {
    "id": "IU.PET",
    "net": "IU",
    "code": "PET",
    "name": "Petropavlovsk, Russia",
    "lat": 53.0233,
    "lon": 158.6499,
    "elev": 110
  },
  {
    "id": "IU.PMG",
    "net": "IU",
    "code": "PMG",
    "name": "Port Moresby, New Guinea",
    "lat": -9.4047,
    "lon": 147.1597,
    "elev": 90
  },
  {
    "id": "IU.PMSA",
    "net": "IU",
    "code": "PMSA",
    "name": "Palmer Station, Antarctica",
    "lat": -64.7744,
    "lon": -64.0489,
    "elev": 10
  },
  {
    "id": "IU.POHA",
    "net": "IU",
    "code": "POHA",
    "name": "Pohakuloa, Hawaii, USA",
    "lat": 19.7573,
    "lon": -155.5326,
    "elev": 1990
  },
  {
    "id": "IU.PTCN",
    "net": "IU",
    "code": "PTCN",
    "name": "Pitcairn Island, South Pacific",
    "lat": -25.0713,
    "lon": -130.0953,
    "elev": 220
  },
  {
    "id": "IU.QSPA",
    "net": "IU",
    "code": "QSPA",
    "name": "South Pole Remote Earth Science Observatory (Quiet Zone)",
    "lat": -89.9289,
    "lon": 144.4382,
    "elev": 2850
  },
  {
    "id": "IU.RAO",
    "net": "IU",
    "code": "RAO",
    "name": "Raoul, Kermadec Islands",
    "lat": -29.245,
    "lon": -177.929,
    "elev": 60
  },
  {
    "id": "IU.RAR",
    "net": "IU",
    "code": "RAR",
    "name": "Rarotonga, Cook Islands",
    "lat": -21.2125,
    "lon": -159.7733,
    "elev": 28
  },
  {
    "id": "IU.RCBR",
    "net": "IU",
    "code": "RCBR",
    "name": "Riachuelo, Brazil",
    "lat": -5.8274,
    "lon": -35.9014,
    "elev": 400
  },
  {
    "id": "IU.RSSD",
    "net": "IU",
    "code": "RSSD",
    "name": "Black Hills, South Dakota, USA",
    "lat": 44.1212,
    "lon": -104.0359,
    "elev": 2090
  },
  {
    "id": "IU.SAML",
    "net": "IU",
    "code": "SAML",
    "name": "Samuel, Brazil",
    "lat": -8.9489,
    "lon": -63.1831,
    "elev": 120
  },
  {
    "id": "IU.SBA",
    "net": "IU",
    "code": "SBA",
    "name": "Scott Base, Antarctica",
    "lat": -77.8492,
    "lon": 166.7572,
    "elev": 50
  },
  {
    "id": "IU.SDV",
    "net": "IU",
    "code": "SDV",
    "name": "Santo Domingo, Venezuela",
    "lat": 8.8839,
    "lon": -70.634,
    "elev": 1620
  },
  {
    "id": "IU.SFJD",
    "net": "IU",
    "code": "SFJD",
    "name": "Sondre Stromfjord, Greenland",
    "lat": 66.9961,
    "lon": -50.6208,
    "elev": 330
  },
  {
    "id": "IU.SJG",
    "net": "IU",
    "code": "SJG",
    "name": "San Juan, Puerto Rico",
    "lat": 18.1091,
    "lon": -66.15,
    "elev": 420
  },
  {
    "id": "IU.SLBS",
    "net": "IU",
    "code": "SLBS",
    "name": "Sierra la Laguna Baja California Sur, Mexico",
    "lat": 23.6858,
    "lon": -109.9443,
    "elev": 825
  },
  {
    "id": "IU.SNZO",
    "net": "IU",
    "code": "SNZO",
    "name": "South Karori, New Zealand",
    "lat": -41.3087,
    "lon": 174.7043,
    "elev": 120
  },
  {
    "id": "IU.SSPA",
    "net": "IU",
    "code": "SSPA",
    "name": "Standing Stone, Pennsylvania",
    "lat": 40.6358,
    "lon": -77.8876,
    "elev": 270
  },
  {
    "id": "IU.TARA",
    "net": "IU",
    "code": "TARA",
    "name": "Tarawa Island, Republic of Kiribati",
    "lat": 1.3549,
    "lon": 172.9229,
    "elev": 20
  },
  {
    "id": "IU.TATO",
    "net": "IU",
    "code": "TATO",
    "name": "Taipei, Taiwan",
    "lat": 24.9735,
    "lon": 121.4971,
    "elev": 160
  },
  {
    "id": "IU.TEIG",
    "net": "IU",
    "code": "TEIG",
    "name": "Tepich, Yucatan, Mexico",
    "lat": 20.2262,
    "lon": -88.2763,
    "elev": 32
  },
  {
    "id": "IU.TIXI",
    "net": "IU",
    "code": "TIXI",
    "name": "Tiksi, Russia",
    "lat": 71.6341,
    "lon": 128.8667,
    "elev": 40
  },
  {
    "id": "IU.TRIS",
    "net": "IU",
    "code": "TRIS",
    "name": "Tristan da Cunha",
    "lat": -37.0681,
    "lon": -12.3152,
    "elev": 60
  },
  {
    "id": "IU.TRQA",
    "net": "IU",
    "code": "TRQA",
    "name": "Tornquist, Argentina",
    "lat": -38.0568,
    "lon": -61.9787,
    "elev": 540
  },
  {
    "id": "IU.TSUM",
    "net": "IU",
    "code": "TSUM",
    "name": "Tsumeb, Namibia",
    "lat": -19.2023,
    "lon": 17.5838,
    "elev": 1229
  },
  {
    "id": "IU.TUC",
    "net": "IU",
    "code": "TUC",
    "name": "Tucson, Arizona",
    "lat": 32.3098,
    "lon": -110.7847,
    "elev": 910
  },
  {
    "id": "IU.ULN",
    "net": "IU",
    "code": "ULN",
    "name": "Ulaanbaatar, Mongolia",
    "lat": 47.8651,
    "lon": 107.0532,
    "elev": 1610
  },
  {
    "id": "IU.WAKE",
    "net": "IU",
    "code": "WAKE",
    "name": "Wake Island",
    "lat": 19.2834,
    "lon": 166.652,
    "elev": 8
  },
  {
    "id": "IU.WCI",
    "net": "IU",
    "code": "WCI",
    "name": "Wyandotte Cave, Indiana, USA",
    "lat": 38.2289,
    "lon": -86.2939,
    "elev": 210
  },
  {
    "id": "IU.WVT",
    "net": "IU",
    "code": "WVT",
    "name": "Waverly, Tennessee, USA",
    "lat": 36.1297,
    "lon": -87.83,
    "elev": 170
  },
  {
    "id": "IU.XMAS",
    "net": "IU",
    "code": "XMAS",
    "name": "Kiritimati Island, Republic of Kiribati",
    "lat": 2.0448,
    "lon": -157.4457,
    "elev": 20
  },
  {
    "id": "IU.YAK",
    "net": "IU",
    "code": "YAK",
    "name": "Yakutsk, Russia",
    "lat": 62.031,
    "lon": 129.6805,
    "elev": 110
  },
  {
    "id": "IU.YSS",
    "net": "IU",
    "code": "YSS",
    "name": "Yuzhno Sakhalinsk, Russia",
    "lat": 46.9587,
    "lon": 142.7604,
    "elev": 150
  },
  {
    "id": "JP.JCJ",
    "net": "JP",
    "code": "JCJ",
    "name": "Chichijima Island",
    "lat": 27.0957,
    "lon": 142.1845,
    "elev": 145
  },
  {
    "id": "JP.JEM",
    "net": "JP",
    "code": "JEM",
    "name": "Erimo",
    "lat": 42.0185,
    "lon": 143.1535,
    "elev": 40
  },
  {
    "id": "JP.JEW",
    "net": "JP",
    "code": "JEW",
    "name": "Eniwa",
    "lat": 42.8427,
    "lon": 141.4462,
    "elev": 185
  },
  {
    "id": "JP.JGF",
    "net": "JP",
    "code": "JGF",
    "name": "Gifu Kurokawa",
    "lat": 35.604,
    "lon": 137.3542,
    "elev": 580
  },
  {
    "id": "JP.JHJ2",
    "net": "JP",
    "code": "JHJ2",
    "name": "Hachijojima Island",
    "lat": 33.1153,
    "lon": 139.8138,
    "elev": 70
  },
  {
    "id": "JP.JHS",
    "net": "JP",
    "code": "JHS",
    "name": "Hiroshima Saijyo",
    "lat": 35.0018,
    "lon": 133.1137,
    "elev": 470
  },
  {
    "id": "JP.JKA",
    "net": "JP",
    "code": "JKA",
    "name": "Kamikawa Asahi",
    "lat": 44.1188,
    "lon": 142.593,
    "elev": 220
  },
  {
    "id": "JP.JMJ2",
    "net": "JP",
    "code": "JMJ2",
    "name": "Miyakojima Island",
    "lat": 24.7408,
    "lon": 125.3277,
    "elev": 46
  },
  {
    "id": "JP.JMM",
    "net": "JP",
    "code": "JMM",
    "name": "Miyagi Marumori",
    "lat": 37.869,
    "lon": 140.7897,
    "elev": 100
  },
  {
    "id": "JP.JMN",
    "net": "JP",
    "code": "JMN",
    "name": "Kochi Monobe",
    "lat": 33.7315,
    "lon": 133.8763,
    "elev": 550
  },
  {
    "id": "JP.JMZ",
    "net": "JP",
    "code": "JMZ",
    "name": "Minamidaitojima Island",
    "lat": 25.8198,
    "lon": 131.2237,
    "elev": 50
  },
  {
    "id": "JP.JNU",
    "net": "JP",
    "code": "JNU",
    "name": "Oita Nakatsue",
    "lat": 33.125,
    "lon": 130.8767,
    "elev": 540
  },
  {
    "id": "JP.JOW",
    "net": "JP",
    "code": "JOW",
    "name": "Okinawa Kunigami",
    "lat": 26.836,
    "lon": 128.2725,
    "elev": 220
  },
  {
    "id": "JP.JSD",
    "net": "JP",
    "code": "JSD",
    "name": "Sado",
    "lat": 38.04,
    "lon": 138.2572,
    "elev": 146
  },
  {
    "id": "JP.JSG",
    "net": "JP",
    "code": "JSG",
    "name": "Shizuoka Sagara",
    "lat": 34.6777,
    "lon": 138.183,
    "elev": 107
  },
  {
    "id": "JP.JSU",
    "net": "JP",
    "code": "JSU",
    "name": "Kagoshima Suzuyama",
    "lat": 31.5093,
    "lon": 130.4527,
    "elev": 400
  },
  {
    "id": "JP.JTM",
    "net": "JP",
    "code": "JTM",
    "name": "Aomori Tenma",
    "lat": 40.7895,
    "lon": 141.0647,
    "elev": 130
  },
  {
    "id": "JP.JTU",
    "net": "JP",
    "code": "JTU",
    "name": "Tsushima Kamiagata",
    "lat": 34.5275,
    "lon": 129.3963,
    "elev": 70
  },
  {
    "id": "JP.JWT",
    "net": "JP",
    "code": "JWT",
    "name": "Kyoto Wachi",
    "lat": 35.2857,
    "lon": 135.3987,
    "elev": 172
  },
  {
    "id": "JP.JYT",
    "net": "JP",
    "code": "JYT",
    "name": "Ibaraki Yasato",
    "lat": 36.2308,
    "lon": 140.1907,
    "elev": 31
  },
  {
    "id": "JP.YOJ",
    "net": "JP",
    "code": "YOJ",
    "name": "Yonagunijima Island",
    "lat": 24.4672,
    "lon": 123.0113,
    "elev": 32
  }
];
