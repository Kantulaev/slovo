import React, {useEffect, useMemo, useRef, useState} from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import {
  ArrowLeft,
  BookOpen,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Compass,
  ExternalLink,
  HelpCircle,
  Loader2,
  MapPin,
  Maximize2,
  Minimize2,
  Pause,
  Play,
  RotateCcw,
  Route,
  Search,
  Sparkles,
  Volume2,
} from 'lucide-react';
import {BOOK_MAP} from '../../data/books';
import {useApp} from '../../store/AppContext';
import {
  BibleMapJourney,
  BibleMapPayload,
  BibleMapPlace,
  preloadBibleMapData,
} from '../../services/bibleMapEngine';
import {getLoadedVerseByCoord, loadOfflineBible, packCoord, unpackCoord} from '../../services/offlineBibleEngine';
import {speakRussian} from '../../services/speechService';
import {stripStress} from '../../utils/russianLinguistics';
import {pickL} from '../../utils/i18n';
import {playCorrectSound, playGentleWrongSound, playTapSound} from '../../utils/soundEffects';
import {fireLessonConfetti} from '../../utils/celebrationFx';

type EraFilter = 'all' | 'ot' | 'patriarchs' | 'exodus' | 'jesus' | 'paul';

const ESRI_TOPO_URL =
  'https://server.arcgisonline.com/ArcGIS/rest/services/World_Topo_Map/MapServer/tile/{z}/{y}/{x}';

