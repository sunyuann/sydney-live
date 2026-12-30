"use client";

import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import dynamic from "next/dynamic";
import type { Map as MapLibreMap } from "maplibre-gl";
import { SydneyMap } from "@/components/SydneyMap";
import { AtmosphericShell } from "@/components/AtmosphericShell";
import { LoadingScreen } from "@/components/loading/LoadingScreen";
import { TransitDeck } from "@/components/transit/TransitDeck";
import { VehicleTooltip } from "@/components/transit/VehicleTooltip";
import { InspectorCard } from "@/components/hud/InspectorCard";
import { CatchPanel } from "@/components/spots/CatchPanel";
import { SpotsMapLayer } from "@/components/spots/SpotsMapLayer";
import { FlightsDeck } from "@/components/flights/FlightsDeck";
import { FlightTooltip } from "@/components/flights/FlightTooltip";
import { ViewToggle } from "@/components/hud/ViewToggle";
import { FocusViewSwitcher } from "@/components/hud/FocusViewSwitcher";
import { LayerDock } from "@/components/hud/LayerDock";
import { CameraBar } from "@/components/hud/CameraBar";
import { SkyPanel } from "@/components/sky/SkyPanel";
import { SkyScrubber } from "@/components/sky/SkyScrubber";
import { TimelapseChip } from "@/components/hud/TimelapseChip";
import { CoastPanel } from "@/components/coast/CoastPanel";
import { RoadsPanel } from "@/components/roads/RoadsPanel";
import { CityServicesPanel } from "@/components/city/CityServicesPanel";
import { VesselCard } from "@/components/vessels/VesselCard";
import { FollowPill } from "@/components/hud/FollowPill";
import { MapLegend } from "@/components/hud/MapLegend";
import { FocusOverlayDeck } from "@/components/overlays/FocusOverlayDeck";
import { HubBoard } from "@/components/transit/HubBoard";
import type { UvSnapshot } from "@/lib/uv/getUv";
import type { TideSnapshot } from "@/lib/tides/getTides";
import type { SharkSnapshot } from "@/lib/sharks/getSharks";
import type { RadarSnapshot } from "@/lib/radar/select";
import type { DepartureBoard } from "@/lib/transit/departures";
import type { TransitHub } from "@/lib/hubs";
import { delaySummary } from "@/lib/transit/delays";
import { CAMERA_PRESETS, cameraPresetById, type CameraPreset } from "@/lib/cameraPresets";
import {
  DEFAULT_LAYER_VISIBILITY,
  type LayerVisibility,
} from "@/components/hud/LayerPanel";
import { useTransitFeed } from "@/hooks/useTransitFeed";
import { useWeatherFeed } from "@/hooks/useWeatherFeed";
import { useSunsetFeed } from "@/hooks/useSunsetFeed";
import { useSpotsFeed } from "@/hooks/useSpotsFeed";
import { useFlightsFeed } from "@/hooks/useFlightsFeed";
import { useMarineFeed } from "@/hooks/useMarineFeed";
import { useSceneCaps } from "@/hooks/useSceneCaps";
import { useJsonFeed } from "@/hooks/useJsonFeed";
import { readFocusParam, type FocusView } from "@/lib/focusView";
import type { SkyForecast } from "@/lib/sky";
import type { TrafficCamera, TrafficHazard, TrafficSnapshot } from "@/lib/traffic/types";
import type { BeachSite, BeachSnapshot } from "@/lib/beaches/types";
import type { VesselSnapshot, HarbourVessel } from "@/lib/vessels";
import { dedupeAgainstFerries } from "@/lib/vessels";
import type { AlertsSnapshot } from "@/lib/alerts/normalize";
import type { ParkRideSnapshot } from "@/lib/parkride/normalize";
import type { AirSnapshot } from "@/lib/air/normalize";
import type { RfsIncident, RfsSnapshot } from "@/lib/rfs/normalize";
import type { GridSnapshot } from "@/lib/grid/types";
import type { StationsSnapshot } from "@/lib/stations/getStations";
import type { StationObservation } from "@/lib/stations/parse";
import { StationTooltip } from "@/components/sky/StationTooltip";
import {
  DEFAULT_MODE_VISIBILITY,
  type ModeVisibility,
  type TransitMode,
} from "@/lib/transit/types";
import type { GlideVehicle } from "@/lib/transit/interpolate";
import type { Aircraft } from "@/lib/flights";
import {
  DEFAULT_TIME_PREVIEW,
  previewDate,
  sydneyDateAtMinutesExact,
  sydneyMinutesNow,
  type TimePreviewState,
} from "@/lib/timePreview";
import { formatSimulatedStamp } from "@/lib/sky/scrubber";
import {
  TIMELAPSE_MOOD_MS,
  TIMELAPSE_UI_MS,
  advanceTimelapse,
  nextTimelapseSpeed,
  timelapseAutoPlayAllowed,
  type TimelapseSpeed,
} from "@/lib/sky/timelapse";
import {
  currentViewHref,
  readViewUrlSnapshot,
  replaceViewUrl,
} from "@/lib/viewUrl";
import {
  goldenTelemetryLabel,
  resolveSunsetWindow,
  sunsetSpotsInWindow,
} from "@/lib/sunset/goldenStatus";
import { setCorridorLinesVisible } from "@/lib/cesium/corridorVisibility";
import { refreshCityMood, setMoodPreviewAt } from "@/lib/cityMood";
import { setWeatherMoodEnabled } from "@/lib/sceneFlags";
import {
  followTargetFromFlight,
  followTargetFromShip,
  followTargetFromVehicle,
  isFollowStale,
  matchFollowVehicle,
  nextFollowMisses,
  resolveFollowFix,
  sameFollowTarget,
  shouldCancelFollow,
  type FollowTarget,
} from "@/lib/followCamera";
import { inferYssyRunways } from "@/lib/flights/runways";
import {
  latestRadarIndex,
  nextRadarIndex,
  radarAutoPlayAllowed,
  RADAR_PLAY_MS,
} from "@/lib/radar/playback";
import {
  AMBIENT_DWELL_MS,
  AMBIENT_HINT,
  AMBIENT_HINT_MS,
  ambientChromeHidden,
  ambientDriftAllowed,
  nextAmbientPreset,
} from "@/lib/ambient";
import { displayRouteName } from "@/lib/transit/labels";
import {
  createDoubleActivate,
  zoomPose2d,
  type ZoomTarget,
} from "@/lib/cameraZoom";
import { resolveCatchTarget } from "@/lib/spots/catchEvent";
import {
  DEFAULT_CATCH_ORIGIN,
  geolocationErrorKind,
  originFromGeolocation,
  type CatchOrigin,
} from "@/lib/spots/origin";
import { formatScoreBadge, gradeFromScore } from "@/lib/sky/grade";
import { prefersReducedMotion } from "@/lib/motion/interpolate";
import { motionStore } from "@/lib/motion/store";
import { usePageVisibility } from "@/hooks/usePageVisibility";
import { useBootGate } from "@/hooks/useBootGate";

const CesiumSydney = dynamic(
  () => import("@/components/cesium/CesiumSydney").then((m) => m.CesiumSydney),
  { ssr: false },
);

function subscribeNoop() {
  return () => {};
}

function readViewParam(): "2d" | "3d" | null {
  return readViewUrlSnapshot().mapMode;
}

function readUrlCam(): string | null {
  return readViewUrlSnapshot().cam;
}

function readUrlKiosk(): boolean {
  return readViewUrlSnapshot().kiosk;
}

