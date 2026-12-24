"use client";

import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import dynamic from "next/dynamic";
import type { Map as MapLibreMap } from "maplibre-gl";
import { SydneyMap } from "@/components/SydneyMap";
import { AtmosphericShell } from "@/components/AtmosphericShell";
import { TransitDeck } from "@/components/transit/TransitDeck";
import { TransitPanel } from "@/components/transit/TransitPanel";
import { VehicleTooltip } from "@/components/transit/VehicleTooltip";
import { InspectorCard } from "@/components/hud/InspectorCard";
import { WeatherPanel } from "@/components/weather/WeatherPanel";
import { SunsetPanel } from "@/components/sunset/SunsetPanel";
import { CatchPanel } from "@/components/spots/CatchPanel";
import { SpotsMapLayer } from "@/components/spots/SpotsMapLayer";
import { FlightsDeck } from "@/components/flights/FlightsDeck";
import { FlightTooltip } from "@/components/flights/FlightTooltip";
import { ViewToggle } from "@/components/hud/ViewToggle";
import { FocusViewSwitcher } from "@/components/hud/FocusViewSwitcher";
import { LayerDock } from "@/components/hud/LayerDock";
import { CameraBar } from "@/components/hud/CameraBar";
import { TimePreview } from "@/components/hud/TimePreview";
import { SkyPanel } from "@/components/sky/SkyPanel";
import { CoastPanel } from "@/components/coast/CoastPanel";
import { RoadsPanel } from "@/components/roads/RoadsPanel";
import { CityServicesPanel } from "@/components/city/CityServicesPanel";
import { VesselCard } from "@/components/vessels/VesselCard";
import { FocusOverlayDeck } from "@/components/overlays/FocusOverlayDeck";
import { CAMERA_PRESETS, type CameraPreset } from "@/lib/cameraPresets";
import {
  DEFAULT_LAYER_VISIBILITY,
  LayerPanel,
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
import type { RfsSnapshot } from "@/lib/rfs/normalize";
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
  type TimePreviewState,
} from "@/lib/timePreview";
import {
  goldenTelemetryLabel,
  resolveSunsetWindow,
  sunsetSpotsInWindow,
} from "@/lib/sunset/goldenStatus";
import { setCorridorLinesVisible } from "@/lib/cesium/corridorVisibility";
import { refreshCityMood, setMoodPreviewAt } from "@/lib/cityMood";
import { setWeatherMoodEnabled } from "@/lib/sceneFlags";

const CesiumSydney = dynamic(
  () => import("@/components/cesium/CesiumSydney").then((m) => m.CesiumSydney),
  { ssr: false },
);

function subscribeNoop() {
  return () => {};
}