function escapeHtml(raw: string): string {
  return raw
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export const BibleMapView: React.FC = () => {
  const {settings, updateSettings, awardXp, jumpToBibleChapter, setActiveTab, notify} = useApp();
  const lang = settings.uiLang;

  const [data, setData] = useState<BibleMapPayload | null>(null);
  const [biblesReadyTick, setBiblesReadyTick] = useState(0);
  const [loading, setLoading] = useState(true);
  const [query, setQuery] = useState('');
  const [isExpanded, setIsExpanded] = useState(false);
  const [showAllRefsDrawer, setShowAllRefsDrawer] = useState(false);

  // Persisted Bible Map languages, typography, filters & toggles
  const era: EraFilter = settings.mapEra;
  const showJourneys = settings.mapShowJourneys;
  const activeJourneyId = settings.mapActiveJourneyId || null;
  const verseScope = settings.mapVerseScope;
  const mapPrimaryTr = settings.mapPrimaryTr;
  const mapSecondaryTr = settings.mapSecondaryTr;
  const mapShowStress = settings.mapShowStress;
  const mapFontFamily = settings.mapFontFamily;
  const mapFontSize = settings.mapFontSize;

  const selectedPlace = useMemo(() => {
    if (!data?.places.length) return null;
    if (settings.mapSelectedPlaceId) {
      const found = data.places.find((p) => p.id === settings.mapSelectedPlaceId);
      if (found) return found;
    }
    return data.places[0] ?? null;
  }, [data, settings.mapSelectedPlaceId]);

  const selectedBookFilter = useMemo(() => {
    if (settings.mapSelectedBook <= 0 || !selectedPlace) return null;
    const hasMatch =
      selectedPlace.topBooks.some((tb) => tb.b === settings.mapSelectedBook) ||
      (selectedPlace.allCoords?.some((p) => unpackCoord(p)[0] === settings.mapSelectedBook) ?? false);
    return hasMatch ? settings.mapSelectedBook : null;
  }, [settings.mapSelectedBook, selectedPlace]);

  // Interactive 2D Map Quiz state
  const [quizActive, setQuizActive] = useState(false);
  const [quizTarget, setQuizTarget] = useState<BibleMapPlace | null>(null);
  const [quizStatus, setQuizStatus] = useState<'idle' | 'correct' | 'wrong'>('idle');
  const [quizLastWrong, setQuizLastWrong] = useState<string | null>(null);

  // Step-by-step Journey Player state
  const [journeyStepIdx, setJourneyStepIdx] = useState(0);
  const [journeyPlaying, setJourneyPlaying] = useState(false);

  const mapWrapperRef = useRef<HTMLDivElement | null>(null);
  const mapContainerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const markersLayerRef = useRef<L.LayerGroup | null>(null);
  const routesLayerRef = useRef<L.LayerGroup | null>(null);
  const initialCameraAppliedRef = useRef(false);

  // Preload scanned geography index & active Bibles for instant verse hydration
  useEffect(() => {
    let active = true;
    void (async () => {
      const loaders: Array<Promise<unknown>> = [
        preloadBibleMapData(mapPrimaryTr, mapSecondaryTr === 'NONE' ? '' : mapSecondaryTr),
        loadOfflineBible(mapPrimaryTr),
      ];
      if (mapSecondaryTr !== 'NONE') loaders.push(loadOfflineBible(mapSecondaryTr));
      const [mapRes] = await Promise.all(loaders);
      if (!active) return;
      if (mapRes) {
        setData(mapRes as BibleMapPayload);
      }
      setBiblesReadyTick((n) => n + 1);
      setLoading(false);
    })();
    return () => {
      active = false;
    };
  }, [mapPrimaryTr, mapSecondaryTr]);

  // Listen for Esc to exit expanded TV mode cleanly
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && isExpanded) {
        setIsExpanded(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [isExpanded]);

  // Observe container resize so Leaflet never renders blank after expand/collapse
  useEffect(() => {
    const el = mapContainerRef.current;
    if (!el || typeof ResizeObserver === 'undefined') return;
    const ro = new ResizeObserver(() => {
      mapRef.current?.invalidateSize({pan: false});
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, [loading]);

  const toggleExpandMap = () => {
    playTapSound();
    setIsExpanded((prev) => !prev);
  };

  // Trigger Leaflet layout recalculation when expand state toggles
  useEffect(() => {
    const t = window.setTimeout(() => {
      mapRef.current?.invalidateSize({pan: false});
    }, 60);
    return () => window.clearTimeout(t);
  }, [isExpanded]);

  const placeById = useMemo(() => {
    const map = new Map<string, BibleMapPlace>();
    for (const p of data?.places ?? []) map.set(p.id, p);
    return map;
  }, [data]);

  const filteredPlaces = useMemo(() => {
    if (!data) return [];
    const q = query.trim().toLowerCase();
    return data.places.filter((p) => {
      if (era !== 'all' && !p.eras.includes(era)) return false;
      if (!q) return true;
      return (
        p.en.toLowerCase().includes(q) ||
        p.ru.toLowerCase().includes(q) ||
        p.zh.includes(q) ||
        p.region.toLowerCase().includes(q)
      );
    });
  }, [data, era, query]);

  const activeJourneys = useMemo(() => {
    if (!data || !showJourneys) return [];
    if (activeJourneyId) return data.journeys.filter((j) => j.id === activeJourneyId);
    if (era === 'patriarchs') return data.journeys.filter((j) => j.id === 'abraham');
    if (era === 'exodus') return data.journeys.filter((j) => j.id === 'exodus');
    if (era === 'jesus') return data.journeys.filter((j) => j.id === 'jesus');
    if (era === 'paul') return data.journeys.filter((j) => j.id === 'paul');
    return data.journeys;
  }, [data, showJourneys, activeJourneyId, era]);

  // Initialize Leaflet 2D Map once with Esri Topo only
  useEffect(() => {
    if (!mapContainerRef.current || mapRef.current) return;
    const map = L.map(mapContainerRef.current, {
      center: [32.8, 35.2],
      zoom: 6,
      minZoom: 4,
      maxZoom: 16,
      zoomControl: false,
      attributionControl: false,
    });
    L.control.zoom({position: 'bottomright'}).addTo(map);
    L.tileLayer(ESRI_TOPO_URL, {maxZoom: 18}).addTo(map);

    const routesGroup = L.layerGroup().addTo(map);
    const markersGroup = L.layerGroup().addTo(map);

    mapRef.current = map;
    routesLayerRef.current = routesGroup;
    markersLayerRef.current = markersGroup;

    return () => {
      initialCameraAppliedRef.current = false;
      map.remove();
      mapRef.current = null;
      markersLayerRef.current = null;
      routesLayerRef.current = null;
    };
  }, [loading]);

  // Restore saved camera focus (saved active journey or saved place) once on map mount
  useEffect(() => {
    const map = mapRef.current;
    if (loading || !map || !data || initialCameraAppliedRef.current) return;
    initialCameraAppliedRef.current = true;
    if (activeJourneyId && showJourneys) {
      const j = data.journeys.find((item) => item.id === activeJourneyId);
      if (j) {
        const coords = j.stops
          .map((id) => placeById.get(id))
          .filter((x): x is BibleMapPlace => Boolean(x))
          .map((x) => [x.lat, x.lng] as [number, number]);
        if (coords.length >= 2) {
          map.fitBounds(L.latLngBounds(coords), {padding: [42, 42], maxZoom: 7});
          return;
        }
      }
    }
    if (settings.mapSelectedPlaceId && selectedPlace) {
      map.setView([selectedPlace.lat, selectedPlace.lng], 6, {animate: false});
    }
  }, [loading, data, activeJourneyId, showJourneys, settings.mapSelectedPlaceId, selectedPlace, placeById]);

  // Render Journey Polylines & Proportional Markers (scales up for Fullscreen TV Mode)
  useEffect(() => {
    const map = mapRef.current;
    const markersLayer = markersLayerRef.current;
    const routesLayer = routesLayerRef.current;
    if (!map || !markersLayer || !routesLayer) return;

    markersLayer.clearLayers();
    routesLayer.clearLayers();

    for (const j of activeJourneys) {
      const stopPlaces: BibleMapPlace[] = [];
      for (const stopId of j.stops) {
        const stop = placeById.get(stopId);
        if (stop) stopPlaces.push(stop);
      }
      const latlngs: L.LatLngExpression[] = stopPlaces.map((s) => [s.lat, s.lng]);
      if (latlngs.length >= 2) {
        const isCurrentJourney = activeJourneyId === j.id;
        L.polyline(latlngs, {
          color: j.color,
          weight: isCurrentJourney ? 4 : 2.5,
          opacity: isCurrentJourney ? 0.92 : 0.55,
          dashArray: '7 7',
        }).addTo(routesLayer);

        // Direction arrows at segment midpoints
        for (let i = 0; i < stopPlaces.length - 1; i++) {
          const a = stopPlaces[i];
          const b = stopPlaces[i + 1];
          const midLat = (a.lat + b.lat) / 2;
          const midLng = (a.lng + b.lng) / 2;
          const angleDeg = (Math.atan2(-(b.lat - a.lat), b.lng - a.lng) * 180) / Math.PI;
          const arrowSize = isCurrentJourney ? 20 : 14;
          L.marker([midLat, midLng], {
            interactive: false,
            icon: L.divIcon({
              className: '',
              iconSize: [arrowSize, arrowSize],
              iconAnchor: [arrowSize / 2, arrowSize / 2],
              html: `<div style="width:${arrowSize}px;height:${arrowSize}px;display:flex;align-items:center;justify-content:center;transform:rotate(${angleDeg.toFixed(1)}deg);opacity:${isCurrentJourney ? 0.95 : 0.65}">
                <svg viewBox="0 0 20 20" width="${arrowSize}" height="${arrowSize}" fill="${j.color}" stroke="#FFFFFF" stroke-width="1.4">
                  <polygon points="3,4 18,10 3,16 6.5,10" />
                </svg>
              </div>`,
            }),
          }).addTo(routesLayer);
        }

        // Numbered stop badges (1, 2, 3...) for the active selected journey
        if (isCurrentJourney) {
          stopPlaces.forEach((stop, sIdx) => {
            const isStepActive = journeyStepIdx === sIdx;
            const badgeSize = isStepActive ? 26 : 22;
            const stopMarker = L.marker([stop.lat, stop.lng], {
              zIndexOffset: isStepActive ? 900 : 500,
              icon: L.divIcon({
                className: '',
                iconSize: [badgeSize, badgeSize],
                iconAnchor: [badgeSize / 2, badgeSize / 2],
                html: `<div style="width:${badgeSize}px;height:${badgeSize}px;border-radius:9999px;background:${isStepActive ? '#D98A2B' : j.color};color:#FFFFFF;border:2px solid #FFFFFF;box-shadow:0 2px 6px rgba(0,0,0,0.35);display:flex;align-items:center;justify-content:center;font-family:system-ui,-apple-system,sans-serif;font-size:${isStepActive ? 12 : 11}px;font-weight:800;cursor:pointer">${sIdx + 1}</div>`,
              }),
            });
            stopMarker.on('click', () => {
              playTapSound();
              setJourneyPlaying(false);
              setJourneyStepIdx(sIdx);
              updateSettings({mapSelectedPlaceId: stop.id, mapSelectedBook: 0, mapVerseScope: 'all'});
              map.flyTo([stop.lat, stop.lng], 7, {duration: 0.75});
            });
            stopMarker.addTo(routesLayer);
          });
        }
      }
    }

    for (const p of filteredPlaces) {
      const isSelected = selectedPlace?.id === p.id && !quizActive;
      const baseRadius = Math.min(18, Math.max(6.5, 4.5 + Math.sqrt(p.total) * 0.42));
      const radius = (isExpanded ? baseRadius * 1.3 : baseRadius) + (isSelected ? 3.5 : 0);
      const fillColor =
        p.nt > p.ot
          ? '#7C3AED'
          : p.eras.includes('jesus')
          ? '#2563EB'
          : '#2D6A4F';

      const marker = L.circleMarker([p.lat, p.lng], {
        radius,
        color: isSelected ? '#F59E0B' : '#FFFFFF',
        weight: isSelected ? 3.5 : 2,
        fillColor,
        fillOpacity: isSelected ? 0.96 : 0.85,
      });

      const primaryTitle = lang === 'ru' ? p.ruStressed : lang === 'zh' ? p.zh : p.en;
      if (!quizActive) {
        const safeRu = escapeHtml(p.ruStressed);
        const safeEn = escapeHtml(p.en);
        const safeZh = escapeHtml(p.zh);
        const safePrimary = escapeHtml(primaryTitle);
        const tooltipHtml = isExpanded
          ? `<div style="font-family:system-ui,-apple-system,sans-serif;padding:4px 6px;min-width:140px;line-height:1.3">
               <div style="font-size:17px;font-weight:800;color:#14532D">${safeRu}</div>
               <div style="font-size:13px;font-weight:600;color:#475569">${safeEn} · ${safeZh}</div>
               <div style="font-size:12px;margin-top:3px;color:#0F172A"><strong>${p.total}×</strong> (${p.ot} OT / ${p.nt} NT)</div>
             </div>`
          : `<div style="font-family:system-ui,-apple-system,sans-serif;font-size:13px;line-height:1.25;padding:1px 2px">
               <strong>${safePrimary}</strong>
               <div style="opacity:.78;font-size:11px">${p.en !== primaryTitle ? `${safeEn} · ` : ''}${p.total}×</div>
             </div>`;

        marker.bindTooltip(tooltipHtml, {
          direction: 'top',
          offset: [0, -8],
          opacity: 0.97,
        });
      }

      marker.on('click', () => {
        playTapSound();
        if (quizActive && quizTarget) {
          if (p.id === quizTarget.id) {
            playCorrectSound();
            fireLessonConfetti();
            setQuizStatus('correct');
            updateSettings({
              mapSelectedPlaceId: p.id,
              mapSelectedBook: 0,
            });
            awardXp(15, pickL(lang, 'Map Quiz', 'Квиз по карте', '地图问答'));
            notify('+15 XP');
          } else {
            playGentleWrongSound();
            setQuizStatus('wrong');
            setQuizLastWrong(primaryTitle);
          }
          return;
        }
        updateSettings({
          mapSelectedPlaceId: p.id,
          mapVerseScope: 'all',
          mapSelectedBook: 0,
        });
        setShowAllRefsDrawer(false);
        map.panTo([p.lat, p.lng], {animate: true, duration: 0.45});
      });

      marker.addTo(markersLayer);
    }
  }, [
    filteredPlaces,
    activeJourneys,
    activeJourneyId,
    placeById,
    selectedPlace,
    lang,
    quizActive,
    quizTarget,
    isExpanded,
    journeyStepIdx,
    awardXp,
    notify,
    updateSettings,
  ]);

  const activeJourney = useMemo(
    () => (activeJourneyId && data ? data.journeys.find((j) => j.id === activeJourneyId) ?? null : null),
    [activeJourneyId, data]
  );

  const activeJourneyStops = useMemo(
    () =>
      activeJourney
        ? activeJourney.stops
            .map((id) => placeById.get(id))
            .filter((x): x is BibleMapPlace => Boolean(x))
        : [],
    [activeJourney, placeById]
  );

  const goToJourneyStep = (nextIdx: number) => {
    if (activeJourneyStops.length === 0) return;
    const bounded = Math.max(0, Math.min(activeJourneyStops.length - 1, nextIdx));
    const stop = activeJourneyStops[bounded];
    setJourneyStepIdx(bounded);
    updateSettings({
      mapSelectedPlaceId: stop.id,
      mapSelectedBook: 0,
      mapVerseScope: 'all',
    });
    mapRef.current?.flyTo([stop.lat, stop.lng], 7, {duration: 0.85});
  };

  useEffect(() => {
    if (!journeyPlaying || !activeJourney || activeJourneyStops.length === 0) return;
    const timer = window.setTimeout(() => {
      const next = journeyStepIdx + 1;
      if (next >= activeJourneyStops.length) {
        setJourneyPlaying(false);
        return;
      }
      const stop = activeJourneyStops[next];
      setJourneyStepIdx(next);
      updateSettings({
        mapSelectedPlaceId: stop.id,
        mapSelectedBook: 0,
        mapVerseScope: 'all',
      });
      mapRef.current?.flyTo([stop.lat, stop.lng], 7, {duration: 0.85});
    }, 3600);
    return () => window.clearTimeout(timer);
  }, [journeyPlaying, journeyStepIdx, activeJourney, activeJourneyStops, updateSettings]);

  const flyToJourney = (j: BibleMapJourney) => {
    playTapSound();
    setJourneyPlaying(false);
    const map = mapRef.current;
    if (!map) return;
    if (activeJourneyId === j.id) {
      updateSettings({mapActiveJourneyId: ''});
      setJourneyStepIdx(0);
      return;
    }
    updateSettings({mapActiveJourneyId: j.id, mapShowJourneys: true});
    setJourneyStepIdx(0);
    const stops = j.stops
      .map((id) => placeById.get(id))
      .filter((x): x is BibleMapPlace => Boolean(x));
    if (stops[0]) {
      updateSettings({mapSelectedPlaceId: stops[0].id, mapSelectedBook: 0, mapVerseScope: 'all'});
    }
    const coords = stops.map((x) => [x.lat, x.lng] as [number, number]);
    if (coords.length >= 2) {
      map.fitBounds(L.latLngBounds(coords), {padding: [42, 42], maxZoom: 7});
    }
  };

  const resetMapView = () => {
    playTapSound();
    setJourneyPlaying(false);
    setJourneyStepIdx(0);
    updateSettings({mapActiveJourneyId: '', mapEra: 'all'});
    setQuery('');
    mapRef.current?.setView([32.8, 35.2], 6, {animate: true});
  };

  const startQuizQuestion = () => {
    if (!data) return;
    const pool = data.places.filter((p) => p.quiz !== null);
    if (pool.length === 0) return;
    const pick = pool[Math.floor(Math.random() * pool.length)];
    playTapSound();
    setQuizActive(true);
    setQuizTarget(pick);
    setQuizStatus('idle');
    setQuizLastWrong(null);
    mapRef.current?.setView([33.2, 34.5], 5, {animate: true});
  };

  const hydratedSamples = useMemo(() => {
    if (!selectedPlace) return [];
    const list: Array<{
      book: number;
      chapter: number;
      verse: number;
      refLabel: string;
      ru: string;
      en: string;
    }> = [];
    // When a book chip is selected OR total <= 45, draw from full `allCoords` list (showing up to 45 full verse cards)
    const coordSource: Array<[number, number, number]> =
      selectedBookFilter !== null && selectedPlace.allCoords
        ? selectedPlace.allCoords
            .map((packed) => unpackCoord(packed))
            .filter(([b]) => b === selectedBookFilter)
        : selectedPlace.allCoords && selectedPlace.total <= 45
        ? selectedPlace.allCoords.map((packed) => unpackCoord(packed))
        : selectedPlace.samples;

    for (const [b, c, v] of coordSource.slice(0, 45)) {
      if (selectedBookFilter === null) {
        if (verseScope === 'ot' && b > 39) continue;
        if (verseScope === 'nt' && b <= 39) continue;
      }
      const loaded = getLoadedVerseByCoord(
        packCoord(b, c, v),
        mapPrimaryTr,
        mapSecondaryTr === 'NONE' ? '' : mapSecondaryTr
      );
      if (loaded) {
        const bookMeta = BOOK_MAP.get(b);
        const bookName =
          lang === 'ru' ? bookMeta?.nameRu : lang === 'zh' ? bookMeta?.nameZh : bookMeta?.nameEn;
        const refLabel = bookMeta && bookName ? `${bookName} ${c}:${v}` : loaded.refEn;
        list.push({
          book: b,
          chapter: c,
          verse: v,
          refLabel,
          ru: mapShowStress ? loaded.ru : stripStress(loaded.ru),
          en: mapShowStress ? loaded.en : stripStress(loaded.en),
        });
      }
    }
    return list;
  }, [
    selectedPlace,
    verseScope,
    selectedBookFilter,
    mapPrimaryTr,
    mapSecondaryTr,
    mapShowStress,
    lang,
    biblesReadyTick,
  ]);

  const allReferencePills = useMemo(() => {
    if (!selectedPlace?.allCoords) return [];
    return selectedPlace.allCoords
      .map((packed) => unpackCoord(packed))
      .filter(([b]) => {
        if (selectedBookFilter !== null) return b === selectedBookFilter;
        if (verseScope === 'ot') return b <= 39;
        if (verseScope === 'nt') return b > 39;
        return true;
      })
      .map(([b, c, v]) => {
        const bm = BOOK_MAP.get(b);
        const bookName =
          lang === 'ru' ? bm?.nameRu : lang === 'zh' ? bm?.nameZh : bm?.nameEn;
        const label = `${bookName ?? b} ${c}:${v}`;
        return {book: b, chapter: c, verse: v, label};
      });
  }, [selectedPlace, selectedBookFilter, verseScope, lang]);

  if (loading || !data) {
    return (
      <div className="surface-card p-10 flex flex-col items-center justify-center gap-3">
        <Loader2 className="w-7 h-7 animate-spin text-[#2D6A4F] dark:text-[#66BA93]" />
        <p className="text-sm text-[#6B766C] dark:text-[#98A69C]">
          {pickL(lang, 'Loading Biblical Geography Atlas...', 'Загрузка карты Библии...', '正在加载圣经地图...')}
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      {/* Header & Interactive Controls */}
      <div className="surface-card p-4 sm:p-5 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-[#2D6A4F] text-white flex items-center justify-center shadow-sm">
              <Compass className="w-5 h-5" />
            </div>
            <div>
              <h1 className="font-serif text-lg sm:text-xl font-bold leading-tight">
                {pickL(lang, 'Interactive Bible Atlas', 'Интерактивная карта Библии', '互动圣经地图')}
              </h1>
              <p className="text-xs text-[#6B766C] dark:text-[#98A69C]">
                {pickL(
                  lang,
                  `Esri Topo · ${data.places.length} sites scanned across all 66 books`,
                  `Esri Topo · ${data.places.length} мест · авто-сканирование 66 книг`,
                  `Esri 地形图 · 自动扫描全本66卷 ${data.places.length} 个圣经地点`
                )}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => {
                playTapSound();
                setActiveTab('reader');
              }}
              className="px-3 py-1.5 rounded-xl text-xs font-semibold border border-[#E7DEC9] dark:border-[#2C3A32] bg-[#FCF9F2] dark:bg-[#141A17] hover:border-[#2D6A4F] text-[#4F5B52] dark:text-[#B1BDB4] transition inline-flex items-center gap-1.5 cursor-pointer"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>{pickL(lang, 'Bible', 'К Библии', '返回圣经')}</span>
            </button>

            <button
              type="button"
              onClick={() => {
                playTapSound();
                updateSettings({mapShowJourneys: !showJourneys});
              }}
              className={`px-3 py-1.5 rounded-xl text-xs font-semibold border transition inline-flex items-center gap-1.5 cursor-pointer ${
                showJourneys
                  ? 'bg-[#2D6A4F] text-white border-transparent'
                  : 'border-[#E7DEC9] dark:border-[#2C3A32] bg-[#FCF9F2] dark:bg-[#141A17]'
              }`}
            >
              <Route className="w-3.5 h-3.5" />
              <span>{pickL(lang, 'Routes', 'Маршруты', '路线')}</span>
            </button>

            <button
              type="button"
              onClick={quizActive ? () => setQuizActive(false) : startQuizQuestion}
              className={`px-3 py-1.5 rounded-xl text-xs font-semibold transition inline-flex items-center gap-1.5 cursor-pointer ${
                quizActive
                  ? 'bg-[#D97706] text-white shadow-sm'
                  : 'bg-[#FDF4E2] dark:bg-[#2A2111] text-[#9A5E14] dark:text-[#F2C16B] border border-[#E7AD56]/60'
              }`}
            >
              <HelpCircle className="w-3.5 h-3.5" />
              <span>
                {quizActive
                  ? pickL(lang, 'Exit Quiz', 'Выйти из квиза', '退出问答')
                  : pickL(lang, 'Map Quiz', 'Квиз на карте', '地图问答')}
              </span>
            </button>

            <button
              type="button"
              onClick={toggleExpandMap}
              className="btn-secondary text-xs py-1.5 px-3"
              title={pickL(lang, 'Fullscreen TV view', 'На весь экран (удобно для ТВ)', '全屏显示')}
            >
              {isExpanded ? <Minimize2 className="w-3.5 h-3.5" /> : <Maximize2 className="w-3.5 h-3.5" />}
              <span>{pickL(lang, 'Fullscreen', 'На весь экран', '全屏')}</span>
            </button>

            <button
              type="button"
              onClick={resetMapView}
              aria-label="Reset map"
              className="p-2 rounded-xl border border-[#E7DEC9] dark:border-[#2C3A32] hover:bg-[#F3ECD9] dark:hover:bg-[#222C26] cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        {/* Search & Era Filter Pills */}
        <div className="flex flex-wrap items-center gap-2">
          <div className="relative flex-1 min-w-[200px]">
            <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-[#7A857C]" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={pickL(
                lang,
                'Find Jerusalem, Galilee, Rome, Babylon...',
                'Найти город или область (Иерусалим, Галилея, Рим...)',
                '搜索地点 (耶路撒冷、加利利、罗马...)'
              )}
              className="w-full pl-8 pr-3 py-1.5 rounded-xl border border-[#DFD4BC] dark:border-[#2E3C34] bg-[#FCF9F2] dark:bg-[#141A17] text-xs"
            />
          </div>

          {(
            [
              {id: 'all', en: 'All', ru: 'Все', zh: '全部'},
              {id: 'ot', en: 'Old Testament', ru: 'Ветхий Завет', zh: '旧约'},
              {id: 'patriarchs', en: 'Patriarchs', ru: 'Патриархи', zh: '列祖'},
              {id: 'exodus', en: 'Exodus', ru: 'Исход', zh: '出埃及'},
              {id: 'jesus', en: 'Jesus', ru: 'Иисус', zh: '耶稣'},
              {id: 'paul', en: "Paul's Missions", ru: 'Миссия Павла', zh: '保罗宣教'},
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => {
                playTapSound();
                updateSettings({mapEra: tab.id, mapActiveJourneyId: ''});
              }}
              className={`px-2.5 py-1 rounded-xl text-xs font-semibold transition cursor-pointer ${
                era === tab.id
                  ? 'bg-[#2D6A4F] text-white'
                  : 'bg-[#FCF9F2] dark:bg-[#141A17] border border-[#E7DEC9] dark:border-[#2C3A32] text-[#556157] dark:text-[#A4B2A8]'
              }`}
            >
              {pickL(lang, tab.en, tab.ru, tab.zh)}
            </button>
          ))}
        </div>

        {/* Clickable Journey Fly-To Chips */}
        {showJourneys && (
          <div className="flex flex-wrap items-center gap-1.5 pt-1">
            {data.journeys.map((j) => {
              const active = activeJourneyId === j.id;
              return (
                <button
                  key={j.id}
                  type="button"
                  onClick={() => flyToJourney(j)}
                  className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold border transition inline-flex items-center gap-1.5 cursor-pointer ${
                    active
                      ? 'text-white border-transparent shadow-sm'
                      : 'bg-[#FFFDF8] dark:bg-[#19221D] border-[#E7DEC9] dark:border-[#2C3A32]'
                  }`}
                  style={active ? {backgroundColor: j.color} : undefined}
                >
                  <span
                    className="w-2 h-2 rounded-full shrink-0"
                    style={{backgroundColor: active ? '#FFFFFF' : j.color}}
                  />
                  <span>{pickL(lang, j.titleEn, j.titleRu, j.titleZh)}</span>
                </button>
              );
            })}
          </div>
        )}

        {/* Step-by-Step Journey Player (Prev / Play-Pause / Next) */}
        {activeJourney && activeJourneyStops.length > 0 && (() => {
          const currentStop = activeJourneyStops[Math.min(journeyStepIdx, activeJourneyStops.length - 1)];
          return (
            <div className="p-3 rounded-2xl bg-[#FCF9F2] dark:bg-[#141A17] border border-[#E7DEC9] dark:border-[#2C3A32] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="space-y-0.5 min-w-0">
                <div className="flex flex-wrap items-center gap-2 text-xs">
                  <span
                    className="inline-flex items-center justify-center w-5 h-5 rounded-full text-[11px] font-extrabold text-white shrink-0"
                    style={{backgroundColor: activeJourney.color}}
                  >
                    {journeyStepIdx + 1}
                  </span>
                  <span className="font-bold text-[#222B24] dark:text-[#F4EFE6]">
                    {lang === 'ru' ? currentStop.ruStressed : lang === 'zh' ? currentStop.zh : currentStop.en}
                  </span>
                  <span className="text-[11px] font-mono text-[#6B766C] dark:text-[#98A69C]">
                    ({journeyStepIdx + 1}/{activeJourneyStops.length})
                  </span>
                </div>
                <p className="text-xs text-[#556157] dark:text-[#B1BDB4] line-clamp-2">
                  {pickL(lang, currentStop.descEn, currentStop.descRu, currentStop.descZh)}
                </p>
              </div>

              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  disabled={journeyStepIdx <= 0}
                  onClick={() => {
                    playTapSound();
                    setJourneyPlaying(false);
                    goToJourneyStep(journeyStepIdx - 1);
                  }}
                  className="px-2.5 py-1.5 rounded-xl border border-[#E7DEC9] dark:border-[#2C3A32] bg-[#FFFDF8] dark:bg-[#19221D] text-xs font-semibold inline-flex items-center gap-1 disabled:opacity-40 cursor-pointer"
                >
                  <ChevronLeft className="w-3.5 h-3.5" />
                  <span>{pickL(lang, 'Prev', 'Назад', '上一步')}</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    playTapSound();
                    if (!journeyPlaying && journeyStepIdx >= activeJourneyStops.length - 1) {
                      goToJourneyStep(0);
                    }
                    setJourneyPlaying((p) => !p);
                  }}
                  className="px-3 py-1.5 rounded-xl bg-[#2D6A4F] text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                >
                  {journeyPlaying ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
                  <span>
                    {journeyPlaying
                      ? pickL(lang, 'Pause', 'Пауза', '暂停')
                      : pickL(lang, 'Play', 'Авто', '自动播放')}
                  </span>
                </button>

                <button
                  type="button"
                  disabled={journeyStepIdx >= activeJourneyStops.length - 1}
                  onClick={() => {
                    playTapSound();
                    setJourneyPlaying(false);
                    goToJourneyStep(journeyStepIdx + 1);
                  }}
                  className="px-2.5 py-1.5 rounded-xl border border-[#E7DEC9] dark:border-[#2C3A32] bg-[#FFFDF8] dark:bg-[#19221D] text-xs font-semibold inline-flex items-center gap-1 disabled:opacity-40 cursor-pointer"
                >
                  <span>{pickL(lang, 'Next', 'Далее', '下一步')}</span>
                  <ChevronRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          );
        })()}
      </div>

      {/* Interactive Quiz Banner when active */}
      {quizActive && quizTarget?.quiz && (
        <div className="surface-card p-4 bg-[#FDF4E2]/80 dark:bg-[#292012] border-[#E7AD56]/70 space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-xs font-bold text-[#9A5E14] dark:text-[#F2C16B]">
              <Sparkles className="w-4 h-4" />
              <span>
                {pickL(
                  lang,
                  `Tap the right location on the 2D map! (${quizTarget.quiz.ref})`,
                  `Нажмите правильную точку на 2D-карте! (${quizTarget.quiz.ref})`,
                  `请在地图上点击经文提到的地点！（${quizTarget.quiz.ref}）`
                )}
              </span>
            </div>
            <button
              type="button"
              onClick={() => {
                playTapSound();
                speakRussian(quizTarget.quiz!.ruMasked.replace('____', quizTarget.ru), {
                  rate: settings.ttsRate,
                  voiceName: settings.ttsVoiceName,
                });
              }}
              className="btn-secondary text-xs py-1 px-2.5"
            >
              <Volume2 className="w-3.5 h-3.5" />
              <span>{pickL(lang, 'Listen', 'Слушать', '朗读')}</span>
            </button>
          </div>
          <p className="font-serif text-base font-medium text-[#222B24] dark:text-[#F4EFE6]">
            «{quizTarget.quiz.ruMasked}»
          </p>
          <p className="text-xs italic text-[#6B766C] dark:text-[#98A69C]">{quizTarget.quiz.en}</p>

          {quizStatus === 'correct' && (
            <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
              <span className="inline-flex items-center gap-1.5 text-xs font-bold text-[#2D6A4F] dark:text-[#66BA93]">
                <CheckCircle2 className="w-4 h-4" />
                {quizTarget.ruStressed} ({quizTarget.en}) · +15 XP!
              </span>
              <button type="button" onClick={startQuizQuestion} className="btn-primary text-xs py-1.5 px-3">
                {pickL(lang, 'Next Place', 'Следующее место', '下一题')}
              </button>
            </div>
          )}
          {quizStatus === 'wrong' && quizLastWrong && (
            <p className="text-xs font-semibold text-[#B45309] dark:text-[#F59E0B]">
              {pickL(
                lang,
                `Not ${quizLastWrong} — try another pin on the map!`,
                `Это не ${quizLastWrong} — попробуйте другую точку на карте!`,
                `不是 ${quizLastWrong} — 再试试看别的地点！`
              )}
            </p>
          )}
        </div>
      )}

      {/* Full-Width 2D Interactive Map Canvas (+ Fullscreen TV Overlay Container) */}
      <div
        ref={mapWrapperRef}
        className={
          isExpanded
            ? 'fixed inset-0 z-[9999] bg-[#E8EFEA] dark:bg-[#19221D]'
            : 'relative rounded-3xl overflow-hidden border border-[#E7DEC9] dark:border-[#2C3A32] shadow-md h-[420px] sm:h-[520px]'
        }
      >
        <div
          ref={mapContainerRef}
          className="w-full h-full z-0"
        />

        {/* Legend Overlay */}
        <div
          className={`absolute z-[400] px-3 py-1.5 rounded-xl bg-[#FFFDF8]/92 dark:bg-[#19221D]/92 border border-[#E7DEC9] dark:border-[#2C3A32] text-xs flex items-center gap-3 shadow-sm ${
            isExpanded
              ? 'bottom-[calc(0.75rem+env(safe-area-inset-bottom,0px))] left-[calc(0.75rem+env(safe-area-inset-left,0px))]'
              : 'bottom-3 left-3'
          }`}
        >
          <span className="inline-flex items-center gap-1.5 font-medium">
            <span className="w-2.5 h-2.5 rounded-full bg-[#2D6A4F]" /> OT
          </span>
          <span className="inline-flex items-center gap-1.5 font-medium">
            <span className="w-2.5 h-2.5 rounded-full bg-[#2563EB]" /> Gospels
          </span>
          <span className="inline-flex items-center gap-1.5 font-medium">
            <span className="w-2.5 h-2.5 rounded-full bg-[#7C3AED]" /> NT
          </span>
        </div>

        {/* Fullscreen Expand / Collapse Toggle Button on Map */}
        <button
          type="button"
          onClick={toggleExpandMap}
          aria-label={isExpanded ? 'Exit fullscreen' : 'Expand map fullscreen'}
          className={`absolute z-[400] px-3 py-2 rounded-xl bg-[#FFFDF8]/95 dark:bg-[#19221D]/95 border border-[#E7DEC9] dark:border-[#2C3A32] shadow-md hover:scale-105 transition inline-flex items-center gap-2 text-xs font-bold text-[#222B24] dark:text-[#F4EFE6] cursor-pointer ${
            isExpanded
              ? 'top-[calc(0.75rem+env(safe-area-inset-top,0px))] right-[calc(0.75rem+env(safe-area-inset-right,0px))]'
              : 'top-3 right-3'
          }`}
        >
          {isExpanded ? (
            <>
              <Minimize2 className="w-4 h-4 text-[#C7791C]" />
              <span>{pickL(lang, 'Collapse', 'Свернуть', '退出全屏')}</span>
            </>
          ) : (
            <>
              <Maximize2 className="w-4 h-4 text-[#2D6A4F] dark:text-[#66BA93]" />
              <span className="hidden sm:inline">
                {pickL(lang, 'Expand Map', 'На весь экран', '全屏')}
              </span>
            </>
          )}
        </button>

        {/* TV Fullscreen Spotlight Card for Selected Pin */}
        {isExpanded && selectedPlace && (
          <div className="absolute top-[calc(3.5rem+env(safe-area-inset-top,0px))] sm:top-[calc(0.75rem+env(safe-area-inset-top,0px))] left-[calc(0.75rem+env(safe-area-inset-left,0px))] right-[calc(0.75rem+env(safe-area-inset-right,0px))] sm:right-auto z-[400] sm:max-w-sm rounded-2xl bg-[#FFFDF8]/95 dark:bg-[#19221D]/95 border border-[#E7DEC9] dark:border-[#2C3A32] shadow-xl p-3.5 sm:p-4 space-y-1.5">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[11px] font-bold uppercase tracking-wider text-[#C7791C] dark:text-[#E7AD56]">
                {selectedPlace.region} · {selectedPlace.total}×
              </span>
              <button
                type="button"
                onClick={() => {
                  playTapSound();
                  speakRussian(selectedPlace.ru, {
                    rate: settings.ttsRate,
                    voiceName: settings.ttsVoiceName,
                  });
                }}
                className="p-1.5 rounded-lg bg-[#E9F5EE] dark:bg-[#142A20] text-[#2D6A4F] dark:text-[#66BA93] cursor-pointer"
              >
                <Volume2 className="w-4 h-4" />
              </button>
            </div>
            <div className="font-serif text-xl sm:text-2xl font-bold text-[#2D6A4F] dark:text-[#66BA93]">
              {selectedPlace.ruStressed}
            </div>
            <div className="text-xs font-medium text-[#6B766C] dark:text-[#98A69C]">
              {selectedPlace.en} · {selectedPlace.zh}
            </div>
            <p className="text-xs text-[#3F4A41] dark:text-[#D1DACF] leading-snug">
              {pickL(lang, selectedPlace.descEn, selectedPlace.descRu, selectedPlace.descZh)}
            </p>
          </div>
        )}
      </div>

      {/* Interactive Gazetteer Directory of All Biblical Places */}
      <section className="surface-card p-4 sm:p-5 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Compass className="w-4 h-4 text-[#2D6A4F] dark:text-[#66BA93]" />
            <h3 className="text-xs sm:text-sm font-bold text-[#222B24] dark:text-[#F4EFE6]">
              {pickL(
                lang,
                `Complete Biblical Gazetteer (${filteredPlaces.length} of ${data.places.length} places)`,
                `Полный библейский указатель мест (${filteredPlaces.length} из ${data.places.length})`,
                `圣经地理全录（显示 ${filteredPlaces.length} / 共 ${data.places.length} 处）`
              )}
            </h3>
          </div>
          <span className="text-[11px] text-[#6B766C] dark:text-[#98A69C]">
            {pickL(
              lang,
              'Tap any place to fly directly on the map',
              'Нажмите на любое место, чтобы перейти к нему на карте',
              '点击任意地点即可在地图上定位'
            )}
          </span>
        </div>

        <div className="max-h-44 overflow-y-auto pr-1 flex flex-wrap gap-1.5">
          {filteredPlaces.map((p) => {
            const isSel = selectedPlace?.id === p.id;
            const label = lang === 'ru' ? p.ruStressed : lang === 'zh' ? p.zh : p.en;
            return (
              <button
                key={p.id}
                type="button"
                onClick={() => {
                  playTapSound();
                  updateSettings({
                    mapSelectedPlaceId: p.id,
                    mapVerseScope: 'all',
                    mapSelectedBook: 0,
                  });
                  setShowAllRefsDrawer(false);
                  mapRef.current?.flyTo([p.lat, p.lng], 7, {duration: 0.65});
                }}
                className={`px-2.5 py-1.5 rounded-xl text-xs font-medium transition inline-flex items-center gap-1.5 cursor-pointer border ${
                  isSel
                    ? 'bg-[#2D6A4F] text-white border-[#2D6A4F] shadow-xs font-semibold'
                    : 'bg-[#FCF9F2] dark:bg-[#141A17] text-[#222B24] dark:text-[#E5ECE7] border-[#E7DEC9] dark:border-[#2C3A32] hover:border-[#2D6A4F] dark:hover:border-[#66BA93]'
                }`}
              >
                <span>{label}</span>
                <span
                  className={`text-[10px] font-mono ${
                    isSel ? 'text-white/85' : 'text-[#6B766C] dark:text-[#98A69C]'
                  }`}
                >
                  {p.total}×
                </span>
              </button>
            );
          })}
        </div>
      </section>

      {/* Full-Width Place Dossier & Spacious Key Verses Section Below the Map */}
      {selectedPlace && (
        <section className="surface-card p-5 sm:p-6 space-y-5">
          {/* Place Header + Corpus Breakdown */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
            <div className="lg:col-span-7 space-y-2.5">
              <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-[#C7791C] dark:text-[#E7AD56]">
                <MapPin className="w-4 h-4" />
                <span>{selectedPlace.region}</span>
              </div>
              <div className="flex flex-wrap items-center gap-3">
                <h2 className="font-serif text-2xl sm:text-3xl font-bold text-[#2D6A4F] dark:text-[#66BA93]">
                  {selectedPlace.ruStressed}
                </h2>
                <button
                  type="button"
                  onClick={() => {
                    playTapSound();
                    speakRussian(selectedPlace.ru, {
                      rate: settings.ttsRate,
                      voiceName: settings.ttsVoiceName,
                    });
                  }}
                  className="btn-secondary text-xs py-1.5 px-3"
                >
                  <Volume2 className="w-4 h-4 text-[#2D6A4F] dark:text-[#66BA93]" />
                  <span>{pickL(lang, 'Pronounce', 'Произнести', '发音')}</span>
                </button>
              </div>
              <p className="text-xs font-medium text-[#6B766C] dark:text-[#98A69C]">
                {selectedPlace.en} · {selectedPlace.zh}
              </p>
              <p className="text-sm text-[#3F4A41] dark:text-[#D1DACF] leading-relaxed">
                {pickL(lang, selectedPlace.descEn, selectedPlace.descRu, selectedPlace.descZh)}
              </p>
            </div>

            <div className="lg:col-span-5 space-y-3">
              {/* Auto-Scanned Corpus Mentions Bar */}
              <div className="p-3.5 rounded-2xl bg-[#FCF9F2] dark:bg-[#141A17] border border-[#E7DEC9] dark:border-[#2C3A32] space-y-2">
                <div className="flex items-center justify-between text-xs font-semibold">
                  <span>
                    {pickL(lang, 'Bible Mentions (66 Books)', 'Упоминания в Библии', '圣经提及次数')}
                  </span>
                  <span className="font-mono text-sm font-bold text-[#2D6A4F] dark:text-[#66BA93]">
                    {selectedPlace.total}×
                  </span>
                </div>
                <div className="h-2.5 rounded-full bg-[#EAE1CE] dark:bg-[#25302A] overflow-hidden flex">
                  <div
                    className="bg-[#2D6A4F]"
                    style={{
                      width: `${Math.round((selectedPlace.ot / Math.max(1, selectedPlace.total)) * 100)}%`,
                    }}
                  />
                  <div
                    className="bg-[#7C3AED]"
                    style={{
                      width: `${Math.round((selectedPlace.nt / Math.max(1, selectedPlace.total)) * 100)}%`,
                    }}
                  />
                </div>
                <div className="flex items-center justify-between text-xs text-[#6B766C] dark:text-[#98A69C]">
                  <span>
                    {pickL(lang, 'OT', 'ВЗ', '旧约')}: <strong>{selectedPlace.ot}</strong>
                  </span>
                  <span>
                    {pickL(lang, 'NT', 'НЗ', '新约')}: <strong>{selectedPlace.nt}</strong>
                  </span>
                </div>
              </div>

              {/* Clickable Top Books (filter verses by book + 1-click jump to exact verse) */}
              {selectedPlace.topBooks.length > 0 && (
                <div className="flex flex-wrap gap-1.5">
                  {selectedBookFilter !== null && (
                    <button
                      type="button"
                      onClick={() => {
                        playTapSound();
                        updateSettings({mapSelectedBook: 0});
                      }}
                      className="px-2.5 py-1 rounded-xl text-xs font-bold bg-[#2D6A4F] text-white cursor-pointer"
                    >
                      {pickL(lang, 'All Books', 'Все книги', '全部书卷')}
                    </button>
                  )}
                  {selectedPlace.topBooks.map((tb) => {
                    const bm = BOOK_MAP.get(tb.b);
                    const isActive = selectedBookFilter === tb.b;
                    return (
                      <div
                        key={tb.b}
                        className={`inline-flex items-center rounded-xl text-xs font-medium border transition overflow-hidden ${
                          isActive
                            ? 'bg-[#2D6A4F] text-white border-[#2D6A4F]'
                            : 'bg-[#F3ECD9]/80 dark:bg-[#202B25] border-transparent hover:border-[#2D6A4F]'
                        }`}
                      >
                        <button
                          type="button"
                          onClick={() => {
                            playTapSound();
                            updateSettings({
                              mapSelectedBook: selectedBookFilter === tb.b ? 0 : tb.b,
                            });
                          }}
                          className="px-2.5 py-1 cursor-pointer"
                        >
                          {(lang === 'ru' ? bm?.nameRu : lang === 'zh' ? bm?.nameZh : bm?.nameEn) ?? `Book ${tb.b}`} ·{' '}
                          <strong>{tb.cnt}</strong>
                        </button>
                        {tb.c && tb.v && (
                          <button
                            type="button"
                            onClick={() => {
                              playTapSound();
                              jumpToBibleChapter(tb.b, tb.c!, tb.v!);
                            }}
                            title={pickL(
                              lang,
                              `Open ${tb.c}:${tb.v}`,
                              `Открыть ${tb.c}:${tb.v}`,
                              `打开 ${tb.c}:${tb.v}`
                            )}
                            className={`px-1.5 py-1 border-l cursor-pointer ${
                              isActive
                                ? 'border-white/25 hover:bg-white/15'
                                : 'border-[#E0D5BE] dark:border-[#2E3C34] hover:bg-[#E7DEC9] dark:hover:bg-[#2A3830]'
                            }`}
                          >
                            <ExternalLink className="w-3 h-3" />
                          </button>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>

          {/* Spacious Multi-Column Key Verses Grid */}
          <div className="pt-4 border-t border-[#E7DEC9] dark:border-[#2C3A32] space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-sm font-bold text-[#2D6A4F] dark:text-[#66BA93]">
                <BookOpen className="w-4 h-4" />
                <span>
                  {pickL(
                    lang,
                    `Key Verses Featuring ${selectedPlace.en}`,
                    `Стихи Писания о месте: ${selectedPlace.ruStressed}`,
                    `相关经文：${selectedPlace.zh}`
                  )}
                </span>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <select
                  aria-label="Primary translation"
                  value={mapPrimaryTr}
                  onChange={(e) => {
                    playTapSound();
                    updateSettings({mapPrimaryTr: e.target.value});
                  }}
                  className="px-2.5 py-1 rounded-xl text-xs font-semibold border border-[#E7DEC9] dark:border-[#2C3A32] bg-[#FCF9F2] dark:bg-[#141A17] cursor-pointer"
                >
                  <option value="BTI">RU · BTI (ИПБ)</option>
                  <option value="SYNOD">RU · SYNOD (Синод.)</option>
                  <option value="NRT">RU · NRT (НРП)</option>
                  <option value="BSB">EN · BSB</option>
                  <option value="NIV">EN · NIV</option>
                  <option value="ESV">EN · ESV</option>
                  <option value="CUV">中文 · 和合本 (CUV)</option>
                  <option value="CNV">中文 · 新译本 (CNV)</option>
                </select>

                <select
                  aria-label="Secondary translation"
                  value={mapSecondaryTr}
                  onChange={(e) => {
                    playTapSound();
                    updateSettings({mapSecondaryTr: e.target.value});
                  }}
                  className="px-2.5 py-1 rounded-xl text-xs font-semibold border border-[#E7DEC9] dark:border-[#2C3A32] bg-[#FCF9F2] dark:bg-[#141A17] cursor-pointer"
                >
                  <option value="NONE">{pickL(lang, 'Single only', 'Без 2-го языка', '仅主译本')}</option>
                  <option value="BSB">EN · BSB</option>
                  <option value="NIV">EN · NIV</option>
                  <option value="ESV">EN · ESV</option>
                  <option value="CUV">中文 · 和合本 (CUV)</option>
                  <option value="CNV">中文 · 新译本 (CNV)</option>
                  <option value="BTI">RU · BTI (ИПБ)</option>
                  <option value="SYNOD">RU · SYNOD (Синод.)</option>
                  <option value="NRT">RU · NRT (НРП)</option>
                </select>

                <button
                  type="button"
                  onClick={() => {
                    playTapSound();
                    updateSettings({mapShowStress: !mapShowStress});
                  }}
                  title={pickL(lang, 'Toggle stress marks', 'Ударения', '重音符号')}
                  className={`px-2.5 py-1 rounded-xl text-xs font-bold border cursor-pointer transition ${
                    mapShowStress
                      ? 'bg-[#E9F5EE] dark:bg-[#142A20] border-[#2D6A4F] text-[#2D6A4F] dark:text-[#66BA93]'
                      : 'bg-[#FCF9F2] dark:bg-[#141A17] border-[#E7DEC9] dark:border-[#2C3A32] text-[#6B766C]'
                  }`}
                >
                  а́ / а
                </button>

                <button
                  type="button"
                  onClick={() => {
                    playTapSound();
                    updateSettings({
                      mapFontFamily: mapFontFamily === 'serif' ? 'sans' : 'serif',
                    });
                  }}
                  title={pickL(lang, 'Font style', 'Шрифт', '字体')}
                  className="px-2.5 py-1 rounded-xl text-xs font-semibold border border-[#E7DEC9] dark:border-[#2C3A32] bg-[#FCF9F2] dark:bg-[#141A17] text-[#3F4A41] dark:text-[#D1DACF] cursor-pointer hover:border-[#2D6A4F]"
                >
                  {mapFontFamily === 'serif' ? 'Aa Serif' : 'Aa Sans'}
                </button>

                <div className="inline-flex items-center rounded-xl border border-[#E7DEC9] dark:border-[#2C3A32] bg-[#FCF9F2] dark:bg-[#141A17] overflow-hidden text-xs">
                  <button
                    type="button"
                    disabled={mapFontSize <= 13}
                    onClick={() => {
                      playTapSound();
                      updateSettings({mapFontSize: Math.max(13, mapFontSize - 1)});
                    }}
                    title={pickL(lang, 'Smaller font', 'Уменьшить шрифт', '减小字号')}
                    className="px-2 py-1 font-bold hover:bg-[#EAE1CE]/70 dark:hover:bg-[#222C26] disabled:opacity-35 cursor-pointer"
                  >
                    A-
                  </button>
                  <span className="px-1.5 font-mono text-[11px] tabular-nums text-[#6B766C] dark:text-[#98A69C]">
                    {mapFontSize}
                  </span>
                  <button
                    type="button"
                    disabled={mapFontSize >= 22}
                    onClick={() => {
                      playTapSound();
                      updateSettings({mapFontSize: Math.min(22, mapFontSize + 1)});
                    }}
                    title={pickL(lang, 'Larger font', 'Увеличить шрифт', '增大字号')}
                    className="px-2 py-1 font-bold hover:bg-[#EAE1CE]/70 dark:hover:bg-[#222C26] disabled:opacity-35 cursor-pointer"
                  >
                    A+
                  </button>
                </div>

                <div className="flex items-center gap-1">
                  {(['all', 'ot', 'nt'] as const).map((sc) => (
                    <button
                      key={sc}
                      type="button"
                      onClick={() => updateSettings({mapVerseScope: sc})}
                      className={`px-2.5 py-1 rounded-xl text-xs font-bold uppercase cursor-pointer transition ${
                        verseScope === sc
                          ? 'bg-[#2D6A4F] text-white'
                          : 'bg-[#FCF9F2] dark:bg-[#141A17] border border-[#E7DEC9] dark:border-[#2C3A32] text-[#6B766C]'
                      }`}
                    >
                      {sc === 'all'
                        ? pickL(lang, 'All', 'Все', '全部')
                        : sc === 'ot'
                        ? pickL(lang, 'OT', 'ВЗ', '旧约')
                        : pickL(lang, 'NT', 'НЗ', '新约')}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {hydratedSamples.length > 0 ? (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3.5">
                {hydratedSamples.map((vs) => (
                  <article
                    key={`${vs.book}-${vs.chapter}-${vs.verse}`}
                    className="p-4 rounded-2xl bg-[#FCF9F2] dark:bg-[#141A17] border border-[#E7DEC9] dark:border-[#2C3A32] flex flex-col justify-between gap-2.5"
                  >
                    <div className="space-y-2">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-mono font-bold text-[#C7791C] dark:text-[#E7AD56]">
                          {vs.refLabel}
                        </span>
                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => {
                              playTapSound();
                              speakRussian(vs.ru, {
                                rate: settings.ttsRate,
                                voiceName: settings.ttsVoiceName,
                              });
                            }}
                            aria-label="Speak verse"
                            className="p-1.5 rounded-lg hover:bg-[#EAE1CE] dark:hover:bg-[#222C26] text-[#2D6A4F] dark:text-[#66BA93] cursor-pointer"
                          >
                            <Volume2 className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              playTapSound();
                              jumpToBibleChapter(vs.book, vs.chapter, vs.verse);
                            }}
                            aria-label="Open in Bible Reader"
                            className="p-1.5 rounded-lg hover:bg-[#EAE1CE] dark:hover:bg-[#222C26] text-[#2D6A4F] dark:text-[#66BA93] cursor-pointer"
                          >
                            <ExternalLink className="w-4 h-4" />
                          </button>
                        </div>
                      </div>
                      <p
                        className={`${
                          mapPrimaryTr === 'CUV' || mapPrimaryTr === 'CNV'
                            ? mapFontFamily === 'serif'
                              ? 'font-[var(--font-cjk)]'
                              : 'font-sans'
                            : mapFontFamily === 'serif'
                              ? 'font-serif'
                              : 'font-sans'
                        } text-[#222B24] dark:text-[#F4EFE6] leading-relaxed`}
                        style={{fontSize: `${mapFontSize}px`}}
                      >
                        «{vs.ru}»
                      </p>
                    </div>
                    {vs.en && (
                      <p
                        className={`${
                          mapSecondaryTr === 'CUV' || mapSecondaryTr === 'CNV'
                            ? 'font-[var(--font-cjk)]'
                            : mapFontFamily === 'serif'
                              ? 'font-serif italic'
                              : 'font-sans'
                        } text-[#6B766C] dark:text-[#98A69C] pt-1 border-t border-[#EFE7D4] dark:border-[#222C26] leading-relaxed`}
                        style={{fontSize: `${Math.max(12, mapFontSize - 2)}px`}}
                      >
                        {vs.en}
                      </p>
                    )}
                  </article>
                ))}
              </div>
            ) : (
              <p className="text-xs text-[#6B766C] dark:text-[#98A69C] py-2">
                {pickL(
                  lang,
                  'No verses in this testament filter — switch to All.',
                  'В выбранном завете примеров нет — переключитесь на «Все».',
                  '当前筛选下暂无经文 — 请切换到“全部”。'
                )}
              </p>
            )}
            {allReferencePills.length > hydratedSamples.length && (
              <div className="pt-2 space-y-2.5">
                <button
                  type="button"
                  onClick={() => {
                    playTapSound();
                    setShowAllRefsDrawer((v) => !v);
                  }}
                  className="btn-secondary text-xs py-1.5 px-3"
                >
                  <span>
                    {showAllRefsDrawer
                      ? pickL(
                          lang,
                          `Hide all ${allReferencePills.length} references`,
                          `Скрыть все ссылки (${allReferencePills.length})`,
                          `收起全部 ${allReferencePills.length} 处经文引用`
                        )
                      : pickL(
                          lang,
                          `Show all ${allReferencePills.length} exact verse links`,
                          `Показать все ${allReferencePills.length} ссылок для перехода`,
                          `显示全部 ${allReferencePills.length} 处可点击经文坐标`
                        )}
                  </span>
                </button>

                {showAllRefsDrawer && (
                  <div className="flex flex-wrap gap-1.5 max-h-60 overflow-y-auto p-3 rounded-2xl bg-[#FCF9F2] dark:bg-[#141A17] border border-[#E7DEC9] dark:border-[#2C3A32]">
                    {allReferencePills.map((refItem) => (
                      <button
                        key={`${refItem.book}-${refItem.chapter}-${refItem.verse}`}
                        type="button"
                        onClick={() => {
                          playTapSound();
                          jumpToBibleChapter(refItem.book, refItem.chapter, refItem.verse);
                        }}
                        className="px-2 py-1 rounded-lg text-[11px] font-mono font-semibold bg-[#FFFDF8] dark:bg-[#1C2620] border border-[#E7DEC9] dark:border-[#2C3A32] hover:border-[#2D6A4F] text-[#2D6A4F] dark:text-[#66BA93] cursor-pointer"
                      >
                        {refItem.label}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>
        </section>
      )}
    </div>
  );
};