function readUrlKey(): boolean {
  return readViewUrlSnapshot().keyOpen;
}

function vehicleFeedLabel(
  vehicle: GlideVehicle | null,
  feed: {
    keyed: boolean;
    feedMode: "demo" | "live" | "mixed";
    sources: { id: string; status: string; error?: string }[];
  },
): string {
  if (!vehicle) return feed.keyed ? "Live TfNSW" : "Demo";
  if (!feed.keyed || feed.feedMode === "demo") return "Demo";
  const sourceId = vehicle.id.includes(":")
    ? vehicle.id.slice(0, vehicle.id.indexOf(":"))
    : "";
  const source = feed.sources.find((item) => item.id === sourceId);
  if (!source) return "Live TfNSW";
  if (source.status === "ok") return "Live TfNSW";
  if (
    source.status === "degraded" &&
    /holding|stale|cache|429/i.test(source.error ?? "")
  ) {
    return "Cached TfNSW";
  }
  if (source.status === "degraded") return "Live TfNSW";
  if (source.status === "error") return "Feed delayed";
  return "Live TfNSW";
}

function layersToModes(layers: LayerVisibility): ModeVisibility {
  return {
    ...DEFAULT_MODE_VISIBILITY,
    train: layers.trains,
    nsw_train: layers.nswTrains,
    metro: layers.metro,
    bus: layers.buses,
    ferry: layers.ferries,
    light_rail: layers.lightRail,
  };
}

/**
 * Stage 6 — whole-of-Sydney live window: 3D photoreal + 2D fallback,
 * weather/sun, all transit modes, flights, marine, Catch spots.
 */
