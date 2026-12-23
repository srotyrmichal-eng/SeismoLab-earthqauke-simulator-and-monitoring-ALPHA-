import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  Circle,
  Eye,
  EyeOff,
  Film,
  Image as ImageIcon,
  Mic,
  Paintbrush,
  Play,
  RotateCcw,
  Square,
  Tv,
  Upload,
  Volume2,
  VolumeX,
  Waves,
} from 'lucide-react';
import { seismoAudio } from '../sim/audio';
import {
  CustomTsunamiScenario,
  getHighestDrawLevel,
  loadCustomTsunamiScenarios,
  saveCustomTsunamiScenarios,
} from '../sim/customTsunamiSlides';
import {
  JAPAN_LIVE_CAMERAS,
  mmiToCameraShakePx,
  rankJapanCamerasForQuake,
} from '../sim/japanCameras';
import { getWarnedJapanPrefectures } from '../sim/japanPrefectures';
import { REGIONS } from '../sim/maps';
import {
  estimatePgaGal,
  getArrivalTimeSec,
  getMmiColor,
  getMmiDescription,
  getWaveVelocities,
  haversineKm,
  pgaToMmi,
} from '../sim/physics';
import {
  assessTsunamiRisk,
  getStagedTsunamiAssessment,
  getStationDisplayName,
  getTsunamiUpgradeChance,
  localizeLabelToJp,
  TsunamiAssessment,
} from '../sim/tsunami';
import {
  TVBroadcastRecorder,
  TvRecordFrameState,
  TvRecorderStatus,
} from '../sim/tvRecorder';
import { QuakeHistoryEntry, RegionId } from '../sim/types';
import {
  getShindoTier,
  IntensityMapScreen,
  mmiToShindoKey,
} from './IntensityMapScreen';
import { MiniTsunamiOverlay } from './MiniTsunamiOverlay';
import {
  buildTsunamiForecastRows,
  TsunamiForecastTable,
} from './TsunamiForecastTable';
import { TsunamiSlideEditor } from './TsunamiSlideEditor';
import { TVMiniMapCanvas } from './TVMiniMapCanvas';
import { TsunamiWarningMap } from './TsunamiWarningMap';

interface TVBroadcastModeProps {
  regionId: RegionId;
  history: QuakeHistoryEntry[];
  muted: boolean;
  onToggleMute: () => void;
  onBackToSim: () => void;
}

type MediaSourceKind =
  | 'sample_tokyo'
  | 'cam_sapporo'
  | 'cam_sendai'
  | 'cam_nagoya'
  | 'cam_osaka'
  | 'cam_fukuoka'
  | 'cam_naha'
  | 'sample_studio'
  | 'custom_video'
  | 'custom_image';
type BroadcastLang = 'jp' | 'cz';
type BroadcastPhase =
  | 'idle'
  | 'standby'
  | 'p_wave'
  | 's_wave'
  | 'settle'
  | 'studio'
  | 'intensity_map'
  | 'tsunami'
  | 'tsunami_studio'
  | 'tsunami_table'
  | 'coastal_cam'
  | 'returned_studio'
  | 'returned';

const SAMPLE_MEDIA = {
  tokyo: '/src/assets/images/tv_sample_city_tokyo_1797976003100.jpg',
  studioEmpty: '/src/assets/images/tv_sample_news_studio_1797976002457.jpg',
  anchorCz: '/src/assets/images/tv_news_anchor_studio_1797976732750.jpg',
  anchorCzTalk: '/src/assets/images/anchor_cz_male_talk_1798048015474.jpg',
  anchorJp: '/src/assets/images/tv_news_anchor_japan_1797977514151.jpg',
  anchorJpTalk: '/src/assets/images/anchor_jp_male_talk_1798048014544.jpg',
  anchorJpFemale: '/src/assets/images/tv_news_anchor_jp_female_1798016834904.jpg',
  anchorJpFemaleTalk: '/src/assets/images/anchor_jp_female_talk_1798048016106.jpg',
  coastalHarbor: '/src/assets/images/tv_coastal_harbor_cam_1798027571772.jpg',
  tsunamiWave: '/src/assets/images/tv_tsunami_wave_cam_1798027571803.jpg',
};

function toJmaShindo(mmi: number, lang: BroadcastLang = 'cz'): string {
  const tier = getShindoTier(mmiToShindoKey(mmi));
  return lang === 'jp' ? tier.labelJp : tier.labelCz;
}

function magnitudeToCzechText(mw: number): string {
  return (Math.round(mw * 10) / 10).toFixed(1).replace('.', ' celých ');
}

function formatEventTime(ms: number, lang: BroadcastLang): string {
  const d = new Date(ms);
  const h = d.getHours();
  const m = String(d.getMinutes()).padStart(2, '0');
  if (lang === 'jp') {
    const isPm = h >= 12;
    const h12 = h % 12 === 0 ? 12 : h % 12;
    return `${isPm ? '午後' : '午前'}${h12}時${m}分ごろ`;
  }
  return `${String(h).padStart(2, '0')}:${m}`;
}

function pickBroadcastVoice(
  voices: SpeechSynthesisVoice[],
  speakLang: BroadcastLang,
  desiredGender: 'female' | 'male'
): { voice: SpeechSynthesisVoice | null; matchedGender: boolean } {
  const prefix = speakLang === 'jp' ? 'ja' : 'cs';
  const langVoices = voices.filter((v) => v.lang.toLowerCase().startsWith(prefix));
  if (langVoices.length === 0) return { voice: null, matchedGender: false };

  const maleHints =
    speakLang === 'jp'
      ? [
          'keita',
          'ichiro',
          'otoya',
          'hattori',
          'kenji',
          'takumi',
          'naoki',
          'daichi',
          'show',
          'satoshi',
          'kaito',
          'hiro',
          'male',
          '男',
        ]
      : ['antonin', 'vojtech', 'jakub', 'pavel', 'jan', 'male', 'muž'];
  const femaleHints =
    speakLang === 'jp'
      ? [
          'haruka',
          'ayumi',
          'kyoko',
          'nanami',
          'o-ren',
          'sayaka',
          'mizuki',
          'google 日本語',
          'samantha',
          'female',
          '女',
        ]
      : ['vlasta', 'zuzana', 'iveta', 'female', 'žena'];

  if (desiredGender === 'female') {
    const explicitFemale = langVoices.find((v) => {
      const n = v.name.toLowerCase();
      return femaleHints.some((h) => n.includes(h)) && !maleHints.some((h) => n.includes(h));
    });
    if (explicitFemale) return { voice: explicitFemale, matchedGender: true };
    const nonMale = langVoices.find((v) => {
      const n = v.name.toLowerCase();
      return !maleHints.some((h) => n.includes(h));
    });
    return { voice: nonMale || langVoices[0], matchedGender: Boolean(nonMale) };
  }

  const explicitMale = langVoices.find((v) => {
    const n = v.name.toLowerCase();
    return maleHints.some((h) => n.includes(h)) && !femaleHints.some((h) => n.includes(h));
  });
  if (explicitMale) return { voice: explicitMale, matchedGender: true };

  const nonFemale = langVoices.find((v) => {
    const n = v.name.toLowerCase();
    return !femaleHints.some((h) => n.includes(h));
  });
  return { voice: nonFemale || langVoices[0], matchedGender: false };
}

function buildTsunamiUpgradeLines(
  nextAssessment: TsunamiAssessment,
  prevAssessment: TsunamiAssessment,
  step: number,
  speakLang: BroadcastLang,
  label: string
): string[] {
  const tierRaised = nextAssessment.level !== prevAssessment.level;
  if (speakLang === 'jp') {
    return [
      `ここで緊急の速報です！気象庁は${label}の津波情報を更新し、${
        tierRaised
          ? `${nextAssessment.labelJp}に引き上げました！`
          : `${nextAssessment.labelJp}の予想高さを引き上げました！`
      }`,
      `先ほどよりも高い、予想${nextAssessment.estimatedHeightM}の津波が到達するおそれがあります。海岸付近は極めて危険です！`,
      `今すぐ避難を始めている方も、さらに高い場所、高台や頑丈な建物の上層階へ移動してください！`,
      `更新された第1波の到達予想時刻と予想高さを改めてお伝えします。`,
    ];
  }
  return [
    `Pozor, přerušujeme zprávu! Úřady právě aktualizovaly varování pro oblast ${label} — ${
      tierRaised
        ? `bylo zvýšeno na ${nextAssessment.labelCz}!`
        : `odhadovaná výška vlny byla zvýšena!`
    }`,
    `Aktualizace číslo ${step}: nyní hrozí ještě vyšší vlny až ${nextAssessment.estimatedHeightM}. Pobřeží je extrémně nebezpečné!`,
    `I pokud se už evakuujete, okamžitě se přesuňte ještě výše do kopců nebo do vyšších pater pevných budov!`,
    `Podívejte se nyní na aktualizovanou tabulku času a výšky první vlny.`,
  ];
}