function readViewParam(): "2d" | "3d" | null {
  const requested = new URLSearchParams(window.location.search).get("view");
  return requested === "2d" || requested === "3d" ? requested : null;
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
  const [layers, setLayers] = useState<LayerVisibility>(DEFAULT_LAYER_VISIBILITY);
  const [sunsetManual, setSunsetManual] = useState(false);
  const [clockMs, setClockMs] = useState(() => Date.now());
  const [timePreview, setTimePreview] =
    useState<TimePreviewState>(DEFAULT_TIME_PREVIEW);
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
  const flownVehicleId = useRef<string | null>(null);
  const [cameraPreset, setCameraPreset] = useState<CameraPreset | null>(
    CAMERA_PRESETS[0] ?? null,
  );
  const urlFocus = useSyncExternalStore(subscribeNoop, readFocusParam, () => null);
  const [manualFocus, setManualFocus] = useState<FocusView | null>(null);
  const focusView: FocusView = manualFocus ?? urlFocus ?? "live";
  const setFocusView = setManualFocus;
  const [selectedShip, setSelectedShip] = useState<HarbourVessel | null>(null);
  const [selectedCamera, setSelectedCamera] = useState<TrafficCamera | null>(null);
  const [selectedHazard, setSelectedHazard] = useState<TrafficHazard | null>(null);
  const [selectedBeach, setSelectedBeach] = useState<BeachSite | null>(null);
  const [coastShips, setCoastShips] = useState(true);

  const feed = useTransitFeed(true);
  const weatherFeed = useWeatherFeed(true);
  const sunsetFeed = useSunsetFeed(true);
  const flightsFeed = useFlightsFeed(layers.flights);
  const marineFeed = useMarineFeed(true);
  const skyFeed = useJsonFeed<SkyForecast>("/api/sky", true, 8 * 60_000);
  const trafficFeed = useJsonFeed<TrafficSnapshot>(
    "/api/traffic",
    focusView === "roads",
    90_000,
  );
  const beachFeed = useJsonFeed<BeachSnapshot>(
    "/api/beaches",
    focusView === "coast",
    10 * 60_000,
  );
  const vesselFeed = useJsonFeed<VesselSnapshot>(
    "/api/vessels",
    focusView === "coast" || layers.ships,
    8_000,
  );
  const alertsFeed = useJsonFeed<AlertsSnapshot>(
    "/api/alerts",
    focusView === "city",
    45_000,
  );
  const parkFeed = useJsonFeed<ParkRideSnapshot>(
    "/api/parkride",
    focusView === "city",
    90_000,
  );
  const airFeed = useJsonFeed<AirSnapshot>("/api/air", focusView === "city", 15 * 60_000);
  const rfsFeed = useJsonFeed<RfsSnapshot>(
    "/api/rfs",
    focusView === "city",
    2 * 60_000,
  );
  const skyEvent =
    skyFeed.data?.nextEvent.kind === "sunrise" ||
    skyFeed.data?.nextEvent.kind === "firstLight" ||
    skyFeed.data?.nextEvent.kind === "goldenAm"
      ? "sunrise"
      : "sunset";
  const spotsFeed = useSpotsFeed({
    enabled: true,
    msToGoldenHour:
      skyEvent === "sunrise" && skyFeed.data
        ? new Date(skyFeed.data.featuredSunrise.goldenAmStartAt).getTime() -
          clockMs
        : sunsetFeed.msToGoldenHour,
    msToSunset:
      skyEvent === "sunrise" && skyFeed.data
        ? new Date(skyFeed.data.featuredSunrise.sunriseAt).getTime() - clockMs
        : sunsetFeed.msToSunset,
    networkHealth: feed.networkHealth,
  });

  const visibility = useMemo(() => layersToModes(layers), [layers]);
  setCorridorLinesVisible(layers.lines);
  const showCesium =
    view === "3d" && Boolean(caps.cesiumIonToken) && !cesiumFailed;

  useEffect(() => {
    setWeatherMoodEnabled(layers.weatherMood);
    refreshCityMood();
  }, [layers.weatherMood]);

  useEffect(() => {
    const id = window.setInterval(() => setClockMs(Date.now()), 1000);
    return () => window.clearInterval(id);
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
    setMoodPreviewAt(previewDate(timePreview));
  }, [timePreview]);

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
  const skySpotsVisible = focusView === "sky" || sunsetSpotsVisible;
  const headerScore =
    focusView === "sky"
      ? skyEvent === "sunrise"
        ? (skyFeed.data?.sunrise.score ?? null)
        : (skyFeed.data?.sunset.score ?? null)
      : (sunsetFeed.sunset?.score ?? null);
  const headerSkyLabel =
    focusView === "sky" && skyFeed.data
      ? `${skyFeed.data.nextEvent.tomorrow ? "Tomorrow " : ""}${skyFeed.data.nextEvent.label}`
      : (goldenStatus?.text ?? null);

  const onToggleMode = useCallback((mode: TransitMode) => {
    setLayers((prev) => {
      const next = { ...prev };
      if (mode === "train") next.trains = !prev.trains;
      if (mode === "nsw_train") next.nswTrains = !prev.nswTrains;
      if (mode === "metro") next.metro = !prev.metro;
      if (mode === "bus") next.buses = !prev.buses;
      if (mode === "ferry") next.ferries = !prev.ferries;
      if (mode === "light_rail") next.lightRail = !prev.lightRail;
      return next;
    });
  }, []);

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
    if (!map || !cameraPreset) return;
    map.easeTo({
      center: cameraPreset.center,
      zoom: cameraPreset.zoom,
      pitch: cameraPreset.pitch,
      bearing: cameraPreset.bearing,
      duration: 1800,
      essential: true,
    });
  }, [map, cameraPreset]);

  useEffect(() => {
    if (!map || !selectedVehicle) {
      flownVehicleId.current = null;
      return;
    }
    if (flownVehicleId.current === selectedVehicle.id) return;
    flownVehicleId.current = selectedVehicle.id;
    map.easeTo({
      center: [selectedVehicle.displayLng, selectedVehicle.displayLat],
      zoom: Math.max(map.getZoom(), 14.2),
      pitch: Math.max(map.getPitch(), 64),
      duration: 1400,
      essential: true,
    });
  }, [map, selectedVehicle]);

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
      setManualView(next);
    },
    [caps.cesiumIonToken],
  );

  return (
    <main className="relative h-dvh w-full overflow-hidden bg-[var(--bg-deep)]">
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
          selectedShipId={selectedShip?.mmsi ?? null}
          onSelectShip={setSelectedShip}
          onSelectCamera={setSelectedCamera}
          onSelectHazard={setSelectedHazard}
          onSelectBeach={setSelectedBeach}
          selectedSpotId={spotsFeed.selectedId}
          weatherMoodEnabled={layers.weatherMood}
          onSelectSpot={spotsFeed.select}
          onHoverVehicle={onHover}
          onHoverFlight={onFlightHover}
          selectedVehicleId={selectedVehicle?.id ?? null}
          selectedFlightId={selectedFlight?.id ?? null}
          highlightRoute={selectedVehicle?.route ?? hover.vehicle?.route ?? null}
          highlightMode={selectedVehicle?.mode ?? hover.vehicle?.mode ?? null}
          linesVisible={layers.lines}
          cameraPreset={cameraPreset}
          onSelectVehicle={(v) => {
            setSelectedVehicle(v);
            setSelectedFlight(null);
          }}
          onSelectFlight={(a) => {
            setSelectedFlight(a);
            setSelectedVehicle(null);
          }}
          onFailed={(message) => {
            setCesiumFailed(message);
            setManualView("2d");
            setViewHint(
              "Photoreal 3D could not start — staying on the MapLibre city.",
            );
          }}
        />
      ) : (
        <>
          <SydneyMap className="absolute inset-0 h-full w-full" onReady={setMap} />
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
              if (v) setSelectedFlight(null);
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
              if (a) setSelectedVehicle(null);
            }}
          />
          {skySpotsVisible && (
            <SpotsMapLayer
              map={map}
              spots={spotsFeed.spots}
              reachability={spotsFeed.byId}
              selectedId={spotsFeed.selectedId}
              onSelect={spotsFeed.select}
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
            selectedShipId={selectedShip?.mmsi ?? null}
            onSelectShip={setSelectedShip}
            onSelectCamera={setSelectedCamera}
            onSelectHazard={setSelectedHazard}
            onSelectBeach={setSelectedBeach}
          />
        </>
      )}

      <AtmosphericShell
        visible
        networkHealth={feed.networkHealth}
        viewHint={viewHint ?? cesiumFailed}
        flightCount={flightsFeed.aircraft.filter((a) => !a.onGround).length}
        telemetry={{
          tempC: weatherFeed.weather?.tempC ?? null,
          weatherLabel: weatherFeed.weather?.label ?? null,
          sunsetScore: headerScore,
          liveCount: feed.vehicles.length,
          goldenLabel: headerSkyLabel,
          goldenMuted: focusView === "sky" ? false : (goldenStatus?.muted ?? false),
        }}
        catchEventLabel={focusView === "sky" && skyEvent === "sunrise" ? "Sunrise" : "Sunset"}
        catchOnLeft={focusView === "sky"}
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
              onPreview={setTimePreview}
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
            />
          ) : focusView === "coast" ? (
            <CoastPanel
              marine={marineFeed.marine}
              beaches={beachFeed.data}
              vessels={vesselFeed.data}
              shipsOn={shipsVisible}
              onToggleShips={() => setCoastShips((on) => !on)}
              selectedBeach={selectedBeach}
              onCloseBeach={() => setSelectedBeach(null)}
            />
          ) : focusView === "city" ? (
            <CityServicesPanel
              alerts={alertsFeed.data}
              parkride={parkFeed.data}
              air={airFeed.data}
              rfs={rfsFeed.data}
            />
          ) : null
        }
        cameraSlot={
          <CameraBar
            activeId={cameraPreset?.id ?? null}
            onSelect={setCameraPreset}
          />
        }
        viewSlot={
          <ViewToggle
            view={showCesium ? "3d" : "2d"}
            cesiumReady={Boolean(caps.cesiumIonToken)}
            onChange={onViewChange}
          />
        }
        sunsetSlot={
          <SunsetPanel
            sunset={sunsetFeed.sunset}
            loading={sunsetFeed.loading}
            error={sunsetFeed.error}
            msToSunset={
              sunsetWindow
                ? new Date(sunsetWindow.sunsetAt).getTime() - displayAt.getTime()
                : sunsetFeed.msToSunset
            }
            msToGoldenHour={
              sunsetWindow
                ? new Date(sunsetWindow.goldenHourAt).getTime() -
                  displayAt.getTime()
                : sunsetFeed.msToGoldenHour
            }
            displayAt={displayAt}
          />
        }
        weatherSlot={
          <WeatherPanel
            weather={weatherFeed.weather}
            loading={weatherFeed.loading}
            error={weatherFeed.error}
          />
        }
        transitSlot={
          <TransitPanel
            visibility={visibility}
            onToggle={onToggleMode}
            vehicles={feed.vehicles}
            sources={feed.sources}
            networkHealth={feed.networkHealth}
            feedMode={feed.feedMode}
            keyed={feed.keyed}
            alerts={feed.alerts}
            loading={feed.loading}
            error={feed.error}
          />
        }
        hudSlot={
          <>
            <TimePreview value={timePreview} onChange={setTimePreview} />
            <LayerPanel
              layers={layers}
              onToggle={onToggleLayer}
              transitMode={feed.feedMode}
              transitKeyed={feed.keyed}
              flightsSource={flightsFeed.source}
              flightCount={flightsFeed.aircraft.filter((a) => !a.onGround).length}
              weatherSource={weatherFeed.weather?.source ?? null}
              marine={marineFeed.marine}
            />
          </>
        }
        inspectorSlot={
          selectedShip ? (
            <VesselCard vessel={selectedShip} onClose={() => setSelectedShip(null)} />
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
            onClose={() => {
              setSelectedVehicle(null);
              setSelectedFlight(null);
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
            originName={spotsFeed.origin?.name}
            eventLabel={focusView === "sky" ? skyEvent : "sunset"}
          />
        }
      />
      <VehicleTooltip vehicle={hover.vehicle} x={hover.x} y={hover.y} />
      <FlightTooltip
        aircraft={flightHover.aircraft}
        x={flightHover.x}
        y={flightHover.y}
      />
    </main>
  );
}