export function HomeClient() {
  const caps = useSceneCaps();
  const urlView = useSyncExternalStore(subscribeNoop, readViewParam, () => null);
  const [manualView, setManualView] = useState<"2d" | "3d" | null>(null);
  const [viewHint, setViewHint] = useState<string | null>(null);
  const [cesiumFailed, setCesiumFailed] = useState<string | null>(null);
  const view: "2d" | "3d" =
    cesiumFailed
      ? "2d"
      : (manualView ??
        urlView ??
        (caps.cesiumIonToken ? "3d" : "2d"));
  const [map, setMap] = useState<MapLibreMap | null>(null);
  const [sceneReady, setSceneReady] = useState(false);
  const onMapReady = useCallback((next: MapLibreMap | null) => {
    setMap(next);
    setSceneReady(Boolean(next));
  }, []);
  const onCesiumReady = useCallback(() => {
    setSceneReady(true);
  }, []);
  const [layers, setLayers] = useState<LayerVisibility>(DEFAULT_LAYER_VISIBILITY);
  const [sunsetManual, setSunsetManual] = useState(false);
  const [clockMs, setClockMs] = useState(() => Date.now());
  const [timePreview, setTimePreview] =
    useState<TimePreviewState>(DEFAULT_TIME_PREVIEW);
  const [skyPlaying, setSkyPlaying] = useState(false);
  const [skyLoop, setSkyLoop] = useState(false);
  const [skySpeed, setSkySpeed] = useState<TimelapseSpeed>(1);
  const [skyScrubberOpen, setSkyScrubberOpen] = useState(false);
  const urlCam = useSyncExternalStore(subscribeNoop, readUrlCam, () => null);
  const urlKiosk = useSyncExternalStore(subscribeNoop, readUrlKiosk, () => false);
  const urlKey = useSyncExternalStore(subscribeNoop, readUrlKey, () => false);
  const [keyOverride, setKeyOverride] = useState<boolean | null>(null);
  const keyOpen = keyOverride ?? urlKey;
  const skyMinutesRef = useRef(DEFAULT_TIME_PREVIEW.minutes);
  const skyLoopRef = useRef(false);
  const skySpeedRef = useRef<TimelapseSpeed>(1);
  const [hover, setHover] = useState<{
    vehicle: GlideVehicle | null;
    x: number;
    y: number;
  }>({ vehicle: null, x: 0, y: 0 });
  const [flightHover, setFlightHover] = useState<{
    aircraft: Aircraft | null;
    x: number;
    y: number;
  }>({ aircraft: null, x: 0, y: 0 });
  const [selectedVehicle, setSelectedVehicle] = useState<GlideVehicle | null>(
    null,
  );
  const [selectedFlight, setSelectedFlight] = useState<Aircraft | null>(null);
  const [manualCamId, setManualCamId] = useState<string | null>(null);
  const cameraPreset: CameraPreset | null =
    cameraPresetById(manualCamId ?? urlCam ?? "harbour") ??
    CAMERA_PRESETS[0] ??
    null;
  const urlFocus = useSyncExternalStore(subscribeNoop, readFocusParam, () => null);
  const [manualFocus, setManualFocus] = useState<FocusView | null>(null);
  const focusView: FocusView = manualFocus ?? urlFocus ?? "live";
  const setFocusView = (next: FocusView) => {
    setManualFocus(next);
    setSelectedHub(null);
    setCatchOpen(false);
    if (next !== "sky" && !skyScrubberOpen) setSkyPlaying(false);
  };
  const [selectedShip, setSelectedShip] = useState<HarbourVessel | null>(null);
  const [selectedCamera, setSelectedCamera] = useState<TrafficCamera | null>(null);
  const [selectedHazard, setSelectedHazard] = useState<TrafficHazard | null>(null);
  const [selectedBeach, setSelectedBeach] = useState<BeachSite | null>(null);
  const [stationHover, setStationHover] = useState<{
    station: StationObservation | null;
    x: number;
    y: number;
  }>({ station: null, x: 0, y: 0 });
  const [coastShips, setCoastShips] = useState(true);
  const [radarOn, setRadarOn] = useState(false);
  const [radarFrameIndex, setRadarFrameIndex] = useState(-1);
  const [radarPlaying, setRadarPlaying] = useState(false);
  const [cityHubs, setCityHubs] = useState(false);
  const [selectedHub, setSelectedHub] = useState<TransitHub | null>(null);
  const [selectedIncident, setSelectedIncident] = useState<RfsIncident | null>(null);
  const [zoomRequest, setZoomRequest] = useState<{
    nonce: number;
    target: ZoomTarget;
  } | null>(null);
  const zoomNonce = useRef(0);
  const doubleActivate = useRef(createDoubleActivate()).current;
  const [catchOrigin, setCatchOrigin] = useState<CatchOrigin>(DEFAULT_CATCH_ORIGIN);
  const [originNote, setOriginNote] = useState<string | null>(null);
  const [locating, setLocating] = useState(false);
  const [catchOpen, setCatchOpen] = useState(false);
  const [prefetchReady, setPrefetchReady] = useState(false);
  const [followTarget, setFollowTarget] = useState<FollowTarget | null>(null);
  const followMisses = useRef(0);
  const [ambientOverride, setAmbientOverride] = useState<boolean | null>(null);
  const ambient = ambientOverride ?? urlKiosk;
  const [ambientIdle, setAmbientIdle] = useState(false);
  const [ambientHint, setAmbientHint] = useState(false);
  const [ambientPaused, setAmbientPaused] = useState(false);
  const lastInteractAt = useRef(0);
  const pageVisible = usePageVisibility();

  const feed = useTransitFeed(true);
  const weatherFeed = useWeatherFeed(true);
  const sunsetFeed = useSunsetFeed(true);
  const flightsFeed = useFlightsFeed(
    layers.flights ||
      followTarget?.kind === "flight" ||
      cameraPreset?.id === "airport" ||
      focusView === "sky",
  );
  const marineFeed = useMarineFeed(true);
  const skyFeed = useJsonFeed<SkyForecast>(
    "/api/sky",
    true,
    8 * 60_000,
  );
  const uvFeed = useJsonFeed<UvSnapshot>(
    "/api/uv",
    focusView === "sky" || focusView === "coast" || prefetchReady,
    10 * 60_000,
  );
  const tideFeed = useJsonFeed<TideSnapshot>(
    "/api/tides",
    focusView === "coast" || prefetchReady,
    30 * 60_000,
  );
  const sharkFeed = useJsonFeed<SharkSnapshot>(
    "/api/sharks",
    focusView === "coast" || prefetchReady,
    15 * 60_000,
  );
  const radarFeed = useJsonFeed<RadarSnapshot>(
    "/api/radar",
    (focusView === "sky" && radarOn) || prefetchReady,
    5 * 60_000,
  );
  const departureFeed = useJsonFeed<DepartureBoard>(
    selectedHub ? `/api/transit/departures?hub=${selectedHub.id}` : "/api/transit/departures?hub=central",
    Boolean(selectedHub),
    20_000,
  );
  const trafficFeed = useJsonFeed<TrafficSnapshot>(
    "/api/traffic",
    focusView === "roads" || prefetchReady,
    90_000,
  );
  const beachFeed = useJsonFeed<BeachSnapshot>(
    "/api/beaches",
    focusView === "coast" || prefetchReady,
    10 * 60_000,
  );
  const vesselFeed = useJsonFeed<VesselSnapshot>(
    "/api/vessels",
    focusView === "coast" || layers.ships || followTarget?.kind === "ship",
    8_000,
  );
  const alertsFeed = useJsonFeed<AlertsSnapshot>(
    "/api/alerts",
    focusView === "city" || prefetchReady,
    45_000,
  );
  const parkFeed = useJsonFeed<ParkRideSnapshot>(
    "/api/parkride",
    focusView === "city" || prefetchReady,
    90_000,
  );
  const airFeed = useJsonFeed<AirSnapshot>(
    "/api/air",
    focusView === "city" || prefetchReady,
    15 * 60_000,
  );
  const rfsFeed = useJsonFeed<RfsSnapshot>(
    "/api/rfs",
    focusView === "city" || prefetchReady,
    2 * 60_000,
  );
  const gridFeed = useJsonFeed<GridSnapshot>(
    "/api/grid",
    focusView === "city" || prefetchReady,
    5 * 60_000,
  );
  const stationsFeed = useJsonFeed<StationsSnapshot>(
    "/api/stations",
    focusView === "sky" || prefetchReady,
    10 * 60_000,
  );
  const catchTarget = resolveCatchTarget({
    focusView,
    at: new Date(clockMs),
    sky: skyFeed.data,
    sunsetGoldenAt: sunsetFeed.sunset?.goldenHourAt ?? null,
    sunsetAt: sunsetFeed.sunset?.sunsetAt ?? null,
  });
  const skyEvent = catchTarget.kind;
  const spotsFeed = useSpotsFeed({
    enabled: true,
    msToGoldenHour: catchTarget.msToGoldenHour,
    msToSunset: catchTarget.msToEvent,
    networkHealth: feed.networkHealth,
    origin: catchOrigin,
    eventKind: catchTarget.kind,
    eventAt: catchTarget.eventAt,
    eventTomorrow: catchTarget.tomorrow,
  });

  const visibility = useMemo(() => layersToModes(layers), [layers]);
  setCorridorLinesVisible(layers.lines);
  const showCesium =
    view === "3d" && Boolean(caps.cesiumIonToken) && !cesiumFailed;

  const bootFeeds = {
    capsSettled: !caps.loading,
    weatherReady: !weatherFeed.loading,
    transitReady: !feed.loading,
    sunsetReady: !sunsetFeed.loading,
    skyReady: !skyFeed.loading,
    marineReady: !marineFeed.loading,
    flightsReady: !layers.flights || !flightsFeed.loading,
  };
  const boot = useBootGate({
    ...bootFeeds,
    sceneReady: sceneReady && !caps.loading,
  });

  useEffect(() => {
    setWeatherMoodEnabled(layers.weatherMood);
    refreshCityMood();
  }, [layers.weatherMood]);

  useEffect(() => {
    const id = window.setInterval(() => setClockMs(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, []);

  useEffect(() => {
    const id = window.setTimeout(() => setPrefetchReady(true), 2200);
    return () => window.clearTimeout(id);
  }, []);

  const displayAt = useMemo(
    () => previewDate(timePreview, new Date(clockMs)),
    [timePreview, clockMs],
  );

  useEffect(() => {
    if (timePreview.mode === "live") {
      setMoodPreviewAt(null);
      return;
    }
    skyMinutesRef.current = timePreview.minutes;
    setMoodPreviewAt(previewDate(timePreview));
  }, [timePreview]);

  useEffect(() => {
    skyLoopRef.current = skyLoop;
    skySpeedRef.current = skySpeed;
  }, [skyLoop, skySpeed]);

  useEffect(() => {
    replaceViewUrl({
      focus: focusView,
      mapMode: manualView,
      cam: cameraPreset?.id ?? null,
      kiosk: ambient,
      keyOpen,
    });
  }, [focusView, manualView, cameraPreset, ambient, keyOpen]);

  const backToLive = useCallback(() => {
    setSkyPlaying(false);
    setTimePreview({ mode: "live", minutes: sydneyMinutesNow() });
  }, []);

  const scrubSky = useCallback((minutes: number) => {
    setSkyPlaying(false);
    skyMinutesRef.current = minutes;
    setTimePreview({ mode: "preview", minutes });
  }, []);

  useEffect(() => {
    if (
      !timelapseAutoPlayAllowed({
        playing: skyPlaying,
        hidden: !pageVisible,
        scrubberVisible: focusView === "sky" || skyScrubberOpen,
      })
    ) {
      return;
    }
    const startMinutes = skyMinutesRef.current;
    const startedAt = performance.now();
    let raf = 0;
    let lastUi = 0;
    let lastMood = 0;
    const tick = (now: number) => {
      const next = advanceTimelapse({
        startMinutes,
        elapsedMs: now - startedAt,
        speed: skySpeedRef.current,
        loop: skyLoopRef.current,
      });
      skyMinutesRef.current = next.minutes;
      if (now - lastMood >= TIMELAPSE_MOOD_MS) {
        lastMood = now;
        setMoodPreviewAt(sydneyDateAtMinutesExact(next.minutes));
      }
      if (now - lastUi >= TIMELAPSE_UI_MS) {
        lastUi = now;
        setTimePreview({ mode: "preview", minutes: next.minutes });
      }
      if (next.done) {
        setSkyPlaying(false);
        setTimePreview({ mode: "preview", minutes: 1439 });
        setMoodPreviewAt(sydneyDateAtMinutesExact(1439));
        return;
      }
      raf = window.requestAnimationFrame(tick);
    };
    raf = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(raf);
  }, [skyPlaying, skySpeed, focusView, skyScrubberOpen, pageVisible]);

  const sunsetWindow = resolveSunsetWindow(
    displayAt,
    sunsetFeed.sunset?.goldenHourAt,
    sunsetFeed.sunset?.sunsetAt,
  );
  const sunsetSpotsVisible = sunsetManual
    ? layers.sunsetSpots
    : sunsetSpotsInWindow(
        displayAt,
        sunsetWindow?.goldenHourAt,
        sunsetWindow?.sunsetAt,
      );
  const dockLayers = { ...layers, sunsetSpots: sunsetSpotsVisible };
  const goldenStatus = goldenTelemetryLabel(
    displayAt,
    sunsetWindow?.goldenHourAt,
    sunsetWindow?.sunsetAt,
  );
  const shipsVisible =
    (focusView === "coast" && coastShips) || (focusView === "live" && layers.ships);
  const harbourShips = useMemo(() => {
    const ferries = feed.vehicles
      .filter((v) => v.mode === "ferry")
      .map((v) => ({ lat: v.displayLat, lng: v.displayLng }));
    return dedupeAgainstFerries(vesselFeed.data?.vessels ?? [], ferries);
  }, [feed.vehicles, vesselFeed.data]);
  const skySpotsVisible =
    catchOpen ||
    Boolean(spotsFeed.selectedId) ||
    focusView === "sky" ||
    sunsetSpotsVisible;
  const scrubberVisible = focusView === "sky" || skyScrubberOpen;
  const hubsVisible =
    (focusView === "live" && layers.hubs) || (focusView === "city" && cityHubs);
  const delays = useMemo(() => delaySummary(feed.vehicles), [feed.vehicles]);
  const headerScore =
    focusView === "sky"
      ? skyEvent === "sunrise"
        ? (skyFeed.data?.sunrise.score ?? null)
        : (skyFeed.data?.sunset.score ?? sunsetFeed.sunset?.score ?? null)
      : (skyFeed.data?.sunset.score ?? sunsetFeed.sunset?.score ?? null);
  const headerGrade =
    headerScore == null
      ? null
      : focusView === "sky" && skyEvent === "sunrise"
        ? (skyFeed.data?.sunrise.grade ?? gradeFromScore(headerScore))
        : (skyFeed.data?.sunset.grade ??
          sunsetFeed.sunset?.grade ??
          gradeFromScore(headerScore));
  const headerEventName =
    focusView === "sky" && skyEvent === "sunrise" ? "Sunrise" : "Sunset";
  const headerScoreBadge = formatScoreBadge(
    headerEventName,
    headerScore,
    headerGrade,
  );
  const runwayInference = useMemo(
    () =>
      inferYssyRunways(
        flightsFeed.aircraft,
        weatherFeed.weather?.windDirDeg ?? null,
        weatherFeed.weather?.windKmh ?? null,
      ),
    [flightsFeed.aircraft, weatherFeed.weather],
  );
  const headerSkyLabel =
    focusView === "sky" && skyFeed.data
      ? `${skyFeed.data.nextEvent.tomorrow ? "Tomorrow's " : ""}${skyFeed.data.nextEvent.label.toLowerCase()}`
      : (goldenStatus?.text ?? null);

  const onToggleLayer = (key: keyof LayerVisibility) => {
    if (key === "sunsetSpots") {
      setSunsetManual(true);
      setLayers((prev) => ({
        ...prev,
        sunsetSpots: sunsetManual ? !prev.sunsetSpots : !sunsetSpotsVisible,
      }));
      return;
    }
    setLayers((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  useEffect(() => {
    if (!map || !cameraPreset || followTarget) return;
    // Keep a spot/vehicle Zoom to pose until the user picks a camera preset.
    if (zoomRequest) return;
    map.easeTo({
      center: cameraPreset.center,
      zoom: cameraPreset.zoom,
      pitch: cameraPreset.pitch,
      bearing: cameraPreset.bearing,
      duration: ambient ? 4200 : 1800,
      essential: true,
    });
  }, [map, cameraPreset, followTarget, ambient, zoomRequest]);

  const requestZoom = useCallback((target: ZoomTarget) => {
    zoomNonce.current += 1;
    setZoomRequest({ nonce: zoomNonce.current, target });
  }, [setZoomRequest]);

  useEffect(() => {
    if (!map || !zoomRequest || followTarget) return;
    const pose = zoomPose2d(zoomRequest.target);
    map.easeTo({
      center: [zoomRequest.target.lng, zoomRequest.target.lat],
      zoom: pose.zoom,
      pitch: pose.pitch,
      bearing: pose.bearing,
      duration: pose.duration,
      essential: true,
    });
  }, [map, zoomRequest, followTarget]);

  const requestUserLocation = useCallback(() => {
    if (typeof navigator === "undefined" || !navigator.geolocation) {
      const fallback = originFromGeolocation(null, "unavailable");
      setCatchOrigin(fallback.origin);
      setOriginNote(fallback.note);
      return;
    }
    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      (position) => {
        const next = originFromGeolocation({
          latitude: position.coords.latitude,
          longitude: position.coords.longitude,
        });
        setCatchOrigin(next.origin);
        setOriginNote(next.note);
        setLocating(false);
      },
      (error) => {
        const fallback = originFromGeolocation(
          null,
          geolocationErrorKind(error.code),
        );
        setCatchOrigin(fallback.origin);
        setOriginNote(fallback.note);
        setLocating(false);
      },
      { enableHighAccuracy: false, timeout: 8000, maximumAge: 60_000 },
    );
  }, [setCatchOrigin, setLocating, setOriginNote]);

  const onShowAllLayers = useCallback(() => {
    setSunsetManual(true);
    setLayers((prev) => ({
      ...prev,
      trains: true,
      nswTrains: true,
      metro: true,
      buses: true,
      ferries: true,
      lightRail: true,
      flights: true,
      sunsetSpots: true,
      lines: true,
    }));
  }, []);

  const dockCounts = useMemo(() => {
    const count = (mode: TransitMode) =>
      feed.vehicles.filter((v) => v.mode === mode).length;
    return {
      trains: count("train"),
      nswTrains: count("nsw_train"),
      metro: count("metro"),
      lightRail: count("light_rail"),
      ferries: count("ferry"),
      buses: count("bus"),
      flights: flightsFeed.aircraft.filter((a) => !a.onGround).length,
      sunset: spotsFeed.spots.length,
      lines: 0,
      ships: harbourShips.length,
    };
  }, [feed.vehicles, flightsFeed.aircraft, spotsFeed.spots.length, harbourShips.length]);

  const onHover = useCallback(
    (vehicle: GlideVehicle | null, x: number, y: number) => {
      setHover({ vehicle, x, y });
    },
    [],
  );

  const onFlightHover = useCallback(
    (aircraft: Aircraft | null, x: number, y: number) => {
      setFlightHover({ aircraft, x, y });
    },
    [],
  );

  const onStationHover = useCallback(
    (station: StationObservation | null, x: number, y: number) => {
      setStationHover({ station, x, y });
    },
    [setStationHover],
  );

  const skyStations =
    focusView === "sky" ? (stationsFeed.data?.stations ?? []) : [];

  const onViewChange = useCallback(
    (next: "2d" | "3d") => {
      if (next === "3d" && !caps.cesiumIonToken) {
        setManualView("2d");
        setViewHint(
          "Set NEXT_PUBLIC_CESIUM_ION_TOKEN to light up photoreal 3D. The 2D city stays live.",
        );
        return;
      }
      setViewHint(null);
      setCesiumFailed(null);
      if (followTarget && shouldCancelFollow({ reason: "view" })) {
        setFollowTarget(null);
      }
      setManualView(next);
    },
    [caps.cesiumIonToken, followTarget],
  );

  const stopFollow = useCallback(() => {
    setFollowTarget(null);
    followMisses.current = 0;
  }, []);

  const toggleFollow = useCallback((next: FollowTarget) => {
    setFollowTarget((current) => (sameFollowTarget(current, next) ? null : next));
  }, []);

  const onCameraPreset = useCallback(
    (preset: CameraPreset) => {
      if (followTarget && shouldCancelFollow({ reason: "preset" })) stopFollow();
      setAmbientPaused(true);
      setZoomRequest(null);
      setManualCamId(preset.id);
    },
    [followTarget, stopFollow, setZoomRequest],
  );

  const radarFrames = radarFeed.data?.frames ?? [];
  const radarSafeIndex =
    radarFrames.length === 0
      ? 0
      : radarFrameIndex < 0
        ? latestRadarIndex(radarFrames.length)
        : Math.min(radarFrames.length - 1, Math.max(0, radarFrameIndex));

  useEffect(() => {
    if (
      !radarAutoPlayAllowed({
        playing: radarPlaying,
        reducedMotion: prefersReducedMotion(),
        hidden: !pageVisible,
      })
    ) {
      return;
    }
    const frames = radarFeed.data?.frames ?? [];
    if (frames.length < 2) return;
    const id = window.setInterval(() => {
      setRadarFrameIndex((index) =>
        nextRadarIndex(
          index < 0 ? latestRadarIndex(frames.length) : index,
          frames.length,
        ),
      );
    }, RADAR_PLAY_MS);
    return () => window.clearInterval(id);
  }, [radarPlaying, radarOn, radarFeed.data, pageVisible]);

  useEffect(() => {
    if (!followTarget) {
      followMisses.current = 0;
      return;
    }
    const id = window.setInterval(() => {
      const vehicles = motionStore.vehicles.length
        ? motionStore.vehicles
        : feed.vehicles;
      const aircraft = motionStore.aircraft.length
        ? motionStore.aircraft
        : flightsFeed.aircraft;
      const ships = motionStore.ships.length ? motionStore.ships : harbourShips;
      const fix = resolveFollowFix(followTarget, vehicles, aircraft, ships);
      if (fix && followTarget.kind === "vehicle") {
        const matched = matchFollowVehicle(followTarget.id, vehicles);
        if (matched && matched.id !== followTarget.id) {
          setFollowTarget({ ...followTarget, id: matched.id });
        }
      }
      followMisses.current = nextFollowMisses(Boolean(fix), followMisses.current);
      if (isFollowStale(Boolean(fix), followMisses.current)) {
        if (shouldCancelFollow({ reason: "stale" })) stopFollow();
      }
    }, 400);
    return () => window.clearInterval(id);
  }, [followTarget, feed.vehicles, flightsFeed.aircraft, harbourShips, stopFollow]);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      if (followTarget && shouldCancelFollow({ reason: "escape" })) {
        stopFollow();
      }
      if (ambient) {
        setAmbientOverride(false);
        setAmbientIdle(false);
        setAmbientHint(false);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [followTarget, ambient, stopFollow]);

  useEffect(() => {
    if (!ambient) return;
    lastInteractAt.current = Date.now();
    const wake = () => {
      lastInteractAt.current = Date.now();
      setAmbientIdle(false);
    };
    const pauseDrift = () => {
      wake();
      setAmbientPaused(true);
    };
    window.addEventListener("pointermove", wake);
    window.addEventListener("pointerdown", pauseDrift);
    window.addEventListener("touchstart", pauseDrift);
    window.addEventListener("wheel", pauseDrift, { passive: true });
    const id = window.setInterval(() => {
      if (!pageVisible) return;
      setAmbientIdle(
        ambientChromeHidden({
          ambient: true,
          idleMs: Date.now() - lastInteractAt.current,
          hiddenTab: !pageVisible,
        }),
      );
    }, 400);
    return () => {
      window.removeEventListener("pointermove", wake);
      window.removeEventListener("pointerdown", pauseDrift);
      window.removeEventListener("touchstart", pauseDrift);
      window.removeEventListener("wheel", pauseDrift);
      window.clearInterval(id);
    };
  }, [ambient, pageVisible]);

  useEffect(() => {
    if (
      !ambientDriftAllowed({
        ambient,
        reducedMotion: prefersReducedMotion(),
        hiddenTab: !pageVisible,
        paused: ambientPaused,
        following: Boolean(followTarget),
      })
    ) {
      return;
    }
    const id = window.setInterval(() => {
      setManualCamId(nextAmbientPreset(cameraPreset?.id ?? null).id);
    }, AMBIENT_DWELL_MS);
    return () => window.clearInterval(id);
  }, [ambient, ambientPaused, followTarget, pageVisible, cameraPreset?.id]);

  useEffect(() => {
    if (!ambient || !ambientPaused) return;
    const id = window.setTimeout(() => setAmbientPaused(false), AMBIENT_DWELL_MS);
    return () => window.clearTimeout(id);
  }, [ambient, ambientPaused]);

  useEffect(() => {
    if (!ambientHint) return;
    const id = window.setTimeout(() => setAmbientHint(false), AMBIENT_HINT_MS);
    return () => window.clearTimeout(id);
  }, [ambientHint]);

  return (
    <main
      className={`relative h-dvh w-full overflow-hidden bg-[var(--bg-deep)] ${
        scrubberVisible ? "has-sky-scrubber" : ""
      } ${focusView === "live" ? "has-layer-dock" : ""} ${
        focusView !== "sky" ? "has-timelapse-chip" : ""
      }`}
    >
      {showCesium && caps.cesiumIonToken ? (
        <CesiumSydney
          token={caps.cesiumIonToken}
          vehicles={feed.vehicles}
          visibility={visibility}
          aircraft={flightsFeed.aircraft}
          flightsVisible={layers.flights}
          spots={spotsFeed.spots}
          reachability={spotsFeed.byId}
          spotsVisible={skySpotsVisible}
          ships={harbourShips}
          shipsVisible={shipsVisible}
          cameras={focusView === "roads" ? (trafficFeed.data?.cameras ?? []) : []}
          hazards={focusView === "roads" ? (trafficFeed.data?.hazards ?? []) : []}
          beaches={focusView === "coast" ? (beachFeed.data?.sites ?? []) : []}
          incidents={focusView === "city" ? (rfsFeed.data?.incidents ?? []) : []}
          stations={skyStations}
          zoomRequest={zoomRequest}
          onSelectIncident={setSelectedIncident}
          selectedShipId={selectedShip?.mmsi ?? null}
          onSelectShip={(ship) => {
            setSelectedShip(ship);
            if (ship && doubleActivate(`ship:${ship.mmsi}`)) {
              requestZoom({
                kind: "ship",
                id: String(ship.mmsi),
                lng: ship.lon,
                lat: ship.lat,
                headingDeg: ship.headingDeg,
              });
            }
          }}
          onSelectCamera={(camera) => {
            setSelectedCamera(camera);
            if (camera && doubleActivate(`cam:${camera.id}`)) {
              requestZoom({
                kind: "camera",
                id: camera.id,
                lng: camera.lng,
                lat: camera.lat,
              });
            }
          }}
          onSelectHazard={(hazard) => {
            setSelectedHazard(hazard);
            if (hazard && doubleActivate(`haz:${hazard.id}`)) {
              requestZoom({
                kind: "hazard",
                id: hazard.id,
                lng: hazard.lng,
                lat: hazard.lat,
              });
            }
          }}
          onSelectBeach={(beach) => {
            setSelectedBeach(beach);
            if (beach && doubleActivate(`beach:${beach.id}`)) {
              requestZoom({
                kind: "beach",
                id: beach.id,
                lng: beach.lng,
                lat: beach.lat,
              });
            }
          }}
          onHoverStation={onStationHover}
          onSelectStation={(station) =>
            setStationHover((current) => ({
              station,
              x: current.x,
              y: current.y,
            }))
          }
          selectedSpotId={spotsFeed.selectedId}
          weatherMoodEnabled={layers.weatherMood}
          onSelectSpot={(id) => {
            spotsFeed.select(id);
            setCatchOpen(true);
            if (doubleActivate(`spot:${id}`)) {
              const spot = spotsFeed.spots.find((item) => item.id === id);
              if (spot) {
                requestZoom({
                  kind: "spot",
                  id: spot.id,
                  lng: spot.lng,
                  lat: spot.lat,
                  aspect: spot.aspect,
                  zoom2d: spot.zoom,
                });
              }
            }
          }}
          onHoverVehicle={onHover}
          onHoverFlight={onFlightHover}
          selectedVehicleId={selectedVehicle?.id ?? null}
          selectedFlightId={selectedFlight?.id ?? null}
          highlightRoute={selectedVehicle?.route ?? hover.vehicle?.route ?? null}
          highlightMode={selectedVehicle?.mode ?? hover.vehicle?.mode ?? null}
          linesVisible={layers.lines}
          radarOn={focusView === "sky" && radarOn}
          radar={radarFeed.data}
          radarFrameIndex={radarSafeIndex}
          followTarget={followTarget}
          onFollowCancel={stopFollow}
          runwayFlow={runwayInference.flow}
          hubsVisible={hubsVisible}
          sharks={
            focusView === "coast" && sharkFeed.data?.render
              ? sharkFeed.data.detections
              : []
          }
          onSelectHub={(hub) => {
            setSelectedHub(hub);
            if (hub) {
              setCatchOpen(false);
              setSelectedVehicle(null);
              setSelectedFlight(null);
              if (doubleActivate(`hub:${hub.id}`)) {
                requestZoom({
                  kind: "hub",
                  id: hub.id,
                  lng: hub.lng,
                  lat: hub.lat,
                });
              }
            }
          }}
          cameraPreset={cameraPreset}
          onReady={onCesiumReady}
          onSelectVehicle={(v) => {
            setSelectedVehicle(v);
            setSelectedFlight(null);
            if (v && doubleActivate(`veh:${v.id}`)) {
              requestZoom({
                kind: "vehicle",
                id: v.id,
                lng: v.displayLng,
                lat: v.displayLat,
                headingDeg: v.displayBearing ?? v.bearing,
              });
            }
          }}
          onSelectFlight={(a) => {
            setSelectedFlight(a);
            setSelectedVehicle(null);
            if (a && doubleActivate(`flt:${a.id}`)) {
              requestZoom({
                kind: "flight",
                id: a.id,
                lng: a.lng,
                lat: a.lat,
                headingDeg: a.headingDeg,
                heightM: a.altitudeM,
              });
            }
          }}
          onFailed={(message) => {
            setCesiumFailed(message);
            setSceneReady(false);
            setManualView("2d");
            setViewHint(
              "Photoreal 3D could not start — staying on the MapLibre city.",
            );
          }}
        />
      ) : (
        <>
          <SydneyMap
            className="absolute inset-0 h-full w-full"
            onReady={onMapReady}
            radarOn={focusView === "sky" && radarOn}
            radar={radarFeed.data}
            radarFrameIndex={radarSafeIndex}
            followTarget={followTarget}
            followActive={Boolean(followTarget)}
            onFollowCancel={stopFollow}
            ships={harbourShips}
          />
          <TransitDeck
            map={map}
            vehicles={feed.vehicles}
            visibility={visibility}
            selectedId={selectedVehicle?.id ?? null}
            selectedFlightId={selectedFlight?.id ?? null}
            highlightRoute={selectedVehicle?.route ?? hover.vehicle?.route ?? null}
            linesVisible={layers.lines}
            onHover={onHover}
            onSelect={(v) => {
              setSelectedVehicle(v);
              if (v) {
                setSelectedFlight(null);
                setSelectedHub(null);
                if (doubleActivate(`veh:${v.id}`)) {
                  requestZoom({
                    kind: "vehicle",
                    id: v.id,
                    lng: v.displayLng,
                    lat: v.displayLat,
                    headingDeg: v.displayBearing ?? v.bearing,
                  });
                }
              }
            }}
            hubsVisible={hubsVisible}
            onSelectHub={(hub) => {
              setSelectedHub(hub);
              if (hub) {
                setCatchOpen(false);
                setSelectedVehicle(null);
                setSelectedFlight(null);
                if (doubleActivate(`hub:${hub.id}`)) {
                  requestZoom({
                    kind: "hub",
                    id: hub.id,
                    lng: hub.lng,
                    lat: hub.lat,
                  });
                }
              }
            }}
          />
          <FlightsDeck
            map={map}
            aircraft={flightsFeed.aircraft}
            visible={layers.flights}
            selectedId={selectedFlight?.id ?? null}
            selectedVehicleId={selectedVehicle?.id ?? null}
            onHover={onFlightHover}
            onSelect={(a) => {
              setSelectedFlight(a);
              if (a) {
                setSelectedVehicle(null);
                if (doubleActivate(`flt:${a.id}`)) {
                  requestZoom({
                    kind: "flight",
                    id: a.id,
                    lng: a.lng,
                    lat: a.lat,
                    headingDeg: a.headingDeg,
                    heightM: a.altitudeM,
                  });
                }
              }
            }}
            runwayFlow={runwayInference.flow}
            airportFocus={cameraPreset?.id === "airport"}
          />
          {skySpotsVisible && (
            <SpotsMapLayer
              map={map}
              spots={spotsFeed.spots}
              reachability={spotsFeed.byId}
              selectedId={spotsFeed.selectedId}
              onSelect={(id) => {
                spotsFeed.select(id);
                setCatchOpen(true);
                if (doubleActivate(`spot:${id}`)) {
                  const spot = spotsFeed.spots.find((item) => item.id === id);
                  if (spot) {
                    requestZoom({
                      kind: "spot",
                      id: spot.id,
                      lng: spot.lng,
                      lat: spot.lat,
                      aspect: spot.aspect,
                      zoom2d: spot.zoom,
                    });
                  }
                }
              }}
              onZoom={(id) => {
                const spot = spotsFeed.spots.find((item) => item.id === id);
                if (spot) {
                  requestZoom({
                    kind: "spot",
                    id: spot.id,
                    lng: spot.lng,
                    lat: spot.lat,
                    aspect: spot.aspect,
                    zoom2d: spot.zoom,
                  });
                }
              }}
            />
          )}
          <FocusOverlayDeck
            map={map}
            ships={harbourShips}
            shipsVisible={shipsVisible}
            cameras={focusView === "roads" ? (trafficFeed.data?.cameras ?? []) : []}
            hazards={focusView === "roads" ? (trafficFeed.data?.hazards ?? []) : []}
            beaches={focusView === "coast" ? (beachFeed.data?.sites ?? []) : []}
            incidents={focusView === "city" ? (rfsFeed.data?.incidents ?? []) : []}
            stations={skyStations}
            selectedShipId={selectedShip?.mmsi ?? null}
            onSelectShip={(ship) => {
              setSelectedShip(ship);
              if (ship && doubleActivate(`ship:${ship.mmsi}`)) {
                requestZoom({
                  kind: "ship",
                  id: String(ship.mmsi),
                  lng: ship.lon,
                  lat: ship.lat,
                  headingDeg: ship.headingDeg,
                });
              }
            }}
            onSelectIncident={(incident) => {
              setSelectedIncident(incident);
              if (incident && doubleActivate(`rfs:${incident.id}`)) {
                requestZoom({
                  kind: "incident",
                  id: incident.id,
                  lng: incident.lng,
                  lat: incident.lat,
                });
              }
            }}
            onSelectCamera={(camera) => {
              setSelectedCamera(camera);
              if (camera && doubleActivate(`cam:${camera.id}`)) {
                requestZoom({
                  kind: "camera",
                  id: camera.id,
                  lng: camera.lng,
                  lat: camera.lat,
                });
              }
            }}
            onSelectHazard={(hazard) => {
              setSelectedHazard(hazard);
              if (hazard && doubleActivate(`haz:${hazard.id}`)) {
                requestZoom({
                  kind: "hazard",
                  id: hazard.id,
                  lng: hazard.lng,
                  lat: hazard.lat,
                });
              }
            }}
            onSelectBeach={(beach) => {
              setSelectedBeach(beach);
              if (beach && doubleActivate(`beach:${beach.id}`)) {
                requestZoom({
                  kind: "beach",
                  id: beach.id,
                  lng: beach.lng,
                  lat: beach.lat,
                });
              }
            }}
            onHoverStation={onStationHover}
            onSelectStation={(station) =>
              setStationHover((current) => ({
                station,
                x: current.x,
                y: current.y,
              }))
            }
          />
        </>
      )}

      <AtmosphericShell
        visible
        networkHealth={feed.networkHealth}
        viewHint={viewHint ?? cesiumFailed}
        telemetry={{
          tempC: weatherFeed.weather?.tempC ?? null,
          weatherLabel: weatherFeed.weather?.label ?? null,
          sunsetScore: headerScore,
          scoreBadge: headerScoreBadge,
          scoreGrade: headerGrade,
          liveCount: feed.vehicles.length,
          goldenLabel: headerSkyLabel,
          goldenMuted: focusView === "sky" ? false : (goldenStatus?.muted ?? false),
        }}
        catchEventLabel={headerEventName}
        catchOpen={catchOpen}
        onCatchOpenChange={setCatchOpen}
        hideFocusPanel={Boolean(selectedHub)}
        catchOnLeft={focusView === "sky"}
        ambientIdle={ambientIdle}
        ambientHint={ambientHint ? AMBIENT_HINT : null}
        simulatedLabel={
          timePreview.mode === "preview"
            ? formatSimulatedStamp(timePreview.minutes)
            : null
        }
        onBackToLive={backToLive}
        skyScrubberSlot={
          scrubberVisible ? (
            <SkyScrubber
              live={timePreview.mode === "live"}
              minutes={
                timePreview.mode === "live"
                  ? sydneyMinutesNow(new Date(clockMs))
                  : timePreview.minutes
              }
              playing={skyPlaying}
              loop={skyLoop}
              speed={skySpeed}
              sky={skyFeed.data}
              onScrub={scrubSky}
              onTogglePlay={() => {
                setSkyPlaying((on) => {
                  if (!on && timePreview.mode === "live") {
                    const mins = sydneyMinutesNow();
                    skyMinutesRef.current = mins;
                    setTimePreview({ mode: "preview", minutes: mins });
                  }
                  return !on;
                });
              }}
              onToggleLoop={() => setSkyLoop((on) => !on)}
              onCycleSpeed={() => setSkySpeed((speed) => nextTimelapseSpeed(speed))}
              onBackToLive={backToLive}
              onClose={
                focusView === "sky"
                  ? undefined
                  : () => {
                      setSkyScrubberOpen(false);
                      setSkyPlaying(false);
                    }
              }
            />
          ) : null
        }
        timelapseSlot={
          focusView === "sky" ? null : (
            <TimelapseChip
              open={skyScrubberOpen}
              onToggle={() => {
                setSkyScrubberOpen((open) => {
                  if (open) setSkyPlaying(false);
                  return !open;
                });
              }}
            />
          )
        }
        dataCredit={
          focusView === "city"
            ? "AEMO"
            : focusView === "sky"
              ? "BoM"
              : null
        }
        followSlot={
          <FollowPill target={followTarget} onStop={stopFollow} />
        }
        focusView={focusView}
        focusSlot={
          <FocusViewSwitcher value={focusView} onChange={setFocusView} />
        }
        focusPanelSlot={
          focusView === "sky" ? (
            <SkyPanel
              sky={skyFeed.data}
              loading={skyFeed.loading}
              error={skyFeed.error}
              timePreview={timePreview}
              onPreview={(next) => {
                setSkyPlaying(false);
                setTimePreview(next);
              }}
              uv={uvFeed.data}
              uvLoading={uvFeed.loading}
              radar={radarFeed.data}
              radarOn={radarOn}
              onToggleRadar={() => {
                setRadarOn((on) => {
                  const next = !on;
                  if (!next) {
                    setRadarPlaying(false);
                    setRadarFrameIndex(-1);
                  } else {
                    setRadarFrameIndex(-1);
                  }
                  return next;
                });
              }}
              radarIn3d={showCesium}
              onSwitchTo2d={() => onViewChange("2d")}
              radarFrameIndex={radarSafeIndex}
              radarPlaying={radarPlaying}
              onToggleRadarPlay={() => setRadarPlaying((on) => !on)}
              onRadarScrub={(index) => {
                setRadarPlaying(false);
                setRadarFrameIndex(index);
              }}
              runway={runwayInference}
              stations={stationsFeed.data}
              viewHref={currentViewHref({
                focus: focusView,
                mapMode: manualView,
                cam: cameraPreset?.id ?? null,
                kiosk: ambient,
                keyOpen,
              })}
            />
          ) : focusView === "roads" ? (
            <RoadsPanel
              traffic={trafficFeed.data}
              loading={trafficFeed.loading}
              camera={selectedCamera}
              hazard={selectedHazard}
              onClose={() => {
                setSelectedCamera(null);
                setSelectedHazard(null);
              }}
              onZoomCamera={() => {
                if (!selectedCamera) return;
                requestZoom({
                  kind: "camera",
                  id: selectedCamera.id,
                  lng: selectedCamera.lng,
                  lat: selectedCamera.lat,
                });
              }}
              onZoomHazard={() => {
                if (!selectedHazard) return;
                requestZoom({
                  kind: "hazard",
                  id: selectedHazard.id,
                  lng: selectedHazard.lng,
                  lat: selectedHazard.lat,
                });
              }}
            />
          ) : focusView === "coast" ? (
            <CoastPanel
              marine={marineFeed.marine}
              marineLoading={marineFeed.loading}
              beaches={beachFeed.data}
              beachesLoading={beachFeed.loading}
              vessels={vesselFeed.data}
              vesselsLoading={vesselFeed.loading}
              shipsOn={shipsVisible}
              onToggleShips={() => setCoastShips((on) => !on)}
              selectedBeach={selectedBeach}
              onCloseBeach={() => setSelectedBeach(null)}
              onZoomBeach={() => {
                if (!selectedBeach) return;
                requestZoom({
                  kind: "beach",
                  id: selectedBeach.id,
                  lng: selectedBeach.lng,
                  lat: selectedBeach.lat,
                });
              }}
              uv={uvFeed.data}
              uvLoading={uvFeed.loading}
              tides={tideFeed.data}
              sharks={sharkFeed.data}
            />
          ) : focusView === "city" ? (
            <CityServicesPanel
              alerts={alertsFeed.data}
              parkride={parkFeed.data}
              air={airFeed.data}
              rfs={rfsFeed.data}
              grid={gridFeed.data}
              onTime={delays.onTime}
              delayed={delays.delayed}
              hubsOn={cityHubs}
              onToggleHubs={() => setCityHubs((on) => !on)}
              selectedIncident={selectedIncident}
              onSelectIncident={setSelectedIncident}
              onZoomIncident={() => {
                if (!selectedIncident) return;
                requestZoom({
                  kind: "incident",
                  id: selectedIncident.id,
                  lng: selectedIncident.lng,
                  lat: selectedIncident.lat,
                });
              }}
            />
          ) : null
        }
        cameraSlot={
          <CameraBar
            activeId={cameraPreset?.id ?? null}
            onSelect={onCameraPreset}
            runway={cameraPreset?.id === "airport" ? runwayInference : null}
          />
        }
        viewSlot={
          <ViewToggle
            view={showCesium ? "3d" : "2d"}
            cesiumReady={Boolean(caps.cesiumIonToken)}
            onChange={onViewChange}
            ambient={ambient}
            onToggleAmbient={() => {
              const next = !ambient;
              setAmbientOverride(next);
              setAmbientIdle(false);
              setAmbientPaused(false);
              lastInteractAt.current = Date.now();
              setAmbientHint(next);
            }}
            viewHref={currentViewHref({
              focus: focusView,
              mapMode: manualView,
              cam: cameraPreset?.id ?? null,
              kiosk: ambient,
              keyOpen,
            })}
          />
        }
        inspectorSlot={
          selectedHub ? (
            <HubBoard
              hub={selectedHub}
              board={departureFeed.data}
              loading={departureFeed.loading}
              onClose={() => setSelectedHub(null)}
              onZoom={() =>
                requestZoom({
                  kind: "hub",
                  id: selectedHub.id,
                  lng: selectedHub.lng,
                  lat: selectedHub.lat,
                })
              }
            />
          ) : selectedShip ? (
            <VesselCard
              vessel={selectedShip}
              following={followTarget?.kind === "ship" && followTarget.id === String(selectedShip.mmsi)}
              onFollow={() => toggleFollow(followTargetFromShip(selectedShip))}
              onZoom={() =>
                requestZoom({
                  kind: "ship",
                  id: String(selectedShip.mmsi),
                  lng: selectedShip.lon,
                  lat: selectedShip.lat,
                  headingDeg: selectedShip.headingDeg,
                })
              }
              onClose={() => {
                setSelectedShip(null);
                if (followTarget?.kind === "ship") stopFollow();
              }}
            />
          ) : (
          <InspectorCard
            vehicle={selectedVehicle}
            aircraft={selectedFlight}
            feedLabel={
              selectedFlight
                ? flightsFeed.source === "live"
                  ? "Live ADS-B"
                  : flightsFeed.source === "stale"
                    ? "Cached ADS-B"
                    : "Demo"
                : vehicleFeedLabel(selectedVehicle, feed)
            }
            following={
              Boolean(
                (selectedFlight &&
                  followTarget?.kind === "flight" &&
                  followTarget.id === selectedFlight.id) ||
                  (selectedVehicle &&
                    followTarget?.kind === "vehicle" &&
                    sameFollowTarget(followTarget, {
                      kind: "vehicle",
                      id: selectedVehicle.id,
                      label: followTarget.label,
                    })),
              )
            }
            onFollow={() => {
              if (selectedFlight) toggleFollow(followTargetFromFlight(selectedFlight));
              else if (selectedVehicle) {
                toggleFollow({
                  ...followTargetFromVehicle(selectedVehicle),
                  label: displayRouteName(selectedVehicle.route, selectedVehicle.mode),
                });
              }
            }}
            onZoom={() => {
              if (selectedFlight) {
                requestZoom({
                  kind: "flight",
                  id: selectedFlight.id,
                  lng: selectedFlight.lng,
                  lat: selectedFlight.lat,
                  headingDeg: selectedFlight.headingDeg,
                  heightM: selectedFlight.altitudeM,
                });
              } else if (selectedVehicle) {
                requestZoom({
                  kind: "vehicle",
                  id: selectedVehicle.id,
                  lng: selectedVehicle.displayLng,
                  lat: selectedVehicle.displayLat,
                  headingDeg: selectedVehicle.displayBearing ?? selectedVehicle.bearing,
                });
              }
            }}
            onClose={() => {
              setSelectedVehicle(null);
              setSelectedFlight(null);
              setSelectedHub(null);
            }}
          />
          )
        }
        dockSlot={
          focusView === "live" ? (
          <LayerDock
            layers={dockLayers}
            counts={dockCounts}
            feedLabel={
              !feed.keyed
                ? "Demo"
                : feed.feedMode === "live" || feed.feedMode === "mixed"
                  ? "Live"
                  : "Demo"
            }
            onToggle={onToggleLayer}
            onShowAll={onShowAllLayers}
            showShips={focusView === "live"}
          />
          ) : null
        }
        catchSlot={
          <CatchPanel
            spots={spotsFeed.spots}
            reachability={spotsFeed.reachability}
            byId={spotsFeed.byId}
            selectedId={spotsFeed.selectedId}
            onSelect={spotsFeed.select}
            loading={spotsFeed.loading}
            error={spotsFeed.error}
            source={spotsFeed.source}
            origin={catchOrigin}
            originNote={originNote}
            onUseLocation={requestUserLocation}
            locating={locating}
            eventLabel={catchTarget.kind}
            eventLine={catchTarget.eventLine}
            onZoom={() => {
              const spot = spotsFeed.spots.find((item) => item.id === spotsFeed.selectedId);
              if (!spot) return;
              requestZoom({
                kind: "spot",
                id: spot.id,
                lng: spot.lng,
                lat: spot.lat,
                aspect: spot.aspect,
                zoom2d: spot.zoom,
              });
            }}
          />
        }
        legendSlot={
          <MapLegend
            focusView={focusView}
            layers={dockLayers}
            shipsOn={shipsVisible}
            hubsOn={hubsVisible}
            radarOn={radarOn}
            open={keyOpen}
            onOpenChange={setKeyOverride}
          />
        }
      />
      <VehicleTooltip
        vehicle={hover.vehicle}
        x={hover.x}
        y={hover.y}
        following={
          Boolean(
            hover.vehicle &&
              followTarget?.kind === "vehicle" &&
              sameFollowTarget(followTarget, {
                kind: "vehicle",
                id: hover.vehicle.id,
                label: followTarget.label,
              }),
          )
        }
        onFollow={
          hover.vehicle
            ? () =>
                toggleFollow({
                  ...followTargetFromVehicle(hover.vehicle!),
                  label: displayRouteName(hover.vehicle!.route, hover.vehicle!.mode),
                })
            : undefined
        }
      />
      <StationTooltip
        station={focusView === "sky" ? stationHover.station : null}
        x={stationHover.x}
        y={stationHover.y}
      />
      <FlightTooltip
        aircraft={flightHover.aircraft}
        x={flightHover.x}
        y={flightHover.y}
        following={
          Boolean(
            flightHover.aircraft &&
              followTarget?.kind === "flight" &&
              followTarget.id === flightHover.aircraft.id,
          )
        }
        onFollow={
          flightHover.aircraft
            ? () => toggleFollow(followTargetFromFlight(flightHover.aircraft!))
            : undefined
        }
      />
      {boot.mounted ? (
        <LoadingScreen
          sceneReady={sceneReady && !caps.loading}
          feeds={bootFeeds}
          timedOut={boot.timedOut}
          exiting={boot.exiting}
          reducedMotion={boot.reducedMotion}
        />
      ) : null}
    </main>
  );
}