export const TVBroadcastMode: React.FC<TVBroadcastModeProps> = ({
  regionId,
  history,
  muted,
  onToggleMute,
  onBackToSim,
}) => {
  const [selectedQuakeId, setSelectedQuakeId] = useState<string>(history[0]?.id || '');
  const [mediaKind, setMediaKind] = useState<MediaSourceKind>('sample_tokyo');
  const [customUrl, setCustomUrl] = useState<string | null>(null);
  const [customFileName, setCustomFileName] = useState<string>('');
  const [audioSource, setAudioSource] = useState<'authentic_jp' | 'synth'>('authentic_jp');
  const [lang, setLang] = useState<BroadcastLang>('jp');
  const [jpAnchorGender, setJpAnchorGender] = useState<'female' | 'male'>('female');
  const [voiceEnabled, setVoiceEnabled] = useState<boolean>(true);
  const [studioTremorEnabled, setStudioTremorEnabled] = useState<boolean>(true);
  const [miniTsunamiToggle, setMiniTsunamiToggle] = useState<boolean>(true);
  const [tsunamiUpdateMode, setTsunamiUpdateMode] = useState<'auto' | 'custom'>('auto');
  const [customTsunamiUpdates, setCustomTsunamiUpdates] = useState<number>(9);
  const [customScenarios, setCustomScenarios] = useState<CustomTsunamiScenario[]>(() =>
    loadCustomTsunamiScenarios()
  );
  const [activeScenarioId, setActiveScenarioId] = useState<string | null>(() => {
    const loaded = loadCustomTsunamiScenarios();
    return loaded[0]?.id ?? null;
  });
  const [tsunamiSourceMode, setTsunamiSourceMode] = useState<'auto' | 'custom'>('auto');
  const [showSlideEditor, setShowSlideEditor] = useState<boolean>(false);
  const [standaloneSlideActive, setStandaloneSlideActive] = useState<boolean>(false);
  const [standaloneSlideIdx, setStandaloneSlideIdx] = useState<number>(0);
  const [broadcastActive, setBroadcastActive] = useState<boolean>(false);
  const [showControls, setShowControls] = useState<boolean>(true);
  const [elapsedSec, setElapsedSec] = useState<number>(0);
  const [phase, setPhase] = useState<BroadcastPhase>('idle');
  const [studioLineIndex, setStudioLineIndex] = useState<number>(0);
  const [tsunamiLineIndex, setTsunamiLineIndex] = useState<number>(0);
  const [tableLineIndex, setTableLineIndex] = useState<number>(0);
  const [coastalLineIndex, setCoastalLineIndex] = useState<number>(0);
  const [showMiniTsunami, setShowMiniTsunami] = useState<boolean>(false);
  const [upgradeStep, setUpgradeStep] = useState<number>(0);
  const [plannedUpgrades, setPlannedUpgrades] = useState<number>(0);
  const [overrideTsunamiLines, setOverrideTsunamiLines] = useState<string[] | null>(null);
  const [eventTimeMs, setEventTimeMs] = useState<number>(() => Date.now());
  const [anchorSpeaking, setAnchorSpeaking] = useState<boolean>(false);
  const [studioShaking, setStudioShaking] = useState<boolean>(false);
  const [activeStudioCamIdx, setActiveStudioCamIdx] = useState<number>(0);
  const [clockText, setClockText] = useState<string>(() =>
    new Date().toLocaleTimeString('cs-CZ', { hour12: false })
  );
  const [recordStatus, setRecordStatus] = useState<TvRecorderStatus>('idle');
  const [recordElapsedSec, setRecordElapsedSec] = useState<number>(0);
  const [recordFeedback, setRecordFeedback] = useState<{
    kind: 'ok' | 'err';
    text: string;
  } | null>(null);

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const tvViewportRef = useRef<HTMLDivElement | null>(null);
  const mediaShakeRef = useRef<HTMLDivElement | null>(null);
  const studioShakeRef = useRef<HTMLDivElement | null>(null);
  const studioCamShakeRef = useRef<HTMLImageElement | null>(null);
  const recorderRef = useRef<TVBroadcastRecorder | null>(null);
  const recordTimerRef = useRef<number | null>(null);
  const recordFeedbackTimerRef = useRef<number | null>(null);
  const recordStateRef = useRef<TvRecordFrameState | null>(null);
  const flagsRef = useRef({
    pStarted: false,
    sStarted: false,
    settleStarted: false,
    studioStarted: false,
    studioShakeStarted: false,
  });

  const studioTimerRef = useRef<number | null>(null);
  const returnTimerRef = useRef<number | null>(null);
  const standaloneTimerRef = useRef<number | null>(null);
  const upgradeInterruptTimerRef = useRef<number | null>(null);
  const activeSessionIdRef = useRef<number>(0);
  const upgradeStepRef = useRef<number>(0);
  const plannedUpgradesRef = useRef<number>(0);
  const studioShakeRafRef = useRef<number>(0);
  const mutedRef = useRef(muted);
  const voiceEnabledRef = useRef(voiceEnabled);
  const langRef = useRef(lang);
  const jpAnchorGenderRef = useRef(jpAnchorGender);
  const studioTremorEnabledRef = useRef(studioTremorEnabled);
  const miniTsunamiToggleRef = useRef(miniTsunamiToggle);

  const applyShakeTransform = (x: number, y: number, rot: number, scale: number) => {
    const tf =
      x === 0 && y === 0 && rot === 0 && scale === 1
        ? 'translate3d(0px, 0px, 0px) rotate(0deg) scale(1)'
        : `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, 0px) rotate(${rot.toFixed(2)}deg) scale(${scale.toFixed(3)})`;
    if (mediaShakeRef.current) mediaShakeRef.current.style.transform = tf;
    if (studioShakeRef.current) studioShakeRef.current.style.transform = tf;
  };

  useEffect(() => {
    mutedRef.current = muted;
    if (muted && typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
      setAnchorSpeaking(false);
    }
  }, [muted]);

  useEffect(() => {
    voiceEnabledRef.current = voiceEnabled;
  }, [voiceEnabled]);

  useEffect(() => {
    langRef.current = lang;
  }, [lang]);

  useEffect(() => {
    jpAnchorGenderRef.current = jpAnchorGender;
  }, [jpAnchorGender]);

  useEffect(() => {
    studioTremorEnabledRef.current = studioTremorEnabled;
  }, [studioTremorEnabled]);

  useEffect(() => {
    miniTsunamiToggleRef.current = miniTsunamiToggle;
  }, [miniTsunamiToggle]);

  useEffect(() => {
    if (!selectedQuakeId && history.length > 0) {
      setSelectedQuakeId(history[0].id);
    }
  }, [history, selectedQuakeId]);

  const stopAllTimersAndAudio = () => {
    activeSessionIdRef.current += 1;
    if (studioTimerRef.current) {
      window.clearTimeout(studioTimerRef.current);
      studioTimerRef.current = null;
    }
    if (returnTimerRef.current) {
      window.clearTimeout(returnTimerRef.current);
      returnTimerRef.current = null;
    }
    if (standaloneTimerRef.current) {
      window.clearTimeout(standaloneTimerRef.current);
      standaloneTimerRef.current = null;
    }
    if (upgradeInterruptTimerRef.current) {
      window.clearTimeout(upgradeInterruptTimerRef.current);
      upgradeInterruptTimerRef.current = null;
    }
    if (studioShakeRafRef.current) {
      cancelAnimationFrame(studioShakeRafRef.current);
      studioShakeRafRef.current = 0;
    }
    seismoAudio.stopAllBroadcastAudio();
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
    setAnchorSpeaking(false);
    setStudioShaking(false);
  };

  useEffect(() => {
    return () => {
      if (customUrl) URL.revokeObjectURL(customUrl);
    };
  }, [customUrl]);

  useEffect(() => {
    return () => {
      stopAllTimersAndAudio();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    const id = window.setInterval(() => {
      setClockText(new Date().toLocaleTimeString('cs-CZ', { hour12: false }));
    }, 1000);
    return () => window.clearInterval(id);
  }, []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.code === 'KeyH') setShowControls((v) => !v);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const selectedQuake: QuakeHistoryEntry | null =
    history.find((h) => h.id === selectedQuakeId) || history[0] || null;
  const targetRegion = selectedQuake ? REGIONS[selectedQuake.regionId] : REGIONS[regionId];

  const analysis = useMemo(() => {
    if (!selectedQuake) return null;
    const { vpKmS, vsKmS } = getWaveVelocities(selectedQuake.depthKm);

    const ranked = targetRegion.stations
      .map((st) => {
        const distKm = haversineKm(selectedQuake.lat, selectedQuake.lon, st.lat, st.lon);
        const pArr = getArrivalTimeSec(distKm, selectedQuake.depthKm, vpKmS);
        const sArr = getArrivalTimeSec(distKm, selectedQuake.depthKm, vsKmS);
        const pga = estimatePgaGal(selectedQuake.magnitude, distKm, selectedQuake.depthKm);
        const mmi = pgaToMmi(pga);
        const shindoKey = mmiToShindoKey(mmi);
        const tier = getShindoTier(shindoKey);
        return { station: st, distKm, pArr, sArr, pga, mmi, shindoKey, tier };
      })
      .sort((a, b) => b.mmi - a.mmi || a.distKm - b.distKm);

    const maxMmi = ranked[0]?.mmi || 1;
    const minMmi = ranked[ranked.length - 1]?.mmi || 1;
    const maxShindoCz = toJmaShindo(maxMmi, 'cz');
    const maxShindoJp = toJmaShindo(maxMmi, 'jp');
    const minShindoCz = toJmaShindo(minMmi, 'cz');
    const minShindoJp = toJmaShindo(minMmi, 'jp');

    const mw = selectedQuake.magnitude;
    const depthFactor = Math.max(0.45, Math.min(1.0, 1.05 - selectedQuake.depthKm / 650));

    // Rank all Japanese regional cameras by real physics MMI so shaking reacts to magnitude & distance
    const rankedJapanCams = rankJapanCamerasForQuake(
      selectedQuake.lat,
      selectedQuake.lon,
      mw,
      selectedQuake.depthKm
    );

    const magNorm = Math.max(0.06, Math.min(1.0, (mw - 2.0) / 7.2));
    // Compute selected camera's true local shaking (e.g. Mw 2 barely moves; Shindo 6- shakes violently!)
    const selectedCamObj = JAPAN_LIVE_CAMERAS.find(
      (c) =>
        (mediaKind === 'sample_tokyo' && c.id === 'cam_tokyo') || c.id === mediaKind
    );
    const selectedCamMmi = selectedCamObj
      ? pgaToMmi(
          estimatePgaGal(
            mw,
            haversineKm(selectedQuake.lat, selectedQuake.lon, selectedCamObj.lat, selectedCamObj.lon),
            selectedQuake.depthKm
          )
        )
      : maxMmi;
    const effectiveShakeBasePx = mmiToCameraShakePx(selectedCamMmi);
    const pShakePx = Math.max(0.25, effectiveShakeBasePx * 0.34);
    const sShakePx = Math.max(0.45, effectiveShakeBasePx) * (0.9 + depthFactor * 0.15);
    const sDurationSec = 4.6 + magNorm * 7.2;

    const baseTsunami = assessTsunamiRisk(
      targetRegion,
      selectedQuake.lat,
      selectedQuake.lon,
      selectedQuake.magnitude,
      selectedQuake.depthKm
    );
    const upgradeChance = getTsunamiUpgradeChance(baseTsunami, selectedQuake.magnitude);
    const stagedTsunami = getStagedTsunamiAssessment(
      targetRegion,
      selectedQuake.lat,
      selectedQuake.lon,
      selectedQuake.magnitude,
      selectedQuake.depthKm,
      upgradeStep,
      plannedUpgrades
    );
    const tsunami = stagedTsunami.assessment;
    const tsunamiEffectiveMw = stagedTsunami.effectiveMagnitude;

    const realSpGap = Math.max(2, (ranked[1]?.sArr || 10) - (ranked[1]?.pArr || 6));
    const pArriveSec = 2.4;
    const sArriveSec = pArriveSec + Math.max(5.5, Math.min(10.0, realSpGap * 0.52));
    const sEndSec = sArriveSec + sDurationSec;
    const studioStartSec = sEndSec + 2.4;

    const isJapanFocus =
      (targetRegion.id === 'japan' && selectedQuake.lon >= 129.0) ||
      (targetRegion.id === 'world' &&
        selectedQuake.lat >= 29.5 &&
        selectedQuake.lat <= 46.5 &&
        selectedQuake.lon >= 129.0 &&
        selectedQuake.lon <= 147.5);
    const warnedJapanPrefs = isJapanFocus
      ? getWarnedJapanPrefectures(
          selectedQuake.lat,
          selectedQuake.lon,
          selectedQuake.magnitude,
          selectedQuake.depthKm,
          4.0
        )
      : [];

    const affectedRanked = ranked.filter((r) => r.mmi >= 4.0).slice(0, 10);
    const displayRanked = affectedRanked.length > 0 ? affectedRanked : ranked.slice(0, 9);

    const warnedNamesCz =
      warnedJapanPrefs.length > 0
        ? warnedJapanPrefs.slice(0, 10).map((w) => w.pref.nameEn)
        : displayRanked.map((r) => r.station.name);
    const warnedNamesJp =
      warnedJapanPrefs.length > 0
        ? warnedJapanPrefs.slice(0, 10).map((w) => w.pref.nameJp)
        : displayRanked.map((r) => getStationDisplayName(r.station.id, r.station.name, 'jp'));

    const jpLabel = localizeLabelToJp(selectedQuake.label, targetRegion);
    const czLabel = selectedQuake.label;
    const occurTimeCz = formatEventTime(eventTimeMs, 'cz');
    const occurTimeJp = formatEventTime(eventTimeMs, 'jp');

    const czLines = [
      `Přerušujeme řádné vysílání kvůli mimořádné zprávě. Dnes v ${occurTimeCz} došlo v oblasti ${czLabel} k silnému zemětřesení.`,
      `Podle prvních odhadů dosáhla síla zemětřesení ${magnitudeToCzechText(mw)} magnitudo a ohnisko leží v hloubce ${selectedQuake.depthKm} kilometrů pod povrchem. Maximální intenzita dosahuje stupně ${maxShindoCz}.`,
      `Prosíme všechny obyvatele v zasažených oblastech: zachovejte klid, vzdalte se od oken a polic, zkontrolujte plyn a nevstupujte k pobřeží ani do poškozených budov.`,
      `Nyní se podívejte na podrobnou mapu intenzity otřesů. Nejsilnější otřesy kolem stupně ${maxShindoCz} byly naměřeny v oblastech ${warnedNamesCz.slice(0, 3).join(', ')}.`,
      `V širším okolí ${warnedNamesCz.slice(3, 6).join(', ')} jsou otřesy slabší a na opačném konci země klesají na stupeň ${minShindoCz}. Počítat musíme i s následnými dotřesy.`,
      tsunami.level !== 'none'
        ? `Pozor, protože zemětřesení vzniklo pod mořem, bylo vydáno ${tsunami.labelCz.toLowerCase()}. Nyní okamžitě přepínáme na mapu varování před tsunami!`
        : `Zemětřesení nastalo na pevnině nebo ve velké hloubce, takže varování před tsunami nebylo vydáno. Situaci nadále sledujeme a vracíme se do programu.`,
    ];

    const jpLines = [
      `番組を中断して緊急の地震情報をお伝えします。${occurTimeJp}、${jpLabel}で強い地震が発生しました。`,
      `地震の規模を示すマグニチュードは${mw.toFixed(1)}、震源の深さはおよそ${selectedQuake.depthKm}キロメートルと推定されます。最大震度は${maxShindoJp}です。`,
      `強い揺れを感じた地域の方は、身の安全を確保してください。火の始末を確認し、割れたガラスや崩れやすい建物の近くには絶対に近づかないでください。`,
      `ここで全国の震度分布図をご覧ください。震源に近い${warnedNamesJp.slice(0, 3).join('、')}では震度${maxShindoJp}の激しい揺れを観測しています。`,
      `また、${warnedNamesJp.slice(3, 6).join('、')}など広い範囲で揺れが続いており、離れた地域では震度${minShindoJp}となっています。今後も強い余震に警戒してください。`,
      tsunami.level !== 'none'
        ? `この地震により、気象庁は${tsunami.labelJp}を発表しました。続いて津波警報の地図をお伝えします。沿岸部の方は今すぐ避難の準備をしてください。`
        : `なお、この地震による津波の心配はありません。引き続き最新の情報に注意してください。まもなく通常の番組に戻ります。`,
    ];

    const tsunamiLinesCz =
      tsunami.level === 'major'
        ? [
            `Velké varování před tsunami! V oblasti ${czLabel} hrozí ničivé vlny o výšce až ${tsunami.estimatedHeightM}.`,
            `Všichni lidé u pobřeží, v přístavech a podél řek se musí okamžitě přesunout co nejvýše do kopců nebo do vyšších pater pevných evakuačních budov!`,
            `Nikdo se nesmí vracet pro věci ani se chodit dívat na moře. Vlna tsunami je rychlejší než člověk a přichází opakovaně — druhá či třetí vlna bývá ještě mnohem vyšší!`,
            `Zůstaňte nahoře v bezpečí, dokud úřady varování oficiálně nezruší. Nyní vám ukážeme tabulku očekávaného času a výšky první vlny.`,
          ]
        : tsunami.level === 'warning'
          ? [
              `Varování před tsunami! U pobřeží v oblasti ${czLabel} se očekávají nebezpečné vlny o výšce ${tsunami.estimatedHeightM}.`,
              `Okamžitě opusťte pláže, přístavy i nízko položená pobřežní místa a vydejte se co nejrychleji na vyvýšené místo dál od moře.`,
              `Tsunami přichází ve více vlnách po sobě a může trvat několik hodin. V žádném případě se nevracejte ke břehu, dokud nebude varování odvoláno!`,
              `Sledujte nyní tabulku předpokládaného příchodu a výšky první vlny pro jednotlivé oblasti.`,
            ]
          : [
              `Upozornění na tsunami! U pobřeží hrozí silné proudy a vlny o výšce do ${tsunami.estimatedHeightM}.`,
              `Všichni lidé ve vodě i na plážích musí okamžitě vyjít na břeh a přesunout se výše do bezpečí mimo dosah vln.`,
              `Nevstupujte do přístavů ani k ústím řek. Vlny se mohou nečekaně opakovat po několik hodin.`,
              `Nyní vám přinášíme přehlednou tabulku s očekávanými časy příchodu první vlny.`,
            ];

    const tsunamiLinesJp =
      tsunami.level === 'major'
        ? [
            `大津波警報が発表されました！${jpLabel}を中心に、予想される津波の高さは${tsunami.estimatedHeightM}に達するおそれがあります。`,
            `海岸や川の近くにいる方は、ただちに少しでも高い場所、高台や避難ビルの上層階へ全力で逃げてください！絶対に海の様子を見に行かないでください。`,
            `荷物を取るために戻ることは大変危険です。津波は何度も繰り返し押し寄せ、第2波や第3波がさらに高くなることがあります。`,
            `警報がすべて解除されるまで、絶対に高い場所から降りないでください。続いて、各地の津波第1波の到達予想時刻と予想高さをお伝えします。`,
          ]
        : tsunami.level === 'warning'
          ? [
              `津波警報が発表されました。予想される津波の高さは${tsunami.estimatedHeightM}です。`,
              `海岸付近や川沿いにいる方は、今すぐ高い場所へ避難してください。低い場所にとどまらないでください。`,
              `津波は繰り返し到達するおそれがあり、予想より早く到達する場合があります。警報が解除されるまで、安全な高台から降りないでください。`,
              `続いて、第1波の到達予想時刻と予想高さの表をご覧ください。`,
            ]
          : [
              `津波注意報が発表されました。海の中や海岸付近は強い流れがあり危険です。予想される高さは${tsunami.estimatedHeightM}です。`,
              `ただちに海から上がり、海岸や川の近くから離れて安全な高い場所へ移動してください。`,
              `注意報が解除されるまで、海岸付近や河口には絶対に近づかないでください。`,
              `各地の第1波到達予想時刻と予想高さを表でお伝えします。`,
            ];

    const forecastRowsCz = buildTsunamiForecastRows(
      targetRegion,
      selectedQuake.lat,
      selectedQuake.lon,
      mw,
      eventTimeMs,
      tsunami,
      'cz'
    );
    const forecastRowsJp = buildTsunamiForecastRows(
      targetRegion,
      selectedQuake.lat,
      selectedQuake.lon,
      mw,
      eventTimeMs,
      tsunami,
      'jp'
    );

    const rowSampleCz = forecastRowsCz
      .slice(0, 3)
      .map((r) => `${r.name} (${r.arrivalLabel}, výška ${r.heightLabel})`)
      .join(', ');
    const rowSampleJp = forecastRowsJp
      .slice(0, 3)
      .map((r) => `${r.name}、${r.arrivalLabel}、予想${r.heightLabel}`)
      .join('。');

    const tableLinesCz = [
      `Nyní vidíte na celé obrazovce přehled očekávaného času příchodu a výšky první vlny tsunami pro ohrožené oblasti.`,
      rowSampleCz
        ? `Nejdříve vlna zasáhne oblasti: ${rowSampleCz}. Mějte na paměti, že skutečná vlna může dorazit i dříve a být vyšší než odhad.`
        : `Pobřeží v okolí epicentra musí počítat s brzkým příchodem první vlny. Vždy hledejte nejvyšší dostupné místo.`,
      `Tabulku zmenšujeme do levého rohu a přepínáme na živou kameru z přístavu. V pravém dolním rohu sledujte blikající mapu varování před tsunami.`,
    ];

    const tableLinesJp = [
      `気象庁発表の津波第1波到達予想時刻と予想高さを、まず画面全体でお伝えします。`,
      rowSampleJp
        ? `主な対象地域は、${rowSampleJp}となっています。なお、津波は予想より早く到達し、さらに高くなることがあります。`
        : `震源に近い沿岸ではすでに津波が到達しているおそれがあります。ただちに高台へ避難してください。`,
      `表を左上に小さくして沿岸部のライブ映像に切り替えます。画面右下の津波警報の地図もあわせてご確認ください。`,
    ];

    const coastalLinesCz = [
      `Právě sledujete živý záběr z pobřežní kamery u přístavu. Při silném podmořském zemětřesení se hladina moře může nejdříve náhle stáhnout a vzápětí udeří mohutná vlna.`,
      `Jak vidíte na horizontu, vlna tsunami má obrovskou sílu a přichází v celé sérii po sobě. Nesnažte se ji natáčet ani fotografovat u pobřeží!`,
      `Odhadovaná výška v zasažené oblasti dosahuje až ${tsunami.estimatedHeightM}. Zůstaňte ve vyšších polohách, daleko od přístavů, pláží a ústí řek.`,
      `Toto varování potrvá několik hodin, protože i druhá a třetí vlna mohou být ještě nebezpečnější. Nyní se vracíme do studia.`,
    ];

    const coastalLinesJp = [
      `現在ご覧いただいているのは、沿岸部に設置された中継カメラの映像です。海底で大きな地震が起きると、潮が大きく引いた直後に高い津波が押し寄せることがあります。`,
      `津波は普通の波とは全く異なり、長い水の壁となって時速数十キロ以上で岸に迫ります。絶対に港や海岸の様子を見に行かないでください。`,
      `今回予想されている津波の高さは${tsunami.estimatedHeightM}です。防波堤を越えて町や川を遡ってくるおそれがあります。今すぐ高台や避難ビルの上層階へ逃げてください。`,
      `津波は何度も繰り返し到達します。第2波・第3波がさらに高くなることがありますので、警報が解除されるまで安全な場所から降りないでください。スタジオに戻ります。`,
    ];

    const studioStationId =
      targetRegion.id === 'japan'
        ? 'jp-tyo'
        : targetRegion.id === 'europe'
          ? 'eu-prg'
          : 'gl-tyo';
    const studioSt =
      targetRegion.stations.find((s) => s.id === studioStationId) || targetRegion.stations[0];
    const studioDistKm = haversineKm(selectedQuake.lat, selectedQuake.lon, studioSt.lat, studioSt.lon);
    const studioMmi = pgaToMmi(estimatePgaGal(mw, studioDistKm, selectedQuake.depthKm));
    const shouldShakeStudio = studioMmi >= 3.2 || mw >= 6.8;

    return {
      ranked,
      maxMmi,
      magNorm,
      pShakePx,
      sShakePx,
      pArriveSec,
      sArriveSec,
      sEndSec,
      studioStartSec,
      baseTsunami,
      upgradeChance,
      tsunami,
      tsunamiEffectiveMw,
      warnedNamesCz,
      warnedNamesJp,
      jpLabel,
      czLabel,
      occurTimeCz,
      occurTimeJp,
      czLines,
      jpLines,
      tsunamiLinesCz,
      tsunamiLinesJp,
      tableLinesCz,
      tableLinesJp,
      coastalLinesCz,
      coastalLinesJp,
      shouldShakeStudio,
      rankedJapanCams,
      selectedCamMmi,
    };
  }, [selectedQuake, targetRegion, eventTimeMs, upgradeStep, plannedUpgrades, mediaKind]);

  // Auto-switch regional live cameras during pre-tsunami earthquake studio phase
  useEffect(() => {
    if (phase !== 'studio' || !analysis || analysis.rankedJapanCams.length === 0) return;
    setActiveStudioCamIdx(0);
    const id = window.setInterval(() => {
      setActiveStudioCamIdx((prev) => (prev + 1) % Math.min(5, analysis.rankedJapanCams.length));
    }, 3100);
    return () => window.clearInterval(id);
  }, [phase, analysis]);

  // Animate real physics-based shaking on the active regional camera PiP inside the studio
  useEffect(() => {
    if (phase !== 'studio' || !analysis) return;
    const camEntry =
      analysis.rankedJapanCams[
        activeStudioCamIdx % Math.max(1, Math.min(5, analysis.rankedJapanCams.length))
      ];
    if (!camEntry) return;
    const baseAmp = camEntry.shakePx;
    let rafId = 0;
    const startMs = performance.now();

    const loop = (now: number) => {
      const el = studioCamShakeRef.current;
      if (el) {
        const dt = (now - startMs) / 1000;
        const env = baseAmp <= 1.2 ? 1 : 0.72 + 0.28 * Math.sin(dt * 3.4);
        const amp = Math.min(18, baseAmp * 0.42) * env;
        const tx = (Math.sin(now * 0.055) * 0.72 + (Math.random() - 0.5) * 0.45) * amp;
        const ty = (Math.cos(now * 0.068) * 0.65 + (Math.random() - 0.5) * 0.4) * amp * 0.8;
        const rot = Math.sin(now * 0.04) * Math.min(1.6, baseAmp * 0.045) * env;
        const sc = 1.0 + Math.min(0.16, (amp * 2.1) / 120 + (baseAmp > 2 ? 0.025 : 0));
        el.style.transform = `translate3d(${tx.toFixed(1)}px, ${ty.toFixed(1)}px, 0) rotate(${rot.toFixed(2)}deg) scale(${sc.toFixed(3)})`;
      }
      rafId = requestAnimationFrame(loop);
    };
    rafId = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(rafId);
  }, [phase, activeStudioCamIdx, analysis]);

  const handleChangeCustomScenarios = (
    next: CustomTsunamiScenario[],
    nextActiveId: string | null
  ) => {
    setCustomScenarios(next);
    setActiveScenarioId(nextActiveId);
    saveCustomTsunamiScenarios(next);
  };

  const activeCustomScenario = useMemo(
    () => customScenarios.find((s) => s.id === activeScenarioId) || customScenarios[0] || null,
    [customScenarios, activeScenarioId]
  );

  const handlePlayStandaloneSlides = (scenario: CustomTsunamiScenario) => {
    if (!scenario || scenario.slides.length === 0) return;
    seismoAudio.unlock();
    stopAllTimersAndAudio();
    setShowSlideEditor(false);
    setTsunamiSourceMode('custom');
    setActiveScenarioId(scenario.id);
    setStandaloneSlideActive(true);
    setStandaloneSlideIdx(0);
    setUpgradeStep(0);
    setPlannedUpgrades(Math.max(0, scenario.slides.length - 1));
    setShowMiniTsunami(false);
    setBroadcastActive(true);
    setPhase('tsunami');
    setOverrideTsunamiLines(null);
    setTsunamiLineIndex(0);

    const sessionId = ++activeSessionIdRef.current;

    const showSlideAt = (idx: number) => {
      if (activeSessionIdRef.current !== sessionId) return;
      setStandaloneSlideIdx(idx);
      setUpgradeStep(idx);
      setPhase('tsunami');
      seismoAudio.playTsunamiAlarm(true);

      const alarmMs = idx === 0 ? 4800 : 3200;
      const holdMs = idx === scenario.slides.length - 1 ? 5200 : 4200;

      standaloneTimerRef.current = window.setTimeout(() => {
        if (activeSessionIdRef.current !== sessionId) return;
        seismoAudio.stopTsunamiAlarm();
        standaloneTimerRef.current = window.setTimeout(() => {
          if (activeSessionIdRef.current !== sessionId) return;
          if (idx + 1 < scenario.slides.length) {
            showSlideAt(idx + 1);
          } else {
            setShowMiniTsunami(true);
            setPhase('returned_studio');
            setBroadcastActive(false);
          }
        }, holdMs);
      }, alarmMs);
    };

    showSlideAt(0);
  };

  const triggerStudioTremor = (magNorm: number) => {
    setStudioShaking(true);
    seismoAudio.startQuakeAmbience(Math.max(0.45, magNorm * 0.95));
    const startMs = performance.now();
    const durationMs = 5200;
    const maxPx = 12 + magNorm * 28;

    const anim = (now: number) => {
      const elapsed = now - startMs;
      if (elapsed >= durationMs) {
        setStudioShaking(false);
        applyShakeTransform(0, 0, 0, 1);
        seismoAudio.stopQuakeAmbience();
        return;
      }
      const progress = elapsed / durationMs;
      const env = (1 - Math.exp(-elapsed / 220)) * Math.exp(-Math.max(0, progress - 0.35) * 2.2);
      const amp = maxPx * env;
      applyShakeTransform(
        (Math.sin(now * 0.044) * 0.8 + (Math.random() - 0.5) * 0.55) * amp,
        (Math.cos(now * 0.053) * 0.72 + (Math.random() - 0.5) * 0.45) * amp * 0.82,
        Math.sin(now * 0.032) * (0.55 + magNorm * 1.9) * env,
        1.0 + Math.min(0.18, (amp * 2.9) / 280 + 0.025)
      );
      studioShakeRafRef.current = requestAnimationFrame(anim);
    };

    studioShakeRafRef.current = requestAnimationFrame(anim);
  };

  const startStudioBroadcastSequence = (
    lines: string[],
    tsunamiLines: string[],
    tableLines: string[],
    speakLang: BroadcastLang
  ) => {
    setStudioLineIndex(0);
    setTsunamiLineIndex(0);
    setTableLineIndex(0);

    const activeSessionId = ++activeSessionIdRef.current;

    const returnToOriginalMedia = () => {
      if (activeSessionIdRef.current !== activeSessionId) return;
      seismoAudio.stopTsunamiAlarm();
      seismoAudio.stopQuakeAmbience();
      setPhase('returned');
      setBroadcastActive(false);
      setStudioShaking(false);
      applyShakeTransform(0, 0, 0, 1);
      if (videoRef.current) {
        videoRef.current.play().catch(() => {});
      }
    };

    const returnToStudioWithMiniOverlay = (sessionId: number) => {
      if (activeSessionIdRef.current !== sessionId) return;
      seismoAudio.stopTsunamiAlarm();
      seismoAudio.stopQuakeAmbience();
      setShowMiniTsunami(true);
      setStudioLineIndex(2);
      setPhase('returned_studio');
      setBroadcastActive(false);
      setAnchorSpeaking(false);
      setStudioShaking(false);
      applyShakeTransform(0, 0, 0, 1);
    };

    const speakSequence = (
      seqLines: string[],
      sessionId: number,
      onLineIndex: (idx: number) => void,
      onComplete: () => void,
      onLineEnter?: (idx: number) => void,
      urgentRate = false
    ) => {
      const speakLine = (idx: number) => {
        if (activeSessionIdRef.current !== sessionId) return;
        if (idx >= seqLines.length) {
          onComplete();
          return;
        }
        onLineIndex(idx);
        onLineEnter?.(idx);

        const text = seqLines[idx];
        const fallbackMs = Math.max(4200, text.length * (speakLang === 'jp' ? 118 : 66));

        const canSpeak =
          voiceEnabledRef.current &&
          !mutedRef.current &&
          typeof window !== 'undefined' &&
          'speechSynthesis' in window;

        if (canSpeak) {
          try {
            window.speechSynthesis.cancel();
            const utter = new SpeechSynthesisUtterance(text);
            utter.lang = speakLang === 'jp' ? 'ja-JP' : 'cs-CZ';
            utter.rate = urgentRate
              ? speakLang === 'jp'
                ? 1.11
                : 1.06
              : speakLang === 'jp'
                ? 1.04
                : 1.01;

            const voices = window.speechSynthesis.getVoices();
            const desiredGender = speakLang === 'jp' ? jpAnchorGenderRef.current : 'male';
            const { voice: matchedVoice, matchedGender } = pickBroadcastVoice(
              voices,
              speakLang,
              desiredGender
            );
            if (matchedVoice) utter.voice = matchedVoice;
            if (desiredGender === 'female') {
              utter.pitch = urgentRate ? 1.04 : 1.0;
            } else {
              utter.pitch = matchedGender
                ? urgentRate
                  ? 0.96
                  : 0.91
                : urgentRate
                  ? 0.80
                  : 0.76;
            }

            let advanced = false;
            const goNext = () => {
              if (advanced || activeSessionIdRef.current !== sessionId) return;
              advanced = true;
              if (studioTimerRef.current) {
                window.clearTimeout(studioTimerRef.current);
                studioTimerRef.current = null;
              }
              setAnchorSpeaking(false);
              studioTimerRef.current = window.setTimeout(() => speakLine(idx + 1), 460);
            };

            utter.onstart = () => {
              if (activeSessionIdRef.current === sessionId) setAnchorSpeaking(true);
            };
            utter.onend = goNext;
            utter.onerror = goNext;

            setAnchorSpeaking(true);
            window.speechSynthesis.speak(utter);

            studioTimerRef.current = window.setTimeout(goNext, fallbackMs + 5500);
            return;
          } catch {
            // fallback
          }
        }

        setAnchorSpeaking(true);
        studioTimerRef.current = window.setTimeout(() => {
          if (activeSessionIdRef.current !== sessionId) return;
          setAnchorSpeaking(false);
          studioTimerRef.current = window.setTimeout(() => speakLine(idx + 1), 460);
        }, fallbackMs);
      };

      speakLine(0);
    };

    const runTsunamiCycle = (
      sessionId: number,
      cycleTsunamiLines: string[],
      cycleTableLines: string[],
      wipeTitle: string,
      alarmDurationMs: number,
      isUpgrade: boolean
    ) => {
      if (activeSessionIdRef.current !== sessionId) return;

      const maybeScheduleSurpriseUpgrade = () => {
        if (!selectedQuake || upgradeStepRef.current >= plannedUpgradesRef.current) return;
        if (upgradeInterruptTimerRef.current) {
          window.clearTimeout(upgradeInterruptTimerRef.current);
        }
        // Unpredictable mid-sentence interruption while the anchor is still speaking!
        const delayMs = 3400 + Math.random() * 5000;
        upgradeInterruptTimerRef.current = window.setTimeout(() => {
          if (activeSessionIdRef.current !== sessionId) return;
          if (upgradeStepRef.current >= plannedUpgradesRef.current) return;

          // Abruptly cut off the anchor mid-sentence
          const nextSessionId = ++activeSessionIdRef.current;
          if (studioTimerRef.current) {
            window.clearTimeout(studioTimerRef.current);
            studioTimerRef.current = null;
          }
          if (returnTimerRef.current) {
            window.clearTimeout(returnTimerRef.current);
            returnTimerRef.current = null;
          }
          if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
            window.speechSynthesis.cancel();
          }
          setAnchorSpeaking(false);
          seismoAudio.stopQuakeAmbience();

          const prevStep = upgradeStepRef.current;
          const nextStep = prevStep + 1;
          upgradeStepRef.current = nextStep;
          setUpgradeStep(nextStep);

          const prevStaged = getStagedTsunamiAssessment(
            targetRegion,
            selectedQuake.lat,
            selectedQuake.lon,
            selectedQuake.magnitude,
            selectedQuake.depthKm,
            prevStep,
            plannedUpgradesRef.current
          );
          const nextStaged = getStagedTsunamiAssessment(
            targetRegion,
            selectedQuake.lat,
            selectedQuake.lon,
            selectedQuake.magnitude,
            selectedQuake.depthKm,
            nextStep,
            plannedUpgradesRef.current
          );

          const localizedLabel =
            speakLang === 'jp'
              ? localizeLabelToJp(selectedQuake.label, targetRegion)
              : selectedQuake.label;

          const upgradeLines = buildTsunamiUpgradeLines(
            nextStaged.assessment,
            prevStaged.assessment,
            nextStep,
            speakLang,
            localizedLabel
          );
          setOverrideTsunamiLines(upgradeLines);

          const upgradedRows = buildTsunamiForecastRows(
            targetRegion,
            selectedQuake.lat,
            selectedQuake.lon,
            nextStaged.effectiveMagnitude,
            eventTimeMs,
            nextStaged.assessment,
            speakLang
          );
          const sample = upgradedRows
            .slice(0, 3)
            .map((r) =>
              speakLang === 'jp'
                ? `${r.name}、${r.arrivalLabel}、予想${r.heightLabel}`
                : `${r.name} (${r.arrivalLabel}, výška ${r.heightLabel})`
            )
            .join(speakLang === 'jp' ? '。' : ', ');

          const upgradedTableLines =
            speakLang === 'jp'
              ? [
                  `更新された津波第1波到達予想時刻と予想高さです。`,
                  sample
                    ? `主な地域は、${sample}へと引き上げられました。ただちに高い場所へ逃げてください。`
                    : `震源に近い沿岸は極めて危険です。さらに高い場所へ移動してください。`,
                  `画面左上の更新された津波警報マップを確認し、警報が解除されるまで安全な場所にとどまってください。`,
                ]
              : [
                  `Zde je aktualizovaná tabulka očekávaného času a výšky první vlny tsunami.`,
                  sample
                    ? `Největší vlny se nyní čekají v oblastech: ${sample}. Okamžitě se přesuňte ještě výše!`
                    : `Pobřeží je ve vážném ohrožení. Zůstaňte co nejvýše nad hladinou moře.`,
                  `Vracíme se zpět do studia s aktualizovanou mini mapou varování před tsunami.`,
                ];

          const upgradeWipe =
            speakLang === 'jp'
              ? `【更新 ${nextStep}】${nextStaged.assessment.labelJp}`
              : `AKTUALIZACE #${nextStep} · ${nextStaged.assessment.labelCz.toUpperCase()}`;

          runTsunamiCycle(
            nextSessionId,
            upgradeLines,
            upgradedTableLines,
            upgradeWipe,
            nextStep >= 2 ? 4200 : 5800,
            true
          );
        }, delayMs);
      };

      seismoAudio.stopQuakeAmbience();
      setStudioShaking(false);
      applyShakeTransform(0, 0, 0, 1);
      setTsunamiLineIndex(0);
      setPhase('tsunami');
      seismoAudio.playTsunamiAlarm(true);

      returnTimerRef.current = window.setTimeout(() => {
        if (activeSessionIdRef.current !== sessionId) return;
        seismoAudio.stopTsunamiAlarm();
        speakSequence(
          cycleTsunamiLines,
          sessionId,
          setTsunamiLineIndex,
          () => {
            if (activeSessionIdRef.current !== sessionId) return;
            setAnchorSpeaking(false);
            returnTimerRef.current = window.setTimeout(() => {
              if (activeSessionIdRef.current !== sessionId) return;
              setTableLineIndex(0);
              setPhase('tsunami_table');
              speakSequence(
                cycleTableLines,
                sessionId,
                setTableLineIndex,
                () => {
                  if (activeSessionIdRef.current !== sessionId) return;
                  setAnchorSpeaking(false);
                  returnTimerRef.current = window.setTimeout(() => {
                    if (activeSessionIdRef.current !== sessionId) return;
                    setCoastalLineIndex(0);
                    setPhase('coastal_cam');
                    const cLines =
                      speakLang === 'jp'
                        ? analysis?.coastalLinesJp || []
                        : analysis?.coastalLinesCz || [];
                    speakSequence(
                      cLines,
                      sessionId,
                      setCoastalLineIndex,
                      () => {
                        if (activeSessionIdRef.current !== sessionId) return;
                        setAnchorSpeaking(false);
                        returnTimerRef.current = window.setTimeout(
                          () => returnToStudioWithMiniOverlay(sessionId),
                          1500
                        );
                      },
                      undefined,
                      false
                    );
                  }, 1000);
                },
                undefined,
                false
              );
            }, 1100);
          },
          (idx) => {
            if (idx === 0) seismoAudio.stopTsunamiAlarm();
            if (idx === 2) {
              setShowMiniTsunami(true);
              setPhase('tsunami_studio');
              // Schedule a surprise live mid-sentence upgrade while reporting in studio/table!
              maybeScheduleSurpriseUpgrade();
            }
          },
          true
        );
      }, alarmDurationMs);
    };

    const finishStudio = () => {
      if (activeSessionIdRef.current !== activeSessionId) return;
      setAnchorSpeaking(false);
      if (
        analysis &&
        (analysis.baseTsunami.level !== 'none' ||
          (tsunamiSourceMode === 'custom' && Boolean(activeCustomScenario)))
      ) {
        returnTimerRef.current = window.setTimeout(() => {
          runTsunamiCycle(
            activeSessionId,
            tsunamiLines,
            tableLines,
            speakLang === 'jp'
              ? analysis.tsunami.labelJp
              : analysis.tsunami.labelCz.toUpperCase(),
            7600,
            false
          );
        }, 1000);
      } else {
        returnTimerRef.current = window.setTimeout(returnToOriginalMedia, 2600);
      }
    };

    speakSequence(
      lines,
      activeSessionId,
      setStudioLineIndex,
      finishStudio,
      (idx) => {
        if (
          idx === 1 &&
          studioTremorEnabledRef.current &&
          analysis?.shouldShakeStudio &&
          !flagsRef.current.studioShakeStarted
        ) {
          flagsRef.current.studioShakeStarted = true;
          triggerStudioTremor(analysis.magNorm);
        }
        if (idx === 3) {
          seismoAudio.stopQuakeAmbience();
          setStudioShaking(false);
          applyShakeTransform(0, 0, 0, 1);
          setPhase('intensity_map');
        }
      },
      false
    );
  };

  useEffect(() => {
    if (!broadcastActive || !analysis || !selectedQuake) return;

    let rafId = 0;
    let last = performance.now();
    let accElapsed = elapsedSec;
    let uiElapsedAccum = 0;

    const tick = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      accElapsed += dt;
      uiElapsedAccum += dt;
      if (uiElapsedAccum >= 0.1) {
        uiElapsedAccum = 0;
        setElapsedSec(accElapsed);
      }

      if (!flagsRef.current.pStarted && accElapsed >= analysis.pArriveSec) {
        flagsRef.current.pStarted = true;
        setPhase('p_wave');
        seismoAudio.playPWaveRattle(analysis.magNorm);
        if (audioSource === 'authentic_jp') {
          seismoAudio.playAuthenticEEW();
        } else {
          seismoAudio.playEEWAlert(selectedQuake.magnitude >= 7 ? 'emergency' : 'warning');
        }
      }

      if (!flagsRef.current.sStarted && accElapsed >= analysis.sArriveSec) {
        flagsRef.current.sStarted = true;
        setPhase('s_wave');
        seismoAudio.playSWaveRumble(analysis.selectedCamMmi || analysis.maxMmi);
        // Scale audio ambience (including car alarms, sirens, barking dogs) by real intensity
        const audioStrength = Math.max(
          0.12,
          Math.min(1.0, (Math.max(analysis.selectedCamMmi, analysis.maxMmi * 0.85) - 2.2) / 5.2)
        );
        seismoAudio.startQuakeAmbience(audioStrength);
      }

      if (
        flagsRef.current.sStarted &&
        !flagsRef.current.settleStarted &&
        accElapsed >= analysis.sEndSec
      ) {
        flagsRef.current.settleStarted = true;
        setPhase('settle');
        seismoAudio.stopQuakeAmbience();
      }

      if (!flagsRef.current.studioStarted && accElapsed >= analysis.studioStartSec) {
        flagsRef.current.studioStarted = true;
        setPhase('studio');
        applyShakeTransform(0, 0, 0, 1);
        seismoAudio.stopAuthenticEEW();
        seismoAudio.stopQuakeAmbience();
        const curLang = langRef.current;
        startStudioBroadcastSequence(
          curLang === 'jp' ? analysis.jpLines : analysis.czLines,
          curLang === 'jp' ? analysis.tsunamiLinesJp : analysis.tsunamiLinesCz,
          curLang === 'jp' ? analysis.tableLinesJp : analysis.tableLinesCz,
          curLang
        );
      }

      if (!flagsRef.current.studioStarted) {
        if (accElapsed >= analysis.pArriveSec && accElapsed < analysis.sArriveSec) {
          const dtP = accElapsed - analysis.pArriveSec;
          const pEnv = (1 - Math.exp(-dtP * 5.0)) * (0.72 + 0.28 * Math.sin(dtP * 2.1));
          const amp = analysis.pShakePx * pEnv;
          const zoomPad = 1.0 + Math.min(0.14, (amp * 2.5) / 300 + 0.015);
          applyShakeTransform(
            (Math.sin(now * 0.095) * 0.6 + (Math.random() - 0.5) * 0.55) * amp,
            (Math.cos(now * 0.115) * 0.9 + (Math.random() - 0.5) * 0.5) * amp * 1.2,
            Math.sin(now * 0.072) * (0.25 + analysis.magNorm * 0.7) * pEnv,
            zoomPad
          );
        } else if (accElapsed >= analysis.sArriveSec && accElapsed < analysis.sEndSec) {
          const dtS = accElapsed - analysis.sArriveSec;
          const dur = analysis.sEndSec - analysis.sArriveSec;
          const attack = 1 - Math.exp(-dtS * 6.0);
          // Longer intense plateau (first 45% of S-wave) before smooth exponential decay
          const decay = Math.exp(-Math.max(0, dtS - dur * 0.45) / (dur * 0.34));
          const sEnv = attack * decay;
          const amp = analysis.sShakePx * sEnv;
          const zoomPad = 1.0 + Math.min(0.24, (amp * 3.1) / 260 + 0.035);
          applyShakeTransform(
            (Math.sin(now * 0.038) * 0.85 + (Math.random() - 0.5) * 0.58) * amp,
            (Math.cos(now * 0.047) * 0.72 + (Math.random() - 0.5) * 0.5) * amp * 0.88,
            Math.sin(now * 0.029) * (0.65 + analysis.magNorm * 2.8) * sEnv,
            zoomPad
          );
        } else {
          applyShakeTransform(0, 0, 0, 1);
        }
      }

      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [broadcastActive, analysis, selectedQuake, audioSource]);

  const handleUploadFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (customUrl) URL.revokeObjectURL(customUrl);
    const url = URL.createObjectURL(file);
    setCustomUrl(url);
    setCustomFileName(file.name);
    if (file.type.startsWith('video/')) setMediaKind('custom_video');
    else setMediaKind('custom_image');
  };

  const handleStartBroadcast = () => {
    if (!selectedQuake) return;
    seismoAudio.unlock();
    stopAllTimersAndAudio();
    flagsRef.current = {
      pStarted: false,
      sStarted: false,
      settleStarted: false,
      studioStarted: false,
      studioShakeStarted: false,
    };
    // Roll magnitude-scaled live mid-broadcast tsunami warning upgrades (like 2011 / M9.5)
    const baseTs = assessTsunamiRisk(
      targetRegion,
      selectedQuake.lat,
      selectedQuake.lon,
      selectedQuake.magnitude,
      selectedQuake.depthKm
    );
    const chance = getTsunamiUpgradeChance(baseTs, selectedQuake.magnitude);
    let rolled = 0;
    if (tsunamiSourceMode === 'custom' && activeCustomScenario) {
      rolled = Math.max(0, activeCustomScenario.slides.length - 1);
    } else if (baseTs.level !== 'none' && tsunamiUpdateMode === 'custom') {
      rolled = Math.max(0, Math.min(20, Math.round(customTsunamiUpdates)));
    } else if (chance.maxUpgrades >= 9) {
      // Mw 10.0–10.9 always triggers the full 9 progressive live tsunami warning updates
      rolled = 9;
    } else if (chance.firstChance > 0 && Math.random() < chance.firstChance) {
      rolled = 1;
      for (let step = 2; step <= chance.maxUpgrades; step++) {
        const stepProb = Math.max(0.28, chance.secondChance - (step - 2) * 0.14);
        if (Math.random() < stepProb) {
          rolled = step;
        } else {
          break;
        }
      }
    }
    setStandaloneSlideActive(false);
    setStandaloneSlideIdx(0);
    upgradeStepRef.current = 0;
    plannedUpgradesRef.current = rolled;
    setUpgradeStep(0);
    setPlannedUpgrades(rolled);
    setOverrideTsunamiLines(null);

    setElapsedSec(0);
    setStudioLineIndex(0);
    setTsunamiLineIndex(0);
    setTableLineIndex(0);
    setCoastalLineIndex(0);
    setShowMiniTsunami(false);
    setEventTimeMs(Date.now());
    setPhase('standby');
    setBroadcastActive(true);
    if (videoRef.current) {
      videoRef.current.currentTime = 0;
      videoRef.current.play().catch(() => {});
    }
  };

  const handleStopBroadcast = () => {
    stopAllTimersAndAudio();
    setStandaloneSlideActive(false);
    setStandaloneSlideIdx(0);
    upgradeStepRef.current = 0;
    plannedUpgradesRef.current = 0;
    setUpgradeStep(0);
    setPlannedUpgrades(0);
    setOverrideTsunamiLines(null);
    setBroadcastActive(false);
    setShowMiniTsunami(false);
    setPhase('idle');
    setElapsedSec(0);
    applyShakeTransform(0, 0, 0, 1);
  };

  const activeMediaUrl = (() => {
    if (mediaKind === 'custom_video' || mediaKind === 'custom_image') return customUrl;
    if (mediaKind === 'sample_studio') return SAMPLE_MEDIA.studioEmpty;
    const cam = JAPAN_LIVE_CAMERAS.find(
      (c) => (mediaKind === 'sample_tokyo' && c.id === 'cam_tokyo') || c.id === mediaKind
    );
    return cam ? cam.imageUrl : SAMPLE_MEDIA.tokyo;
  })();

  const isVideo = mediaKind === 'custom_video' && Boolean(customUrl);
  const quakeStarted =
    phase === 'p_wave' ||
    phase === 's_wave' ||
    phase === 'settle' ||
    phase === 'studio' ||
    phase === 'intensity_map' ||
    phase === 'tsunami' ||
    phase === 'tsunami_studio' ||
    phase === 'tsunami_table' ||
    phase === 'coastal_cam' ||
    phase === 'returned_studio';
  const showTelop = phase === 'p_wave' || phase === 's_wave' || phase === 'settle';
  const showIntensityMap = phase === 'intensity_map';
  const showTsunamiScreen = phase === 'tsunami';
  const showTsunamiTable = phase === 'tsunami_table';
  const showCoastalCam = phase === 'coastal_cam';
  const showStudio =
    phase === 'studio' || phase === 'tsunami_studio' || phase === 'returned_studio';
  const isTsunamiStudio = phase === 'tsunami_studio' || phase === 'returned_studio';
  const showFloatingMiniTsunami = Boolean(
    showMiniTsunami &&
      miniTsunamiToggle &&
      selectedQuake &&
      analysis &&
      (analysis.tsunami.level !== 'none' ||
        standaloneSlideActive ||
        (tsunamiSourceMode === 'custom' && Boolean(activeCustomScenario))) &&
      (phase === 'tsunami_studio' ||
        (phase === 'tsunami_table' && tableLineIndex >= 2) ||
        phase === 'coastal_cam' ||
        phase === 'returned_studio')
  );

  const anchorImg =
    lang === 'jp'
      ? jpAnchorGender === 'female'
        ? SAMPLE_MEDIA.anchorJpFemale
        : SAMPLE_MEDIA.anchorJp
      : SAMPLE_MEDIA.anchorCz;
  const anchorTalkImg =
    lang === 'jp'
      ? jpAnchorGender === 'female'
        ? SAMPLE_MEDIA.anchorJpFemaleTalk
        : SAMPLE_MEDIA.anchorJpTalk
      : SAMPLE_MEDIA.anchorCzTalk;
  const warnedNames = analysis
    ? lang === 'jp'
      ? analysis.warnedNamesJp
      : analysis.warnedNamesCz
    : [];

  const tickerMessage =
    selectedQuake && analysis
      ? lang === 'jp'
        ? `【速報】${analysis.jpLabel}で地震発生　マグニチュード${selectedQuake.magnitude.toFixed(1)}　震源の深さ${selectedQuake.depthKm}km　最大震度${toJmaShindo(analysis.maxMmi, 'jp')}　${
            analysis.tsunami.level !== 'none'
              ? `${analysis.tsunami.labelJp}発表（予想${analysis.tsunami.estimatedHeightM}）　ただちに高台へ避難してください。`
              : '津波の心配はありません。'
          }　対象地域：${analysis.warnedNamesJp.join('・')}`
        : `MIMOŘÁDNÉ ZPRÁVY: V oblasti ${analysis.czLabel} došlo k zemětřesení Mw ${selectedQuake.magnitude.toFixed(1)} · Hloubka ${selectedQuake.depthKm} km · Max. intenzita ${toJmaShindo(analysis.maxMmi, 'cz')} · ${
            analysis.tsunami.level !== 'none'
              ? `${analysis.tsunami.labelCz.toUpperCase()} (vlny až ${analysis.tsunami.estimatedHeightM}) · Okamžitě se přesuňte na vyšší místa!`
              : 'Bez varování před tsunami.'
          } · Zasažené oblasti: ${analysis.warnedNamesCz.join(', ')}`
      : '';

  const magLevel = selectedQuake
    ? Math.max(1, Math.min(5, Math.round((selectedQuake.magnitude - 2.5) / 1.4)))
    : 1;

  const activeStudioHeadline = useMemo(() => {
    if (!selectedQuake || !analysis) return { line1: '', line2: '' };
    if (phase === 'tsunami_studio') {
      return lang === 'jp'
        ? {
            line1: `${analysis.tsunami.labelJp}（予想${analysis.tsunami.estimatedHeightM}）`,
            line2: 'ただちに高い場所へ避難してください',
          }
        : {
            line1: `${analysis.tsunami.labelCz.toUpperCase()} (vlny až ${analysis.tsunami.estimatedHeightM})`,
            line2: 'Okamžitě se přesuňte na vyvýšená místa!',
          };
    }
    if (phase === 'returned_studio') {
      return lang === 'jp'
        ? {
            line1: `${analysis.tsunami.labelJp}が発表されています`,
            line2: '警報解除まで高台から降りないでください',
          }
        : {
            line1: `${analysis.tsunami.labelCz.toUpperCase()} STÁLE PLATÍ`,
            line2: 'Zůstaňte na bezpečném vyvýšeném místě',
          };
    }
    if (studioLineIndex === 0) {
      return lang === 'jp'
        ? { line1: 'NHK地震情報', line2: '' }
        : { line1: 'MIMOŘÁDNÉ ZPRÁVY O ZEMĚTŘESENÍ', line2: '' };
    }
    if (studioLineIndex === 1) {
      return lang === 'jp'
        ? {
            line1: `${analysis.occurTimeJp}${analysis.jpLabel}で`,
            line2: `強い地震がありました（M${selectedQuake.magnitude.toFixed(1)}・最大震度${toJmaShindo(analysis.maxMmi, 'jp')}）`,
          }
        : {
            line1: `${analysis.occurTimeCz} · ${analysis.czLabel}`,
            line2: `Silné zemětřesení Mw ${selectedQuake.magnitude.toFixed(1)} · Intenzita ${toJmaShindo(analysis.maxMmi, 'cz')}`,
          };
    }
    return lang === 'jp'
      ? {
          line1: '揺れが強かった沿岸部では',
          line2:
            analysis.tsunami.level !== 'none'
              ? '念のため津波に警戒してください'
              : '身の安全を確保し余震に注意してください',
        }
      : {
          line1: 'Zachovejte klid a chraňte se',
          line2:
            analysis.tsunami.level !== 'none'
              ? 'U pobřeží hrozí nebezpečná vlna tsunami'
              : 'Odstupte od oken a sledujte další informace',
        };
  }, [selectedQuake, analysis, phase, lang, studioLineIndex]);

  const activeStudioSubtitle =
    selectedQuake && analysis
      ? phase === 'tsunami_studio'
        ? (overrideTsunamiLines ||
            (lang === 'jp' ? analysis.tsunamiLinesJp : analysis.tsunamiLinesCz))[
            tsunamiLineIndex
          ] || ''
        : phase === 'returned_studio'
          ? lang === 'jp'
            ? `${analysis.tsunami.labelJp}発表中（予想${analysis.tsunami.estimatedHeightM}）— 警報が解除されるまで安全な高台にとどまってください。`
            : `${analysis.tsunami.labelCz} (vlny až ${analysis.tsunami.estimatedHeightM}) — Zůstaňte na vyvýšených místech, dokud nebude varování odvoláno.`
          : (lang === 'jp' ? analysis.jpLines : analysis.czLines)[studioLineIndex] || ''
      : '';

  const activeSceneSubtitle =
    selectedQuake && analysis
      ? showIntensityMap
        ? (lang === 'jp' ? analysis.jpLines : analysis.czLines)[studioLineIndex] || ''
        : showTsunamiScreen
          ? (overrideTsunamiLines ||
              (lang === 'jp' ? analysis.tsunamiLinesJp : analysis.tsunamiLinesCz))[
              tsunamiLineIndex
            ] || ''
          : showTsunamiTable
            ? (lang === 'jp' ? analysis.tableLinesJp : analysis.tableLinesCz)[
                tableLineIndex
              ] || ''
            : showCoastalCam
              ? (lang === 'jp' ? analysis.coastalLinesJp : analysis.coastalLinesCz)[
                  coastalLineIndex
                ] || ''
              : activeStudioSubtitle
      : '';

  const intensityGroups = useMemo(() => {
    if (!analysis) return [];
    const map = new Map<
      string,
      { key: string; rank: number; label: string; bg: string; text: string; names: string[] }
    >();
    for (const r of analysis.ranked) {
      let bucket = map.get(r.shindoKey);
      if (!bucket) {
        bucket = {
          key: r.shindoKey,
          rank: r.tier.rank,
          label: lang === 'jp' ? r.tier.labelJp : r.tier.labelCz,
          bg: r.tier.bg,
          text: r.tier.text,
          names: [],
        };
        map.set(r.shindoKey, bucket);
      }
      const nm = getStationDisplayName(r.station.id, r.station.name, lang);
      if (!bucket.names.includes(nm)) bucket.names.push(nm);
    }
    return Array.from(map.values())
      .sort((a, b) => b.rank - a.rank)
      .map(({ rank: _rank, ...rest }) => rest);
  }, [analysis, lang]);

  const recordForecastRows = useMemo(() => {
    if (!selectedQuake || !analysis || analysis.tsunami.level === 'none') return [];
    return buildTsunamiForecastRows(
      targetRegion,
      selectedQuake.lat,
      selectedQuake.lon,
      analysis.tsunamiEffectiveMw,
      eventTimeMs,
      analysis.tsunami,
      lang
    );
  }, [selectedQuake, analysis, targetRegion, eventTimeMs, lang]);

  // Keep live snapshot ref always fresh for the offscreen TV broadcast recorder
  recordStateRef.current = {
    phase,
    lang,
    clockText,
    tickerMessage,
    quakeStarted,
    studioShaking,
    showTelop,
    showIntensityMap,
    showTsunamiScreen,
    showTsunamiTable,
    showCoastalCam,
    showStudio,
    isTsunamiStudio,
    showFloatingMiniTsunami,
    broadcastActive,
    anchorSpeaking,
    studioLineIndex,
    tableLineIndex,
    coastalLineIndex,
    upgradeStep,
    activeMediaUrl: activeMediaUrl || SAMPLE_MEDIA.tokyo,
    anchorImgUrl: anchorImg,
    coastalHarborUrl: SAMPLE_MEDIA.coastalHarbor,
    tsunamiWaveUrl: SAMPLE_MEDIA.tsunamiWave,
    isVideo,
    quakeLabel: selectedQuake?.label || '',
    magnitude: selectedQuake
      ? showTsunamiScreen || showTsunamiTable || showCoastalCam
        ? analysis?.tsunamiEffectiveMw ?? selectedQuake.magnitude
        : selectedQuake.magnitude
      : 0,
    depthKm: selectedQuake?.depthKm || 0,
    maxMmi: analysis?.maxMmi || 0,
    maxShindoLabel: analysis ? toJmaShindo(analysis.maxMmi, lang) : '',
    epicenterLabel: analysis ? (lang === 'jp' ? analysis.jpLabel : analysis.czLabel) : '',
    warnedNames,
    tsunami: analysis?.tsunami || null,
    activeSubtitle: activeSceneSubtitle,
    topHeadline: activeStudioHeadline,
    intensityGroups,
    forecastRows: recordForecastRows,
    rankedStations: analysis?.ranked || [],
    viewportEl: tvViewportRef.current,
    mediaEl: videoRef.current,
    mediaShakeEl: mediaShakeRef.current,
    studioShakeEl: studioShakeRef.current,
  };

  useEffect(() => {
    return () => {
      if (recordTimerRef.current) window.clearInterval(recordTimerRef.current);
      if (recordFeedbackTimerRef.current) window.clearTimeout(recordFeedbackTimerRef.current);
      if (recorderRef.current) {
        recorderRef.current.dispose();
        recorderRef.current = null;
      }
    };
  }, []);

  const flashRecordFeedback = (kind: 'ok' | 'err', text: string) => {
    setRecordFeedback({ kind, text });
    if (recordFeedbackTimerRef.current) window.clearTimeout(recordFeedbackTimerRef.current);
    recordFeedbackTimerRef.current = window.setTimeout(() => {
      setRecordFeedback(null);
    }, 4500);
  };

  const handleToggleRecording = async () => {
    if (recordStatus === 'saving') return;

    if (recordStatus === 'recording' && recorderRef.current) {
      setRecordStatus('saving');
      if (recordTimerRef.current) {
        window.clearInterval(recordTimerRef.current);
        recordTimerRef.current = null;
      }
      try {
        const result = await recorderRef.current.stopAndDownload();
        flashRecordFeedback('ok', `Video staženo (.${result.extension})`);
      } catch (err) {
        flashRecordFeedback(
          'err',
          err instanceof Error ? err.message : 'Nepodařilo se uložit video.'
        );
      } finally {
        setRecordStatus('idle');
        setRecordElapsedSec(0);
      }
      return;
    }

    try {
      seismoAudio.unlock();
      if (!recorderRef.current) {
        recorderRef.current = new TVBroadcastRecorder(() => recordStateRef.current!);
      }
      setRecordFeedback(null);
      setRecordElapsedSec(0);
      recorderRef.current.start();
      setRecordStatus('recording');
      recordTimerRef.current = window.setInterval(() => {
        setRecordElapsedSec((s) => s + 1);
      }, 1000);
    } catch (err) {
      setRecordStatus('idle');
      setRecordElapsedSec(0);
      flashRecordFeedback(
        'err',
        err instanceof Error ? err.message : 'Tento prohlížeč nepodporuje nahrávání.'
      );
    }
  };

  const formatRecordTime = (sec: number): string => {
    const m = Math.floor(sec / 60);
    const s = sec % 60;
    return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  };

  return (
    <div className="flex-1 min-h-0 flex bg-[#05080d] relative overflow-hidden">
      {showControls && (
        <aside className="w-[300px] shrink-0 bg-[#0c131e] border-r border-[#202e42] flex flex-col overflow-hidden z-20">
          <div className="px-3.5 py-2.5 border-b border-[#1d2b3e] flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Tv className="w-4 h-4 text-red-400" />
              <h2 className="text-xs font-bold text-slate-100">Televizní vysílání</h2>
            </div>
            <button
              onClick={() => setShowControls(false)}
              className="p-1 rounded text-slate-400 hover:text-white hover:bg-[#192435] cursor-pointer"
              title="Skrýt panel (H)"
              aria-label="Skrýt panel"
            >
              <EyeOff className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="flex-1 overflow-y-auto seismo-scroll p-3.5 space-y-4">
            <div className="space-y-2">
              <div className="text-[11px] font-semibold text-slate-300">
                1. Vyberte zemětřesení ze simulace
              </div>
              {history.length === 0 ? (
                <div className="p-3 rounded border border-amber-500/40 bg-amber-500/10 space-y-2">
                  <p className="text-[11px] text-amber-100 leading-relaxed">
                    Nejprve vytvořte alespoň jedno zemětřesení v režimu <strong>Simulace</strong>.
                  </p>
                  <button
                    onClick={onBackToSim}
                    className="w-full py-1.5 px-3 bg-amber-500 hover:bg-amber-400 text-slate-950 font-semibold text-xs rounded flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <ArrowLeft className="w-3.5 h-3.5" />
                    <span>Přejít do Simulace</span>
                  </button>
                </div>
              ) : (
                <div className="space-y-1.5 max-h-[150px] overflow-y-auto seismo-scroll pr-0.5">
                  {history.map((eq) => {
                    const active = selectedQuake?.id === eq.id;
                    const eqTsunami = assessTsunamiRisk(
                      REGIONS[eq.regionId],
                      eq.lat,
                      eq.lon,
                      eq.magnitude,
                      eq.depthKm
                    );
                    return (
                      <button
                        key={eq.id}
                        onClick={() => {
                          setSelectedQuakeId(eq.id);
                          if (broadcastActive) handleStopBroadcast();
                        }}
                        className={`w-full text-left px-2.5 py-2 rounded border transition-colors cursor-pointer ${
                          active
                            ? 'bg-sky-500/16 border-sky-400/70 text-white'
                            : 'bg-[#111a28] border-[#223146] text-slate-300 hover:border-[#354c6b]'
                        }`}
                      >
                        <div className="flex items-center justify-between text-xs">
                          <span className="font-semibold truncate">{eq.label}</span>
                          <span className="font-mono text-[11px] text-amber-400 tabular-nums shrink-0 ml-2">
                            M{eq.magnitude.toFixed(1)}
                          </span>
                        </div>
                        <div className="flex items-center justify-between text-[10px] text-slate-400 font-mono tabular-nums mt-0.5">
                          <span>
                            {REGIONS[eq.regionId].label} · {eq.depthKm} km
                          </span>
                          {eqTsunami.level !== 'none' && (
                            <span style={{ color: eqTsunami.color }} className="font-bold">
                              TSUNAMI
                            </span>
                          )}
                        </div>
                      </button>
                    );
                  })}
                </div>
              )}

              {selectedQuake && analysis && (
                <div className="bg-[#101927] border border-[#1f2d40] rounded px-2.5 py-2 text-[10px] space-y-1.5">
                  <div className="flex items-center justify-between text-slate-400">
                    <span>Síla otřesů</span>
                    <span className="font-mono text-amber-300 tabular-nums">
                      Mw {selectedQuake.magnitude.toFixed(1)} · Intenzita {toJmaShindo(analysis.maxMmi, 'cz')}
                    </span>
                  </div>
                  <div className="flex items-center gap-1">
                    {[1, 2, 3, 4, 5].map((bar) => (
                      <div
                        key={bar}
                        className={`h-1.5 flex-1 rounded-xs ${
                          bar <= magLevel
                            ? magLevel >= 4
                              ? 'bg-red-500'
                              : magLevel === 3
                                ? 'bg-amber-400'
                                : 'bg-sky-400'
                            : 'bg-[#223044]'
                        }`}
                      />
                    ))}
                  </div>
                  <div className="flex items-center justify-between pt-0.5">
                    <span className="text-slate-400 flex items-center gap-1">
                      <Waves className="w-3 h-3" /> Tsunami:
                    </span>
                    <span className="font-bold" style={{ color: analysis.tsunami.color }}>
                      {analysis.baseTsunami.level === 'none'
                        ? analysis.baseTsunami.isOffshore
                          ? 'Pod hranicí (žádné)'
                          : 'Pevnina (žádné)'
                        : `${analysis.tsunami.labelCz} (${analysis.tsunami.estimatedHeightM})`}
                    </span>
                  </div>
                  {analysis.baseTsunami.isOffshore && analysis.baseTsunami.level !== 'none' && (
                    <div className="space-y-0.5 pt-0.5 border-t border-[#1e2d42]">
                      <div className="flex items-center justify-between text-[10px]">
                        <span className="text-slate-400">
                          {tsunamiUpdateMode === 'custom'
                            ? 'Aktualizace tsunami:'
                            : 'Šance na další varování:'}
                        </span>
                        <span
                          className={`font-bold tabular-nums ${
                            tsunamiUpdateMode === 'custom'
                              ? 'text-pink-300'
                              : analysis.upgradeChance.firstChance >= 0.8
                                ? 'text-pink-400'
                                : analysis.upgradeChance.firstChance >= 0.5
                                  ? 'text-amber-300'
                                  : 'text-sky-300'
                          }`}
                        >
                          {tsunamiUpdateMode === 'custom'
                            ? `Ručně: ${customTsunamiUpdates}×`
                            : `${Math.round(analysis.upgradeChance.firstChance * 100)} %${
                                analysis.upgradeChance.maxUpgrades >= 2
                                  ? ` (až ${analysis.upgradeChance.maxUpgrades}×)`
                                  : ''
                              }`}
                        </span>
                      </div>
                      {plannedUpgrades > 0 && upgradeStep > 0 && (
                        <div className="flex items-center justify-between text-[10px] text-amber-300 font-bold tabular-nums">
                          <span>Živé aktualizace:</span>
                          <span>
                            {upgradeStep} / {plannedUpgrades}
                          </span>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              )}
            </div>

            <div className="space-y-2 pt-3 border-t border-[#1d2b3e]">
              <div className="text-[11px] font-semibold text-slate-300">
                2. Původní médium (video / fotka)
              </div>

              <input
                ref={fileInputRef}
                type="file"
                accept="video/*,image/*"
                onChange={handleUploadFile}
                className="hidden"
              />
              <button
                onClick={() => fileInputRef.current?.click()}
                className="w-full py-2 px-3 rounded border border-dashed border-sky-500/55 bg-sky-500/10 hover:bg-sky-500/18 text-sky-200 text-xs font-medium flex items-center justify-center gap-2 transition-colors cursor-pointer"
              >
                <Upload className="w-3.5 h-3.5" />
                <span>{customFileName ? 'Změnit vlastní médium' : 'Nahrát video nebo fotku'}</span>
              </button>
              {customFileName && (
                <div className="flex items-center gap-1.5 text-[10px] text-slate-300 truncate px-1">
                  {isVideo ? (
                    <Film className="w-3 h-3 text-sky-400 shrink-0" />
                  ) : (
                    <ImageIcon className="w-3 h-3 text-sky-400 shrink-0" />
                  )}
                  <span className="truncate">{customFileName}</span>
                </div>
              )}

              <div className="grid grid-cols-1 gap-1 pt-0.5 max-h-[210px] overflow-y-auto pr-0.5">
                {JAPAN_LIVE_CAMERAS.map((cam) => {
                  const key: MediaSourceKind =
                    cam.id === 'cam_tokyo' ? 'sample_tokyo' : (cam.id as MediaSourceKind);
                  const rankedCam = analysis?.rankedJapanCams.find(
                    (rc) => rc.camera.id === cam.id
                  );
                  const camShindo = rankedCam ? toJmaShindo(rankedCam.mmi, 'cz') : null;
                  return (
                    <button
                      key={cam.id}
                      onClick={() => setMediaKind(key)}
                      className={`flex items-center gap-2 p-1 rounded border text-left transition-colors cursor-pointer ${
                        mediaKind === key
                          ? 'bg-[#19283c] border-sky-400 text-white'
                          : 'bg-[#111a28] border-[#223146] text-slate-300 hover:border-[#344966]'
                      }`}
                    >
                      <img
                        src={cam.imageUrl}
                        alt={`Kamera ${cam.labelCz}`}
                        referrerPolicy="no-referrer"
                        className="w-12 h-8 object-cover rounded-sm shrink-0"
                      />
                      <div className="min-w-0 flex-1">
                        <div className="text-[11px] font-medium truncate flex items-center justify-between gap-1">
                          <span className="truncate">{cam.labelCz}</span>
                          {camShindo && (
                            <span
                              className="text-[9px] font-mono font-bold shrink-0"
                              style={{ color: getMmiColor(rankedCam?.mmi ?? 1) }}
                            >
                              {camShindo}
                            </span>
                          )}
                        </div>
                        <div className="text-[9px] text-slate-400 truncate">
                          {cam.prefectureCz}
                        </div>
                      </div>
                    </button>
                  );
                })}

                <button
                  onClick={() => setMediaKind('sample_studio')}
                  className={`flex items-center gap-2 p-1 rounded border text-left transition-colors cursor-pointer ${
                    mediaKind === 'sample_studio'
                      ? 'bg-[#19283c] border-sky-400 text-white'
                      : 'bg-[#111a28] border-[#223146] text-slate-300 hover:border-[#344966]'
                  }`}
                >
                  <img
                    src={SAMPLE_MEDIA.studioEmpty}
                    alt="Televizní studio"
                    referrerPolicy="no-referrer"
                    className="w-12 h-8 object-cover rounded-sm shrink-0"
                  />
                  <div className="min-w-0">
                    <div className="text-[11px] font-medium truncate">Televizní studio</div>
                    <div className="text-[9px] text-slate-400 truncate">Zpravodajský pult</div>
                  </div>
                </button>
              </div>
            </div>

            <div className="space-y-2.5 pt-3 border-t border-[#1d2b3e]">
              <div className="text-[11px] font-semibold text-slate-300">
                3. Verze vysílání a zvuk
              </div>

              <div className="grid grid-cols-2 gap-1.5">
                <button
                  onClick={() => setLang('jp')}
                  className={`py-1.5 px-2 text-[11px] rounded border cursor-pointer transition-colors ${
                    lang === 'jp'
                      ? 'bg-red-500/25 border-red-400/80 text-white font-bold'
                      : 'bg-[#111a28] border-[#223146] text-slate-400'
                  }`}
                >
                  Japonsko (JP)
                </button>
                <button
                  onClick={() => setLang('cz')}
                  className={`py-1.5 px-2 text-[11px] rounded border cursor-pointer transition-colors ${
                    lang === 'cz'
                      ? 'bg-sky-500/25 border-sky-400/80 text-white font-bold'
                      : 'bg-[#111a28] border-[#223146] text-slate-400'
                  }`}
                >
                  Česky (CZ)
                </button>
              </div>

              {lang === 'jp' && (
                <div className="grid grid-cols-2 gap-1.5">
                  <button
                    onClick={() => setJpAnchorGender('female')}
                    className={`py-1 px-2 text-[11px] rounded border cursor-pointer transition-colors ${
                      jpAnchorGender === 'female'
                        ? 'bg-pink-500/20 border-pink-400/80 text-pink-100 font-semibold'
                        : 'bg-[#111a28] border-[#223146] text-slate-400'
                    }`}
                  >
                    Moderátorka
                  </button>
                  <button
                    onClick={() => setJpAnchorGender('male')}
                    className={`py-1 px-2 text-[11px] rounded border cursor-pointer transition-colors ${
                      jpAnchorGender === 'male'
                        ? 'bg-sky-500/20 border-sky-400/80 text-sky-100 font-semibold'
                        : 'bg-[#111a28] border-[#223146] text-slate-400'
                    }`}
                  >
                    Moderátor
                  </button>
                </div>
              )}

              <div className="grid grid-cols-2 gap-1.5">
                <button
                  onClick={() => setAudioSource('authentic_jp')}
                  className={`py-1.5 px-2 text-[11px] rounded border cursor-pointer transition-colors ${
                    audioSource === 'authentic_jp'
                      ? 'bg-amber-500/20 border-amber-400/70 text-amber-100 font-semibold'
                      : 'bg-[#111a28] border-[#223146] text-slate-400'
                  }`}
                >
                  Originál NHK
                </button>
                <button
                  onClick={() => setAudioSource('synth')}
                  className={`py-1.5 px-2 text-[11px] rounded border cursor-pointer transition-colors ${
                    audioSource === 'synth'
                      ? 'bg-amber-500/20 border-amber-400/70 text-amber-100 font-semibold'
                      : 'bg-[#111a28] border-[#223146] text-slate-400'
                  }`}
                >
                  Syntetický tón
                </button>
              </div>

              <button
                onClick={() => setVoiceEnabled((v) => !v)}
                className={`w-full py-1.5 px-2.5 text-[11px] rounded border flex items-center justify-center gap-1.5 cursor-pointer transition-colors ${
                  voiceEnabled
                    ? 'bg-emerald-500/15 border-emerald-500/45 text-emerald-200 font-medium'
                    : 'bg-[#111a28] border-[#223146] text-slate-400'
                }`}
              >
                <Mic className="w-3.5 h-3.5" />
                <span>
                  Dabing ({lang === 'jp' ? 'ja-JP' : 'cs-CZ'}): {voiceEnabled ? 'Zapnutý' : 'Vypnutý'}
                </span>
              </button>

              <button
                onClick={() => setStudioTremorEnabled((v) => !v)}
                className={`w-full py-1.5 px-2.5 text-[11px] rounded border flex items-center justify-center gap-1.5 cursor-pointer transition-colors ${
                  studioTremorEnabled
                    ? 'bg-orange-500/15 border-orange-500/45 text-orange-200 font-medium'
                    : 'bg-[#111a28] border-[#223146] text-slate-400'
                }`}
              >
                <span>Otřes ve studiu: {studioTremorEnabled ? 'Zapnutý' : 'Vypnutý'}</span>
              </button>

              <button
                onClick={() => setMiniTsunamiToggle((v) => !v)}
                className={`w-full py-1.5 px-2.5 text-[11px] rounded border flex items-center justify-center gap-1.5 cursor-pointer transition-colors ${
                  miniTsunamiToggle
                    ? 'bg-pink-500/15 border-pink-500/45 text-pink-200 font-medium'
                    : 'bg-[#111a28] border-[#223146] text-slate-400'
                }`}
              >
                <Waves className="w-3.5 h-3.5" />
                <span>Mini mapa tsunami: {miniTsunamiToggle ? 'Zapnutá' : 'Vypnutá'}</span>
              </button>

              <div className="rounded border border-[#223146] bg-[#111a28] p-2 space-y-1.5">
                <div className="flex items-center justify-between text-[11px]">
                  <span className="text-slate-300 font-medium">Počet aktualizací tsunami</span>
                  <span className="font-bold text-pink-300 tabular-nums">
                    {tsunamiUpdateMode === 'auto' ? 'Auto' : `${customTsunamiUpdates}×`}
                  </span>
                </div>
                <div className="grid grid-cols-6 gap-1">
                  <button
                    onClick={() => setTsunamiUpdateMode('auto')}
                    className={`py-1 rounded text-[10px] font-semibold border cursor-pointer transition-colors ${
                      tsunamiUpdateMode === 'auto'
                        ? 'bg-pink-500/25 border-pink-400/80 text-pink-100'
                        : 'bg-[#0b121c] border-[#223146] text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    Auto
                  </button>
                  {[0, 3, 9, 15, 20].map((val) => {
                    const active = tsunamiUpdateMode === 'custom' && customTsunamiUpdates === val;
                    return (
                      <button
                        key={val}
                        onClick={() => {
                          setTsunamiUpdateMode('custom');
                          setCustomTsunamiUpdates(val);
                        }}
                        className={`py-1 rounded text-[10px] font-semibold tabular-nums border cursor-pointer transition-colors ${
                          active
                            ? 'bg-pink-500/25 border-pink-400/80 text-pink-100'
                            : 'bg-[#0b121c] border-[#223146] text-slate-400 hover:text-slate-200'
                        }`}
                      >
                        {val}×
                      </button>
                    );
                  })}
                </div>
                {tsunamiUpdateMode === 'custom' && (
                  <div className="flex items-center gap-2 pt-0.5">
                    <input
                      type="range"
                      min={0}
                      max={20}
                      step={1}
                      value={customTsunamiUpdates}
                      onChange={(e) => setCustomTsunamiUpdates(Number(e.target.value))}
                      className="w-full h-1.5 bg-[#1e2d42] rounded-lg appearance-none cursor-pointer accent-pink-400"
                    />
                  </div>
                )}
              </div>

              <div className="rounded border border-[#223146] bg-[#111a28] p-2 space-y-2">
                <div className="flex items-center justify-between text-[11px]">
                  <span className="text-slate-300 font-medium">Vlastní mapa tsunami</span>
                  {activeCustomScenario && (
                    <span className="text-[10px] text-pink-300 font-bold tabular-nums">
                      {activeCustomScenario.slides.length} slide
                    </span>
                  )}
                </div>

                <button
                  onClick={() => setShowSlideEditor(true)}
                  className="w-full py-1.5 px-2.5 text-[11px] rounded border border-pink-400/60 bg-pink-500/15 hover:bg-pink-500/25 text-pink-100 font-semibold flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
                >
                  <Paintbrush className="w-3.5 h-3.5" />
                  <span>Nakreslit tsunami slidy</span>
                </button>

                {activeCustomScenario && (
                  <>
                    <div className="grid grid-cols-2 gap-1">
                      <button
                        onClick={() => setTsunamiSourceMode('auto')}
                        className={`py-1 rounded text-[10px] font-semibold border cursor-pointer transition-colors ${
                          tsunamiSourceMode === 'auto'
                            ? 'bg-sky-500/25 border-sky-400/80 text-white'
                            : 'bg-[#0b121c] border-[#223146] text-slate-400'
                        }`}
                      >
                        Auto mapa
                      </button>
                      <button
                        onClick={() => setTsunamiSourceMode('custom')}
                        className={`py-1 rounded text-[10px] font-semibold border cursor-pointer transition-colors ${
                          tsunamiSourceMode === 'custom'
                            ? 'bg-pink-500/25 border-pink-400/80 text-pink-100'
                            : 'bg-[#0b121c] border-[#223146] text-slate-400'
                        }`}
                      >
                        Vlastní slidy
                      </button>
                    </div>
                    <button
                      onClick={() => handlePlayStandaloneSlides(activeCustomScenario)}
                      className="w-full py-1.5 px-2 rounded border border-[#2d405c] bg-[#0b121c] hover:bg-[#172438] text-slate-200 text-[10px] font-semibold flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
                    >
                      <Play className="w-3 h-3 fill-current" />
                      <span>Přehrát pouze slidy ({activeCustomScenario.name})</span>
                    </button>
                  </>
                )}
              </div>
            </div>

            <div className="pt-2 space-y-2">
              {!broadcastActive ? (
                <button
                  onClick={handleStartBroadcast}
                  disabled={!selectedQuake}
                  className={`w-full py-2.5 px-4 rounded font-bold text-sm flex items-center justify-center gap-2 transition-colors ${
                    selectedQuake
                      ? 'bg-red-600 hover:bg-red-500 text-white cursor-pointer shadow-lg'
                      : 'bg-slate-800 text-slate-500 cursor-not-allowed'
                  }`}
                >
                  <Play className="w-4 h-4 fill-current" />
                  <span>
                    {phase === 'returned' || phase === 'returned_studio'
                      ? 'Spustit znovu'
                      : 'Spustit vysílání'}
                  </span>
                </button>
              ) : (
                <div className="grid grid-cols-2 gap-2">
                  <button
                    onClick={handleStartBroadcast}
                    className="py-2 px-3 bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-xs rounded flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    <span>Znovu</span>
                  </button>
                  <button
                    onClick={handleStopBroadcast}
                    className="py-2 px-3 bg-[#1d2b3e] hover:bg-[#2a3e59] text-slate-100 font-semibold text-xs rounded flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <Square className="w-3.5 h-3.5 fill-current" />
                    <span>Zastavit</span>
                  </button>
                </div>
              )}

              <button
                onClick={onToggleMute}
                className="w-full py-1.5 px-3 bg-[#121c2b] hover:bg-[#19273b] border border-[#243347] text-slate-300 text-xs rounded flex items-center justify-center gap-2 cursor-pointer"
              >
                {muted ? (
                  <VolumeX className="w-3.5 h-3.5" />
                ) : (
                  <Volume2 className="w-3.5 h-3.5 text-sky-400" />
                )}
                <span>{muted ? 'Zvuk vypnut' : 'Zvuk zapnut'}</span>
              </button>

              <button
                onClick={handleToggleRecording}
                disabled={recordStatus === 'saving'}
                className={`w-full py-1.5 px-3 rounded border text-xs font-semibold flex items-center justify-center gap-2 transition-colors cursor-pointer ${
                  recordStatus === 'recording'
                    ? 'bg-red-600/25 hover:bg-red-600/35 border-red-500 text-red-100'
                    : recordStatus === 'saving'
                      ? 'bg-[#1a2433] border-[#2c3d57] text-slate-400 cursor-wait'
                      : 'bg-[#121c2b] hover:bg-[#1b273a] border-[#2a3b54] text-slate-200'
                }`}
              >
                {recordStatus === 'recording' ? (
                  <>
                    <Square className="w-3 h-3 fill-red-400 text-red-400 animate-pulse" />
                    <span className="tabular-nums">
                      Zastavit nahrávání · {formatRecordTime(recordElapsedSec)}
                    </span>
                  </>
                ) : recordStatus === 'saving' ? (
                  <span>Ukládám video…</span>
                ) : (
                  <>
                    <Circle className="w-3 h-3 fill-red-500 text-red-500" />
                    <span>Natáčet vysílání</span>
                  </>
                )}
              </button>

              {recordFeedback && (
                <div
                  className={`text-[10px] text-center font-medium px-2 py-1 rounded border ${
                    recordFeedback.kind === 'ok'
                      ? 'bg-emerald-500/12 border-emerald-500/35 text-emerald-300'
                      : 'bg-red-500/12 border-red-500/35 text-red-300'
                  }`}
                >
                  {recordFeedback.text}
                </div>
              )}
            </div>
          </div>
        </aside>
      )}

      <div className="flex-1 min-w-0 bg-black flex items-center justify-center p-2 sm:p-4 relative">
        {!showControls && (
          <button
            onClick={() => setShowControls(true)}
            className="absolute top-4 left-4 z-30 flex items-center gap-1.5 px-2.5 py-1.5 rounded bg-[#0c131e]/90 border border-[#2a3d57] text-xs text-slate-200 hover:text-white cursor-pointer"
            title="Zobrazit ovládání (H)"
          >
            <Eye className="w-3.5 h-3.5" />
            <span>Ovládání</span>
          </button>
        )}

        <div
          ref={tvViewportRef}
          className="relative w-full max-w-[1160px] aspect-video bg-[#080d14] border border-[#27364b] rounded-md overflow-hidden shadow-2xl"
        >
          {!showStudio &&
            !showIntensityMap &&
            !showTsunamiScreen &&
            !showTsunamiTable &&
            !showCoastalCam && (
            <div
              ref={mediaShakeRef}
              className="absolute inset-0 overflow-hidden"
              style={{
                transform: 'translate3d(0px, 0px, 0px) rotate(0deg) scale(1)',
                willChange: 'transform',
              }}
            >
              {isVideo ? (
                <video
                  ref={videoRef}
                  src={activeMediaUrl || undefined}
                  controls={false}
                  loop
                  playsInline
                  muted={muted}
                  autoPlay
                  className="w-full h-full object-cover"
                />
              ) : (
                <img
                  src={activeMediaUrl || SAMPLE_MEDIA.tokyo}
                  alt="Televizní vysílání"
                  className={`w-full h-full object-cover ${broadcastActive && !quakeStarted ? 'tv-ambient-pan' : ''}`}
                />
              )}
            </div>
          )}

          {showIntensityMap && selectedQuake && analysis && (
            <IntensityMapScreen
              region={targetRegion}
              epicenterLat={selectedQuake.lat}
              epicenterLon={selectedQuake.lon}
              magnitude={selectedQuake.magnitude}
              depthKm={selectedQuake.depthKm}
              maxMmi={analysis.maxMmi}
              rankedStations={analysis.ranked}
              lang={lang}
              epicenterLabel={lang === 'jp' ? analysis.jpLabel : analysis.czLabel}
              subtitleText={(lang === 'jp' ? analysis.jpLines : analysis.czLines)[studioLineIndex]}
              anchorSpeaking={anchorSpeaking}
            />
          )}

          {showTsunamiScreen && selectedQuake && analysis && (() => {
            const useCustom =
              (standaloneSlideActive || tsunamiSourceMode === 'custom') &&
              Boolean(activeCustomScenario);
            const activeSlide =
              useCustom && activeCustomScenario
                ? activeCustomScenario.slides[
                    Math.min(
                      standaloneSlideActive ? standaloneSlideIdx : upgradeStep,
                      activeCustomScenario.slides.length - 1
                    )
                  ]
                : null;
            const customStrokes = activeSlide ? activeSlide.strokes : null;
            const effectiveRegion =
              useCustom && activeCustomScenario
                ? REGIONS[activeCustomScenario.regionId]
                : targetRegion;
            const effectiveLat =
              useCustom && activeCustomScenario
                ? activeCustomScenario.epicenterLat
                : selectedQuake.lat;
            const effectiveLon =
              useCustom && activeCustomScenario
                ? activeCustomScenario.epicenterLon
                : selectedQuake.lon;
            const effectiveMw =
              useCustom && activeCustomScenario
                ? activeCustomScenario.magnitude
                : analysis.tsunamiEffectiveMw;
            const drawnLevel = customStrokes ? getHighestDrawLevel(customStrokes) : 'none';
            const effectiveAssessment: TsunamiAssessment =
              useCustom && drawnLevel !== 'none'
                ? {
                    ...analysis.tsunami,
                    level: drawnLevel,
                    labelCz:
                      drawnLevel === 'major'
                        ? 'Velké varování před tsunami'
                        : drawnLevel === 'warning'
                          ? 'Varování před tsunami'
                          : 'Upozornění na tsunami',
                    labelJp:
                      drawnLevel === 'major'
                        ? '大津波警報'
                        : drawnLevel === 'warning'
                          ? '津波警報'
                          : '津波注意報',
                  }
                : analysis.tsunami;
            return (
              <TsunamiWarningMap
                region={effectiveRegion}
                epicenterLat={effectiveLat}
                epicenterLon={effectiveLon}
                magnitude={effectiveMw}
                depthKm={selectedQuake.depthKm}
                assessment={effectiveAssessment}
                lang={lang}
                epicenterLabel={
                  useCustom && activeCustomScenario
                    ? activeCustomScenario.name
                    : lang === 'jp'
                      ? analysis.jpLabel
                      : analysis.czLabel
                }
                updateVersion={upgradeStep}
                customStrokes={customStrokes}
                subtitleText={
                  standaloneSlideActive
                    ? undefined
                    : (overrideTsunamiLines ||
                        (lang === 'jp' ? analysis.tsunamiLinesJp : analysis.tsunamiLinesCz))[
                        tsunamiLineIndex
                      ]
                }
                anchorSpeaking={standaloneSlideActive ? false : anchorSpeaking}
              />
            );
          })()}

          {showTsunamiTable && selectedQuake && analysis && (
            <TsunamiForecastTable
              region={targetRegion}
              epicenterLat={selectedQuake.lat}
              epicenterLon={selectedQuake.lon}
              magnitude={analysis.tsunamiEffectiveMw}
              eventTimeMs={eventTimeMs}
              assessment={analysis.tsunami}
              lang={lang}
              variant={tableLineIndex < 2 ? 'fullscreen' : 'compact'}
              backgroundImageUrl={
                tableLineIndex >= 2 ? SAMPLE_MEDIA.coastalHarbor : undefined
              }
              subtitleText={
                (lang === 'jp' ? analysis.tableLinesJp : analysis.tableLinesCz)[
                  tableLineIndex
                ]
              }
              anchorSpeaking={anchorSpeaking}
            />
          )}

          {showCoastalCam && selectedQuake && analysis && (
            <div className="relative w-full h-full overflow-hidden bg-[#060d18]">
              <img
                src={
                  coastalLineIndex === 0
                    ? SAMPLE_MEDIA.coastalHarbor
                    : SAMPLE_MEDIA.tsunamiWave
                }
                alt={lang === 'jp' ? '津波カメラ中継' : 'Živý záběr tsunami u pobřeží'}
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover tv-ambient-pan"
              />
              <div className="pointer-events-none absolute inset-x-0 bottom-0 h-36 bg-gradient-to-t from-black/80 via-black/35 to-transparent" />

              <div className="pointer-events-none absolute top-3 right-3 z-10 flex items-center gap-2">
                <span className="bg-red-600/95 text-white text-[11px] font-black px-2.5 py-0.5 rounded-sm shadow tracking-wider">
                  {lang === 'jp' ? '沿岸中継 · 津波警戒' : 'ŽIVĚ Z POBŘEŽÍ'}
                </span>
              </div>

              <div className="pointer-events-none absolute top-11 left-3 sm:left-5 z-10">
                <div className="nhk-outline-text text-lg sm:text-2xl font-black text-[#fef08a] leading-tight">
                  {lang === 'jp'
                    ? `${analysis.tsunami.labelJp}（予想${analysis.tsunami.estimatedHeightM}）`
                    : `${analysis.tsunami.labelCz.toUpperCase()} (${analysis.tsunami.estimatedHeightM})`}
                </div>
                <div className="nhk-outline-text-sm text-xs sm:text-base font-black text-white">
                  {lang === 'jp'
                    ? '海岸や川には絶対に近づかないでください'
                    : 'Okamžitě opusťte pobřeží — hrozí příchod vlny!'}
                </div>
              </div>

              {/* Keep subtitle clear of the enlarged bottom-right mini tsunami overlay */}
              <div className="absolute bottom-10 left-3 sm:left-5 right-64 sm:right-80 pointer-events-none z-20">
                <div className="inline-flex max-w-full bg-black/84 border border-white/25 px-3.5 py-1.5 rounded items-center gap-2.5 shadow-xl">
                  <div className="flex items-end gap-[2px] h-3.5 w-4 shrink-0">
                    {[0, 120, 240, 80].map((delay, i) => (
                      <span
                        key={i}
                        className={`w-[3px] h-full rounded-xs bg-amber-400 ${
                          anchorSpeaking ? 'tv-voice-bar' : 'opacity-35 scale-y-[0.25]'
                        }`}
                        style={{ animationDelay: `${delay}ms` }}
                      />
                    ))}
                  </div>
                  <span className="text-xs sm:text-sm font-bold text-white leading-snug">
                    {(lang === 'jp'
                      ? analysis.coastalLinesJp
                      : analysis.coastalLinesCz)[coastalLineIndex]}
                  </span>
                </div>
              </div>
            </div>
          )}

          {showStudio && selectedQuake && analysis && (() => {
            const topHeadline = (() => {
              if (phase === 'tsunami_studio') {
                return lang === 'jp'
                  ? {
                      line1: `${analysis.tsunami.labelJp}（予想${analysis.tsunami.estimatedHeightM}）`,
                      line2: 'ただちに高い場所へ避難してください',
                    }
                  : {
                      line1: `${analysis.tsunami.labelCz.toUpperCase()} (vlny až ${analysis.tsunami.estimatedHeightM})`,
                      line2: 'Okamžitě se přesuňte na vyvýšená místa!',
                    };
              }
              if (phase === 'returned_studio') {
                return lang === 'jp'
                  ? {
                      line1: `${analysis.tsunami.labelJp}が発表されています`,
                      line2: '警報解除まで高台から降りないでください',
                    }
                  : {
                      line1: `${analysis.tsunami.labelCz.toUpperCase()} STÁLE PLATÍ`,
                      line2: 'Zůstaňte na bezpečném vyvýšeném místě',
                    };
              }
              if (studioLineIndex === 0) {
                return lang === 'jp'
                  ? {
                      line1: 'NHK地震情報',
                      line2: '',
                    }
                  : {
                      line1: 'MIMOŘÁDNÉ ZPRÁVY O ZEMĚTŘESENÍ',
                      line2: '',
                    };
              }
              if (studioLineIndex === 1) {
                return lang === 'jp'
                  ? {
                      line1: `${analysis.occurTimeJp}${analysis.jpLabel}で`,
                      line2: `強い地震がありました（M${selectedQuake.magnitude.toFixed(1)}・最大震度${toJmaShindo(analysis.maxMmi, 'jp')}）`,
                    }
                  : {
                      line1: `${analysis.occurTimeCz} · ${analysis.czLabel}`,
                      line2: `Silné zemětřesení Mw ${selectedQuake.magnitude.toFixed(1)} · Intenzita ${toJmaShindo(analysis.maxMmi, 'cz')}`,
                    };
              }
              return lang === 'jp'
                ? {
                    line1: '揺れが強かった沿岸部では',
                    line2:
                      analysis.tsunami.level !== 'none'
                        ? '念のため津波に警戒してください'
                        : '身の安全を確保し余震に注意してください',
                  }
                : {
                    line1: 'Zachovejte klid a chraňte se',
                    line2:
                      analysis.tsunami.level !== 'none'
                        ? 'U pobřeží hrozí nebezpečná vlna tsunami'
                        : 'Odstupte od oken a sledujte další informace',
                  };
            })();

            const activeSubtitle =
              phase === 'tsunami_studio'
                ? (overrideTsunamiLines ||
                    (lang === 'jp' ? analysis.tsunamiLinesJp : analysis.tsunamiLinesCz))[
                    tsunamiLineIndex
                  ]
                : phase === 'returned_studio'
                  ? lang === 'jp'
                    ? `${analysis.tsunami.labelJp}発表中（予想${analysis.tsunami.estimatedHeightM}）— 警報が解除されるまで安全な高台にとどまってください。`
                    : `${analysis.tsunami.labelCz} (vlny až ${analysis.tsunami.estimatedHeightM}) — Zůstaňte na vyvýšených místech, dokud nebude varování odvoláno.`
                  : (lang === 'jp' ? analysis.jpLines : analysis.czLines)[studioLineIndex];

            return (
              <div
                className="absolute inset-0 flex flex-col overflow-hidden"
                style={{
                  background:
                    'repeating-linear-gradient(-11deg, #1b65cc 0px, #1b65cc 24px, #0f4fa9 24px, #0f4fa9 48px)',
                }}
              >
                {/* Authentic 2011 NHK blue top header band with changing bold outlined text */}
                <div className="shrink-0 h-[15%] min-h-[58px] px-24 sm:px-36 flex flex-col items-center justify-center text-center leading-tight z-10">
                  <div
                    className={`nhk-outline-text font-black tracking-wide ${
                      phase === 'studio' && studioLineIndex === 0
                        ? 'text-xl sm:text-3xl italic text-white'
                        : phase === 'tsunami_studio' || phase === 'returned_studio'
                          ? 'text-lg sm:text-2xl text-[#fef08a]'
                          : 'text-base sm:text-2xl text-white'
                    }`}
                  >
                    {topHeadline.line1}
                  </div>
                  {topHeadline.line2 && (
                    <div className="nhk-outline-text text-sm sm:text-xl font-black text-white mt-0.5 truncate max-w-full">
                      {topHeadline.line2}
                    </div>
                  )}
                </div>

                {/* Shrunk picture-in-frame broadcast studio viewport inside blue NHK L-frame */}
                <div className="relative flex-1 min-h-0 w-[86%] sm:w-[82%] mx-auto mb-10 bg-[#091220] shadow-[0_14px_38px_rgba(0,0,0,0.68)] border border-[#7ea8dc]/45 overflow-hidden">
                  <div
                    ref={studioShakeRef}
                    className="absolute inset-0 overflow-hidden"
                    style={{
                      transform: 'translate3d(0px, 0px, 0px) rotate(0deg) scale(1)',
                      willChange: 'transform',
                    }}
                  >
                    <div
                      className={`relative w-full h-full ${
                        anchorSpeaking ? 'tv-anchor-speaking' : ''
                      }`}
                    >
                      <img
                        src={anchorImg}
                        alt={
                          lang === 'jp'
                            ? 'ニュースキャスター'
                            : 'Moderátor zpravodajského studia'
                        }
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-cover object-top"
                      />
                      <img
                        src={anchorTalkImg}
                        alt=""
                        aria-hidden="true"
                        referrerPolicy="no-referrer"
                        className={`pointer-events-none absolute inset-0 w-full h-full object-cover object-top ${
                          anchorSpeaking ? 'tv-anchor-lip-swap' : 'opacity-0'
                        }`}
                      />
                    </div>
                  </div>

                  {/* Auto-switching live regional camera feed during pre-tsunami earthquake studio report */}
                  {phase === 'studio' && !isTsunamiStudio && analysis.rankedJapanCams.length > 0 && (() => {
                    const camEntry =
                      analysis.rankedJapanCams[
                        activeStudioCamIdx %
                          Math.max(1, Math.min(5, analysis.rankedJapanCams.length))
                      ];
                    return (
                      <div className="absolute top-3 left-3 w-[178px] sm:w-[228px] rounded overflow-hidden border-2 border-[#d9e2ec] bg-black shadow-2xl z-10">
                        <div className="relative h-[98px] sm:h-[126px] overflow-hidden bg-[#0a1220]">
                          <img
                            ref={studioCamShakeRef}
                            src={camEntry.camera.imageUrl}
                            alt={camEntry.camera.labelCz}
                            referrerPolicy="no-referrer"
                            className="w-full h-full object-cover"
                            style={{ willChange: 'transform' }}
                          />
                          <div className="absolute top-1 left-1 px-1.5 py-0.5 rounded-xs bg-red-600/95 text-[9px] font-black text-white tracking-wider">
                            {lang === 'jp' ? '中継' : 'ŽIVĚ'}
                          </div>
                          <div className="absolute bottom-0 inset-x-0 px-2 py-0.5 bg-gradient-to-t from-black/88 to-transparent flex items-center justify-between text-[10px] font-bold text-white">
                            <span className="truncate">
                              {lang === 'jp'
                                ? camEntry.camera.labelJp
                                : camEntry.camera.labelCz}
                            </span>
                            <span
                              className="font-mono shrink-0"
                              style={{ color: getMmiColor(camEntry.mmi) }}
                            >
                              {lang === 'jp'
                                ? `震度${toJmaShindo(camEntry.mmi, 'jp')}`
                                : toJmaShindo(camEntry.mmi, 'cz')}
                            </span>
                          </div>
                        </div>
                      </div>
                    );
                  })()}

                  <div className="pointer-events-none absolute inset-x-0 bottom-0 h-28 bg-gradient-to-t from-black/72 via-black/28 to-transparent" />

                  {/* Right-side compact earthquake summary card */}
                  <div
                    className={`tv-telop-enter absolute top-3 right-3 w-[170px] sm:w-[205px] bg-[#0b1930]/92 border-2 border-[#d9e2ec] rounded-md overflow-hidden shadow-2xl ${
                      isTsunamiStudio ? 'opacity-95' : ''
                    }`}
                  >
                    <div className="px-2 py-0.5 bg-red-600 text-white text-[10px] font-extrabold">
                      {lang === 'jp' ? '地震情報' : 'ZPRÁVA O ZEMĚTŘESENÍ'}
                    </div>
                    {!isTsunamiStudio && (
                      <div className="bg-[#0d2b66] border-b border-[#cbd5e1]/40 flex justify-center">
                        <TVMiniMapCanvas
                          region={targetRegion}
                          epicenterLat={selectedQuake.lat}
                          epicenterLon={selectedQuake.lon}
                          magnitude={selectedQuake.magnitude}
                          depthKm={selectedQuake.depthKm}
                          elapsedSec={elapsedSec}
                          showWaves={false}
                        />
                      </div>
                    )}
                    <div className="p-2 space-y-1 text-[10px]">
                      <div className="font-bold text-white truncate">
                        {lang === 'jp' ? analysis.jpLabel : analysis.czLabel}
                      </div>
                      <div className="grid grid-cols-2 gap-1 font-mono tabular-nums text-center">
                        <div className="bg-[#122647] rounded py-0.5">
                          <div className="text-[8px] text-slate-400">
                            {lang === 'jp' ? '規模' : 'Mw'}
                          </div>
                          <div className="text-xs font-extrabold text-amber-300">
                            M{selectedQuake.magnitude.toFixed(1)}
                          </div>
                        </div>
                        <div className="bg-[#122647] rounded py-0.5">
                          <div className="text-[8px] text-slate-400">
                            {lang === 'jp' ? '深さ' : 'Hloubka'}
                          </div>
                          <div className="text-xs font-extrabold text-sky-300">
                            {selectedQuake.depthKm} km
                          </div>
                        </div>
                      </div>
                      <div className="flex items-center justify-between pt-0.5">
                        <span className="text-slate-300">
                          {lang === 'jp' ? '最大震度' : 'Intenzita'}
                        </span>
                        <span
                          className="font-mono font-bold"
                          style={{ color: getMmiColor(analysis.maxMmi) }}
                        >
                          {lang === 'jp'
                            ? `震度 ${toJmaShindo(analysis.maxMmi, 'jp')}`
                            : `${toJmaShindo(analysis.maxMmi, 'cz')}`}
                        </span>
                      </div>
                      {analysis.tsunami.level !== 'none' && (
                        <div
                          className="px-1.5 py-0.5 rounded text-[9px] font-bold text-center"
                          style={{
                            backgroundColor: analysis.tsunami.color,
                            color:
                              analysis.tsunami.level === 'advisory' ? '#0f172a' : '#ffffff',
                          }}
                        >
                          {lang === 'jp'
                            ? analysis.tsunami.labelJp
                            : analysis.tsunami.labelCz}
                        </div>
                      )}
                      {lang === 'cz' && !isTsunamiStudio && (
                        <div className="text-[9px] text-slate-300">
                          <strong>{getMmiDescription(analysis.maxMmi)}</strong>
                        </div>
                      )}
                    </div>
                  </div>

                  {/* NHK 2011 intensity summary strip with colored underline (line 2 inside studio) */}
                  {phase === 'studio' && studioLineIndex === 2 && (
                    <div className="tv-telop-enter absolute bottom-10 inset-x-3 flex items-center justify-center gap-3 flex-wrap pointer-events-none">
                      <div className="flex flex-col items-center">
                        <span className="nhk-outline-text text-sm sm:text-lg font-black text-white leading-none px-1">
                          {lang === 'jp'
                            ? `震度${toJmaShindo(analysis.maxMmi, 'jp')}`
                            : `Intenzita ${toJmaShindo(analysis.maxMmi, 'cz')}`}
                        </span>
                        <span
                          className="w-full h-2 border border-black mt-0.5"
                          style={{ backgroundColor: getMmiColor(analysis.maxMmi) }}
                        />
                      </div>
                      <div className="nhk-outline-text-sm text-xs sm:text-base font-black text-white">
                        {warnedNames.slice(0, 4).join(lang === 'jp' ? '　' : ' · ')}
                      </div>
                    </div>
                  )}

                  {/* Bottom-left live studio voice indicator */}
                  <div className="absolute bottom-2 left-3 flex items-center gap-2 bg-[#0c1d38]/90 border border-white/30 px-2.5 py-0.5 rounded-sm shadow-lg">
                    <div className="flex items-end gap-[2px] h-3 w-3.5">
                      {[0, 120, 240, 80].map((delay, i) => (
                        <span
                          key={i}
                          className={`w-[2.5px] h-full rounded-xs bg-sky-400 ${
                            anchorSpeaking ? 'tv-voice-bar' : 'opacity-35 scale-y-[0.25]'
                          }`}
                          style={{ animationDelay: `${delay}ms` }}
                        />
                      ))}
                    </div>
                    <div className="text-[10px] font-bold text-white tracking-wide">
                      {lang === 'jp'
                        ? '報道スタジオ · 生中継'
                        : 'Zpravodajské studio · Živý vstup'}
                    </div>
                  </div>
                </div>

                {/* Subtitle caption sitting cleanly in lower blue band above ticker */}
                <div
                  className={`absolute bottom-9 pointer-events-none z-20 ${
                    showFloatingMiniTsunami
                      ? 'left-3 sm:left-5 right-64 sm:right-80'
                      : 'inset-x-4 flex justify-center'
                  }`}
                >
                  <div className="inline-flex max-w-[840px] bg-black/84 border border-white/25 px-4 py-1.5 rounded text-center text-xs sm:text-sm font-semibold text-white leading-snug shadow-xl">
                    {activeSubtitle}
                  </div>
                </div>
              </div>
            );
          })()}

          <div
            className="pointer-events-none absolute inset-0"
            style={{
              background:
                'radial-gradient(circle at center, transparent 60%, rgba(0,0,0,0.38) 100%)',
            }}
          />

          <div className="absolute top-3 left-3 flex items-center gap-2 z-20 pointer-events-none">
            <div className="bg-black/72 border border-white/25 px-2.5 py-0.5 rounded-sm flex items-center gap-2 text-white font-mono tabular-nums text-xs sm:text-sm font-bold shadow">
              <span className="text-red-400">{lang === 'jp' ? '生放送' : 'ŽIVĚ'}</span>
              <span>{clockText}</span>
            </div>
            {studioShaking && (
              <div className="bg-orange-600/95 px-2.5 py-0.5 rounded-sm text-[11px] font-bold text-white shadow">
                {lang === 'jp' ? 'スタジオ揺れ' : 'Otřes ve studiu'}
              </div>
            )}
          </div>

          {/* Transparent floating blinking mini tsunami overlay — enlarged +5% in bottom-right corner */}
          {showFloatingMiniTsunami && selectedQuake && analysis && (() => {
            const useCustom =
              (standaloneSlideActive || tsunamiSourceMode === 'custom') &&
              Boolean(activeCustomScenario);
            const activeSlide =
              useCustom && activeCustomScenario
                ? activeCustomScenario.slides[
                    Math.min(
                      standaloneSlideActive ? standaloneSlideIdx : upgradeStep,
                      activeCustomScenario.slides.length - 1
                    )
                  ]
                : null;
            return (
              <div className="absolute bottom-9 right-2 sm:right-3 z-20 pointer-events-none scale-[0.92] sm:scale-100 origin-bottom-right">
                <MiniTsunamiOverlay
                  region={
                    useCustom && activeCustomScenario
                      ? REGIONS[activeCustomScenario.regionId]
                      : targetRegion
                  }
                  epicenterLat={
                    useCustom && activeCustomScenario
                      ? activeCustomScenario.epicenterLat
                      : selectedQuake.lat
                  }
                  epicenterLon={
                    useCustom && activeCustomScenario
                      ? activeCustomScenario.epicenterLon
                      : selectedQuake.lon
                  }
                  magnitude={
                    useCustom && activeCustomScenario
                      ? activeCustomScenario.magnitude
                      : analysis.tsunamiEffectiveMw
                  }
                  assessment={analysis.tsunami}
                  lang={lang}
                  customStrokes={activeSlide ? activeSlide.strokes : null}
                />
              </div>
            );
          })()}

          {!broadcastActive && phase !== 'returned_studio' && (
            <div className="absolute inset-0 flex items-end justify-center pb-8 pointer-events-none bg-gradient-to-t from-black/68 via-transparent to-transparent">
              <div className="text-center px-4">
                <div className="text-sm sm:text-base font-bold text-white drop-shadow">
                  {phase === 'returned'
                    ? lang === 'jp'
                      ? '通常番組に戻りました'
                      : 'Návrat zpět k původnímu vysílání'
                    : selectedQuake
                      ? `Připraveno vysílání: ${selectedQuake.label} (Mw ${selectedQuake.magnitude.toFixed(1)}, ${selectedQuake.depthKm} km)`
                      : 'Vyberte nejprve zemětřesení v Simulaci'}
                </div>
                <div className="text-xs text-slate-300 mt-1">
                  {phase === 'returned'
                    ? 'Chcete si scénář přehrát znovu? Klikněte na „Spustit znovu“.'
                    : 'Stiskněte „Spustit vysílání“ v levém panelu.'}
                </div>
              </div>
            </div>
          )}

          {showTelop && selectedQuake && analysis && (
            <div className="tv-telop-enter absolute bottom-10 inset-x-3 sm:inset-x-5 z-20 flex justify-center pointer-events-none">
              <div className="flex w-full max-w-[960px] rounded-md overflow-hidden border-[3.5px] border-[#d9e2ec] shadow-[0_14px_40px_rgba(0,0,0,0.82)] bg-[#1455b4]">
                <div className="border-r-[3.5px] border-[#d9e2ec] shrink-0 flex items-center bg-[#0d2b66]">
                  <TVMiniMapCanvas
                    region={targetRegion}
                    epicenterLat={selectedQuake.lat}
                    epicenterLon={selectedQuake.lon}
                    magnitude={selectedQuake.magnitude}
                    depthKm={selectedQuake.depthKm}
                    elapsedSec={elapsedSec}
                    showWaves={false}
                  />
                </div>

                <div className="flex-1 min-w-0 flex flex-col">
                  <div
                    className="px-4 py-1.5 flex items-center justify-center border-b-[2.5px] border-[#d9e2ec]"
                    style={{
                      background:
                        'linear-gradient(180deg, #ff7995 0%, #e02447 46%, #9d0e28 100%)',
                    }}
                  >
                    <span className="text-base sm:text-2xl font-black tracking-wide text-white drop-shadow-[0_2px_2px_rgba(0,0,0,0.75)] truncate">
                      {lang === 'jp'
                        ? '緊急地震速報（気象庁）'
                        : 'Mimořádné varování před zemětřesením'}
                    </span>
                  </div>

                  <div
                    className="flex-1 px-4 sm:px-5 py-2.5 flex flex-col justify-center gap-1.5"
                    style={{
                      background: 'linear-gradient(180deg, #1d6ed8 0%, #144ea4 100%)',
                    }}
                  >
                    <div className="text-sm sm:text-xl font-extrabold text-[#fef08a] drop-shadow-[0_2px_2px_rgba(0,0,0,0.85)] truncate">
                      {lang === 'jp'
                        ? `${analysis.jpLabel}で地震　強い揺れに警戒`
                        : `${analysis.czLabel} — Pozor na silné otřesy`}
                    </div>

                    <div className="grid grid-cols-3 sm:grid-cols-5 gap-x-2.5 gap-y-0.5 text-sm sm:text-lg font-black text-white drop-shadow-[0_2px_2px_rgba(0,0,0,0.85)] leading-tight">
                      {warnedNames.slice(0, 10).map((city) => (
                        <span key={city} className="truncate">
                          {city}
                        </span>
                      ))}
                    </div>
                  </div>
                </div>
              </div>
            </div>
          )}

          {quakeStarted && (
            <div className="absolute bottom-0 inset-x-0 h-8 bg-[#0b1d3a]/96 border-t-2 border-red-500 flex items-center overflow-hidden z-20 pointer-events-none">
              <div className="h-full px-3 bg-red-600 text-white text-[11px] font-extrabold flex items-center shrink-0 tracking-wide">
                {lang === 'jp' ? '速報' : 'ZPRÁVY'}
              </div>
              <div className="flex-1 overflow-hidden">
                <div className="tv-ticker-track text-xs font-bold text-white whitespace-nowrap">
                  <span className="px-6">{tickerMessage}</span>
                  <span className="px-6">{tickerMessage}</span>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>

      {showSlideEditor && (
        <TsunamiSlideEditor
          scenarios={customScenarios}
          activeScenarioId={activeScenarioId}
          defaultRegionId={targetRegion.id}
          defaultEpicenter={{
            lat: selectedQuake?.lat ?? targetRegion.defaultEpicenter.lat,
            lon: selectedQuake?.lon ?? targetRegion.defaultEpicenter.lon,
            magnitude: selectedQuake?.magnitude ?? targetRegion.defaultMagnitude,
          }}
          onChangeScenarios={handleChangeCustomScenarios}
          onPlayStandalone={handlePlayStandaloneSlides}
          onClose={() => setShowSlideEditor(false)}
        />
      )}
    </div>
  );
};
