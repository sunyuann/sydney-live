"use client";

import { useEffect, useLayoutEffect, useRef, useState } from "react";
import type { CityMood } from "@/lib/cityMood";
import { subscribeCityMood } from "@/lib/cityMood";
import { cesiumLookForMood } from "@/lib/cesium/atmosphere";
import {
  TILESET_GRADE_FRAGMENT,
  tilesetGradeForMood,
} from "@/lib/cesium/tilesetGrade";
import {
  appendWakePoint,
  drawCorridorHud,
  runwayHudStrokes,
  type WakeHudStroke,
  type WakePoint,
} from "@/lib/cesium/corridorOverlay";
import {
  corridorStrokesForPaint,
  getCorridorLinesVisible,
  setCorridorLinesVisible,
} from "@/lib/cesium/corridorVisibility";
import {
  hubEllipsoidM,
  spotEllipsoidM,
  sydneyEllipsoidHeight,
  vehicleEllipsoidM,
} from "@/lib/cesium/heights";
import { cesiumResolutionBudget } from "@/lib/cesium/resolution";
import { lineColorForRoute } from "@/lib/transit/colors";
import { CORRIDOR_ATTRIBUTION } from "@/lib/transit/corridors";
import { distanceMeters } from "@/lib/transit/kinematics";
import type { TimeOfDay } from "@/lib/cityMood";
import { PLANE_ICON_URL, SHIP_ICON_URL, vehicleIconUrl } from "@/lib/mapIcons";
import { beachTone } from "@/lib/beaches/normalize";
import { hazardTone } from "@/lib/traffic/normalize";
import { rfsTone } from "@/lib/rfs/normalize";
import { vesselSizePx } from "@/lib/vessels";
import type { BeachSite } from "@/lib/beaches/types";
import type { TrafficCamera, TrafficHazard } from "@/lib/traffic/types";
import type { RfsIncident } from "@/lib/rfs/normalize";
import type { StationObservation } from "@/lib/stations/parse";
import type { HarbourVessel } from "@/lib/vessels";
import { cesiumPoseForPreset, type CameraPreset } from "@/lib/cameraPresets";
import type { GlideVehicle } from "@/lib/transit/interpolate";
import type { ModeVisibility, TransitMode } from "@/lib/transit/types";
import type { Aircraft } from "@/lib/flights";
import { SYD_RUNWAYS } from "@/lib/flights";
import type { SpotReachability, SunsetSpot } from "@/lib/spots";
import { motionStore } from "@/lib/motion/store";
import {
  rainviewerTileImageUrl,
  rainviewerTileUrl,
  tileBounds,
  tilesCoveringBbox,
  type RadarSnapshot,
} from "@/lib/radar/select";
import { nextRadarPreloadIndex, radarFrameAt } from "@/lib/radar/playback";
import {
  chaseCameraPose,
  dampChasePose,
  followDampAlpha,
  resolveFollowFix,
  shouldCancelFollow,
  type ChaseCameraPose,
  type FollowTarget,
} from "@/lib/followCamera";
import {
  dashedRunwayPath,
  runwayPathsForFlow,
  type RunwayFlow,
} from "@/lib/flights/runways";
import { SYDNEY_BBOX } from "@/lib/sydney";
import { SYDNEY_HUBS, type TransitHub } from "@/lib/hubs";
import type { SharkDetection } from "@/lib/sharks/getSharks";
import { zoomCamera3d, type ZoomTarget } from "@/lib/cameraZoom";
import { waitForTilesetInitialView } from "@/lib/cesium/tilesReady";

interface CesiumSydneyProps {
  token: string;
  vehicles: GlideVehicle[];
  visibility: ModeVisibility;
  aircraft: Aircraft[];
  flightsVisible: boolean;
  spots: SunsetSpot[];
  reachability: Map<string, SpotReachability>;
  spotsVisible: boolean;
  selectedSpotId: string | null;
  weatherMoodEnabled: boolean;
  selectedVehicleId?: string | null;
  selectedFlightId?: string | null;
  highlightRoute?: string | null;
  highlightMode?: TransitMode | null;
  linesVisible?: boolean;
  cameraPreset?: CameraPreset | null;
  onSelectSpot: (id: string) => void;
  onSelectVehicle?: (vehicle: GlideVehicle | null) => void;
  onSelectFlight?: (craft: Aircraft | null) => void;
  onHoverVehicle: (vehicle: GlideVehicle | null, x: number, y: number) => void;
  onHoverFlight: (craft: Aircraft | null, x: number, y: number) => void;
  onFailed: (message: string) => void;
  onReady?: () => void;
  ships?: HarbourVessel[];
  shipsVisible?: boolean;
  cameras?: TrafficCamera[];
  hazards?: TrafficHazard[];
  beaches?: BeachSite[];
  incidents?: RfsIncident[];
  stations?: StationObservation[];
  selectedShipId?: number | null;
  onSelectShip?: (vessel: HarbourVessel | null) => void;
  onSelectCamera?: (camera: TrafficCamera | null) => void;
  onSelectHazard?: (hazard: TrafficHazard | null) => void;
  onSelectBeach?: (beach: BeachSite | null) => void;
  onHoverStation?: (
    station: StationObservation | null,
    x: number,
    y: number,
  ) => void;
  onSelectStation?: (station: StationObservation | null) => void;
  radarOn?: boolean;
  radar?: RadarSnapshot | null;
  radarFrameIndex?: number;
  hubs?: TransitHub[];
  hubsVisible?: boolean;
  sharks?: SharkDetection[];
  onSelectHub?: (hub: TransitHub | null) => void;
  onSelectIncident?: (incident: RfsIncident | null) => void;
  followTarget?: FollowTarget | null;
  onFollowCancel?: () => void;
  runwayFlow?: RunwayFlow;
  zoomRequest?: { nonce: number; target: import("@/lib/cameraZoom").ZoomTarget } | null;
}

type CesiumNS = typeof import("cesium");

function flyCesiumZoom(
  viewer: import("cesium").Viewer,
  Cesium: CesiumNS,
  target: ZoomTarget,
) {
  const pose = zoomCamera3d(target);
  viewer.camera.flyTo({
    destination: Cesium.Cartesian3.fromDegrees(pose.lng, pose.lat, pose.height),
    orientation: {
      heading: Cesium.Math.toRadians(pose.headingDeg),
      pitch: Cesium.Math.toRadians(pose.pitchDeg),
      roll: 0,
    },
    duration: pose.duration,
  });
}

function verdictColor(verdict: SpotReachability["verdict"] | undefined): string {
  switch (verdict) {
    case "golden":
      return "#ffb060";
    case "sunset":
      return "#f0a060";
    case "miss":
      return "#8a7060";
    default:
      return "#c8a888";
  }
}

export function CesiumSydney({
  token,
  vehicles,
  visibility,
  aircraft,
  flightsVisible,
  spots,
  reachability,
  spotsVisible,
  selectedSpotId,
  weatherMoodEnabled,
  selectedVehicleId = null,
  selectedFlightId = null,
  highlightRoute = null,
  highlightMode = null,
  linesVisible = false,
  cameraPreset = null,
  onSelectSpot,
  onSelectVehicle,
  onSelectFlight,
  onHoverVehicle,
  onHoverFlight,
  onFailed,
  onReady,
  ships = [],
  shipsVisible = false,
  cameras = [],
  hazards = [],
  beaches = [],
  incidents = [],
  stations = [],
  selectedShipId = null,
  onSelectShip,
  onSelectCamera,
  onSelectHazard,
  onSelectBeach,
  onHoverStation,
  onSelectStation,
  radarOn = false,
  radar = null,
  radarFrameIndex = 0,
  hubs = SYDNEY_HUBS,
  hubsVisible = false,
  sharks = [],
  onSelectHub,
  onSelectIncident,
  followTarget = null,
  onFollowCancel,
  runwayFlow = "unknown",
  zoomRequest = null,
}: CesiumSydneyProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const viewerRef = useRef<import("cesium").Viewer | null>(null);
  const cesiumRef = useRef<CesiumNS | null>(null);
  const moodRef = useRef<TimeOfDay>("day");
  const wakesRef = useRef(new Map<string, WakePoint[]>());
  const handlerRef = useRef<import("cesium").ScreenSpaceEventHandler | null>(
    null,
  );
  const [viewerReady, setViewerReady] = useState(false);
  const [hoveredVehicleId, setHoveredVehicleId] = useState<string | null>(null);
  const hoveredVehicleIdRef = useRef<string | null>(null);
  const paintHudRef = useRef<(() => void) | null>(null);

  const vehiclesRef = useRef(vehicles);
  const visibilityRef = useRef(visibility);
  const aircraftRef = useRef(aircraft);
  const flightsVisibleRef = useRef(flightsVisible);
  const spotsRef = useRef(spots);
  const reachRef = useRef(reachability);
  const spotsVisibleRef = useRef(spotsVisible);
  const selectedRef = useRef(selectedSpotId);
  const weatherRef = useRef(weatherMoodEnabled);
  const highlightRouteRef = useRef(highlightRoute);
  const highlightModeRef = useRef(highlightMode);
  const cameraPresetRef = useRef(cameraPreset);
  const hoverVRef = useRef(onHoverVehicle);
  const hoverFRef = useRef(onHoverFlight);
  const selectRef = useRef(onSelectSpot);
  const selectVRef = useRef(onSelectVehicle);
  const selectFRef = useRef(onSelectFlight);
  const shipsRef = useRef(ships);
  const shipsVisibleRef = useRef(shipsVisible);
  const camerasRef = useRef(cameras);
  const hazardsRef = useRef(hazards);
  const beachesRef = useRef(beaches);
  const incidentsRef = useRef(incidents);
  const stationsRef = useRef(stations);
  const selectedShipRef = useRef(selectedShipId);
  const selectShipRef = useRef(onSelectShip);
  const selectCamRef = useRef(onSelectCamera);
  const selectHazRef = useRef(onSelectHazard);
  const selectBeachRef = useRef(onSelectBeach);
  const hoverStationRef = useRef(onHoverStation);
  const selectStationRef = useRef(onSelectStation);
  const selectHubRef = useRef(onSelectHub);
  const selectIncidentRef = useRef(onSelectIncident);
  const linesVisibleRef = useRef(linesVisible);
  const radarLayerRef = useRef<import("cesium").ImageryLayer | null>(null);
  const radarCreditRef = useRef<import("cesium").Credit | null>(null);
  const radarPrimitivesRef = useRef<import("cesium").Primitive[]>([]);
  const radarImageCacheRef = useRef(
    new Map<string, { tile: { z: number; x: number; y: number }; img: HTMLImageElement }[]>(),
  );
  const followTargetRef = useRef(followTarget);
  const followCancelRef = useRef(onFollowCancel);
  const onReadyRef = useRef(onReady);
  const followPoseRef = useRef<ChaseCameraPose | null>(null);
  const runwayFlowRef = useRef(runwayFlow);

  setCorridorLinesVisible(linesVisible);

  useEffect(() => {
    vehiclesRef.current = vehicles;
    visibilityRef.current = visibility;
    aircraftRef.current = aircraft;
    flightsVisibleRef.current = flightsVisible;
    spotsRef.current = spots;
    reachRef.current = reachability;
    spotsVisibleRef.current = spotsVisible;
    selectedRef.current = selectedSpotId;
    weatherRef.current = weatherMoodEnabled;
    highlightRouteRef.current = highlightRoute;
    highlightModeRef.current = highlightMode;
    cameraPresetRef.current = cameraPreset;
    hoverVRef.current = onHoverVehicle;
    hoverFRef.current = onHoverFlight;
    selectRef.current = onSelectSpot;
    selectVRef.current = onSelectVehicle;
    selectFRef.current = onSelectFlight;
    shipsRef.current = ships;
    shipsVisibleRef.current = shipsVisible;
    camerasRef.current = cameras;
    hazardsRef.current = hazards;
    beachesRef.current = beaches;
    incidentsRef.current = incidents;
    stationsRef.current = stations;
    selectedShipRef.current = selectedShipId;
    selectShipRef.current = onSelectShip;
    selectCamRef.current = onSelectCamera;
    selectHazRef.current = onSelectHazard;
    selectBeachRef.current = onSelectBeach;
    hoverStationRef.current = onHoverStation;
    selectStationRef.current = onSelectStation;
    selectHubRef.current = onSelectHub;
    selectIncidentRef.current = onSelectIncident;
    linesVisibleRef.current = linesVisible;
    followTargetRef.current = followTarget;
    followCancelRef.current = onFollowCancel;
    runwayFlowRef.current = runwayFlow;
    onReadyRef.current = onReady;
  });

  useEffect(() => {
    const viewer = viewerRef.current;
    const Cesium = cesiumRef.current;
    if (!viewerReady || !viewer || viewer.isDestroyed() || !Cesium) return;
    let cancelled = false;
    const clearRadarPrimitives = () => {
      if (viewer.isDestroyed()) {
        radarPrimitivesRef.current = [];
        return;
      }
      for (const prim of radarPrimitivesRef.current) {
        viewer.scene.primitives.remove(prim);
      }
      radarPrimitivesRef.current = [];
    };
    const clearRadarCredit = () => {
      if (!radarCreditRef.current) return;
      viewer.creditDisplay.removeStaticCredit(radarCreditRef.current);
      radarCreditRef.current = null;
    };

    if (radarLayerRef.current && viewer.imageryLayers) {
      viewer.imageryLayers.remove(radarLayerRef.current, true);
      radarLayerRef.current = null;
    } else {
      radarLayerRef.current = null;
    }

    const frame = radar ? radarFrameAt(radar.frames, radarFrameIndex) ?? radar.latest : null;
    if (!radarOn || !radar || !frame) {
      clearRadarPrimitives();
      clearRadarCredit();
      if (viewer.scene.globe) viewer.scene.globe.show = false;
      radarImageCacheRef.current.clear();
      return;
    }

    const loadFrameImages = (path: string) => {
      const cached = radarImageCacheRef.current.get(path);
      if (cached?.length) return Promise.resolve(cached);
      const tiles = tilesCoveringBbox(SYDNEY_BBOX, radar.maxZoom);
      return Promise.all(
        tiles.map(
          (tile) =>
            new Promise<{ tile: { z: number; x: number; y: number }; img: HTMLImageElement } | null>(
              (resolve) => {
                const img = new Image();
                img.crossOrigin = "anonymous";
                img.onload = () => resolve({ tile, img });
                img.onerror = () => resolve(null);
                img.src = rainviewerTileImageUrl(
                  radar.host,
                  path,
                  tile.z,
                  tile.x,
                  tile.y,
                );
              },
            ),
        ),
      ).then((images) => {
        const ready = images.filter(
          (item): item is { tile: { z: number; x: number; y: number }; img: HTMLImageElement } =>
            Boolean(item),
        );
        if (ready.length) radarImageCacheRef.current.set(path, ready);
        return ready;
      });
    };

    const paintPrimitives = (
      images: { tile: { z: number; x: number; y: number }; img: HTMLImageElement }[],
    ) => {
      if (cancelled || viewer.isDestroyed()) return;
      const next: import("cesium").Primitive[] = [];
      for (const { tile, img } of images) {
        const bounds = tileBounds(tile.z, tile.x, tile.y);
        const primitive = new Cesium.Primitive({
          asynchronous: false,
          geometryInstances: new Cesium.GeometryInstance({
            geometry: new Cesium.RectangleGeometry({
              rectangle: Cesium.Rectangle.fromDegrees(
                bounds.west,
                bounds.south,
                bounds.east,
                bounds.north,
              ),
              height: sydneyEllipsoidHeight(380),
              granularity: Cesium.Math.toRadians(0.05),
              vertexFormat:
                Cesium.MaterialAppearance.MaterialSupport.TEXTURED.vertexFormat,
            }),
          }),
          appearance: new Cesium.MaterialAppearance({
            material: Cesium.Material.fromType("Image", {
              image: img,
              color: Cesium.Color.WHITE.withAlpha(0.30),
            }),
            translucent: true,
            closed: false,
          }),
        });
        viewer.scene.primitives.add(primitive);
        next.push(primitive);
      }
      const previous = radarPrimitivesRef.current;
      radarPrimitivesRef.current = next;
      for (const prim of previous) {
        viewer.scene.primitives.remove(prim);
      }
      viewer.scene.requestRender();
    };

    if (viewer.imageryLayers && viewer.scene.globe) {
      viewer.scene.globe.show = true;
      viewer.scene.globe.baseColor = Cesium.Color.TRANSPARENT;
      viewer.scene.globe.translucency.enabled = true;
      viewer.scene.globe.translucency.frontFaceAlpha = 0.15;
      const provider = new Cesium.UrlTemplateImageryProvider({
        url: rainviewerTileUrl(radar.host, frame.path),
        maximumLevel: radar.maxZoom,
        credit: radar.attribution,
      });
      const layer = viewer.imageryLayers.addImageryProvider(provider);
      layer.alpha = 0.38;
      radarLayerRef.current = layer;
    } else {
      void loadFrameImages(frame.path).then((images) => {
        if (cancelled || viewer.isDestroyed() || !images.length) return;
        paintPrimitives(images);
        const preloadIndex = nextRadarPreloadIndex(
          radarFrameIndex,
          radar.frames.length,
        );
        const preload = preloadIndex != null ? radar.frames[preloadIndex] : null;
        if (preload) void loadFrameImages(preload.path);
      });
    }
    if (!radarCreditRef.current) {
      const credit = new Cesium.Credit(radar.attribution, true);
      viewer.creditDisplay.addStaticCredit(credit);
      radarCreditRef.current = credit;
    }
    return () => {
      cancelled = true;
      if (viewer.isDestroyed()) return;
      if (radarLayerRef.current && viewer.imageryLayers) {
        viewer.imageryLayers.remove(radarLayerRef.current, true);
        radarLayerRef.current = null;
      }
    };
  }, [radarOn, radar, radarFrameIndex, viewerReady]);

  useEffect(() => {
    return () => {
      const viewer = viewerRef.current;
      if (!viewer || viewer.isDestroyed()) {
        radarPrimitivesRef.current = [];
        radarCreditRef.current = null;
        return;
      }
      for (const prim of radarPrimitivesRef.current) {
        viewer.scene.primitives.remove(prim);
      }
      radarPrimitivesRef.current = [];
      if (radarCreditRef.current) {
        viewer.creditDisplay.removeStaticCredit(radarCreditRef.current);
        radarCreditRef.current = null;
      }
    };
  }, []);

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    let cancelled = false;
    let unsubscribe: (() => void) | undefined;
    const wakes = wakesRef.current;

    (async () => {
      try {
        (window as Window & { CESIUM_BASE_URL?: string }).CESIUM_BASE_URL =
          "/cesium";
        const Cesium = await import("cesium");
        await import("cesium/Build/Cesium/Widgets/widgets.css");
        if (cancelled || !containerRef.current) return;

        Cesium.Ion.defaultAccessToken = token;
        cesiumRef.current = Cesium;

        const viewer = new Cesium.Viewer(containerRef.current, {
          animation: false,
          timeline: false,
          baseLayerPicker: false,
          geocoder: false,
          homeButton: false,
          sceneModePicker: false,
          navigationHelpButton: false,
          fullscreenButton: false,
          infoBox: false,
          selectionIndicator: false,
          shouldAnimate: true,
          globe: false,
          useBrowserRecommendedResolution: false,
        });
        if (viewer.scene.globe) viewer.scene.globe.show = false;
        const mobile =
          window.matchMedia("(max-width: 639px), (pointer: coarse)").matches;
        const budget = cesiumResolutionBudget(window.devicePixelRatio || 1, mobile);
        viewer.useBrowserRecommendedResolution = budget.useBrowserRecommendedResolution;
        viewer.resolutionScale = budget.resolutionScale;
        if (viewer.scene.globe) {
          viewer.scene.globe.maximumScreenSpaceError = mobile ? 2.4 : 2;
        }
        viewer.cesiumWidget.creditContainer.classList.add("sydney-cesium-credits");
        viewer.creditDisplay.addStaticCredit(
          new Cesium.Credit(CORRIDOR_ATTRIBUTION, true),
        );
        viewerRef.current = viewer;

        const tileset = await Cesium.createGooglePhotorealistic3DTileset({
          onlyUsingWithGoogleGeocoder: true,
        });
        if (cancelled || viewer.isDestroyed()) return;
        viewer.scene.primitives.add(tileset);
        tileset.maximumScreenSpaceError = mobile ? 24 : 16;

        const gradeShader = new Cesium.CustomShader({
          lightingModel: Cesium.LightingModel.UNLIT,
          uniforms: {
            u_exposure: { type: Cesium.UniformType.FLOAT, value: 1 },
            u_warm: { type: Cesium.UniformType.FLOAT, value: 0 },
            u_night: { type: Cesium.UniformType.FLOAT, value: 0 },
            u_dusk: { type: Cesium.UniformType.FLOAT, value: 0 },
            u_saturation: { type: Cesium.UniformType.FLOAT, value: 1 },
          },
          fragmentShaderText: TILESET_GRADE_FRAGMENT,
        });
        tileset.customShader = gradeShader;

        const initialPose = cesiumPoseForPreset(cameraPresetRef.current);
        viewer.camera.setView({
          destination: Cesium.Cartesian3.fromDegrees(
            initialPose.lng,
            initialPose.lat,
            initialPose.height,
          ),
          orientation: {
            heading: Cesium.Math.toRadians(initialPose.headingDeg),
            pitch: Cesium.Math.toRadians(initialPose.pitchDeg),
            roll: 0,
          },
        });
        setViewerReady(true);
        if (
          typeof window !== "undefined" &&
          new URLSearchParams(window.location.search).get("capture") === "1"
        ) {
          (
            window as Window & {
              __sydneyCapture?: {
                setPose: (pose: {
                  lng: number;
                  lat: number;
                  height: number;
                  headingDeg: number;
                  pitchDeg: number;
                }) => void;
                getPose: () => {
                  lng: number;
                  lat: number;
                  height: number;
                  headingDeg: number;
                  pitchDeg: number;
                } | null;
              };
            }
          ).__sydneyCapture = {
            setPose: (pose) => {
              if (viewer.isDestroyed()) return;
              viewer.camera.setView({
                destination: Cesium.Cartesian3.fromDegrees(
                  pose.lng,
                  pose.lat,
                  pose.height,
                ),
                orientation: {
                  heading: Cesium.Math.toRadians(pose.headingDeg),
                  pitch: Cesium.Math.toRadians(pose.pitchDeg),
                  roll: 0,
                },
              });
              viewer.scene.requestRender();
            },
            getPose: () => {
              if (viewer.isDestroyed()) return null;
              const carto = Cesium.Cartographic.fromCartesian(
                viewer.camera.positionWC,
              );
              return {
                lng: Cesium.Math.toDegrees(carto.longitude),
                lat: Cesium.Math.toDegrees(carto.latitude),
                height: carto.height,
                headingDeg: Cesium.Math.toDegrees(viewer.camera.heading),
                pitchDeg: Cesium.Math.toDegrees(viewer.camera.pitch),
              };
            },
          };
        }
        const tilesReady = await waitForTilesetInitialView(tileset, 36_000);
        if (cancelled || viewer.isDestroyed()) return;
        if (tilesReady) {
          onReadyRef.current?.();
        } else {
          const onLateTiles = () => {
            tileset.initialTilesLoaded.removeEventListener(onLateTiles);
            if (!cancelled && !viewer.isDestroyed()) onReadyRef.current?.();
          };
          tileset.initialTilesLoaded.addEventListener(onLateTiles);
        }
        viewer.scene.fog.enabled = true;
        viewer.scene.fog.density = 0.00028;
        if (viewer.scene.skyAtmosphere) {
          viewer.scene.skyAtmosphere.show = true;
        }

        const applyMood = (mood: CityMood) => {
          if (viewer.isDestroyed()) return;
          moodRef.current = mood.timeOfDay;
          viewer.clock.currentTime = Cesium.JulianDate.fromDate(mood.at);
          const look = cesiumLookForMood(mood);
          viewer.scene.fog.enabled = look.fogEnabled;
          viewer.scene.fog.density = look.fogDensity;
          if (viewer.scene.skyAtmosphere) {
            viewer.scene.skyAtmosphere.show = true;
            viewer.scene.skyAtmosphere.hueShift = look.hueShift;
            viewer.scene.skyAtmosphere.saturationShift = look.saturationShift;
            viewer.scene.skyAtmosphere.brightnessShift = look.brightnessShift;
          }
          viewer.scene.backgroundColor = Cesium.Color.fromCssColorString(
            mood.timeOfDay === "night"
              ? "#040814"
              : mood.timeOfDay === "dusk"
                ? "#0b1424"
                : mood.timeOfDay === "golden"
                  ? "#1a0e12"
                  : "#0b1520",
          );
          const grade = tilesetGradeForMood(mood);
          gradeShader.setUniform("u_exposure", grade.exposure);
          gradeShader.setUniform("u_warm", grade.warm);
          gradeShader.setUniform("u_night", grade.night);
          gradeShader.setUniform("u_dusk", grade.dusk);
          gradeShader.setUniform("u_saturation", grade.saturation);
        };
        unsubscribe = subscribeCityMood(applyMood);

        const handler = new Cesium.ScreenSpaceEventHandler(viewer.scene.canvas);
        handler.setInputAction(
          (movement: { endPosition: import("cesium").Cartesian2 }) => {
            const picked = viewer.scene.pick(movement.endPosition);
            const id = picked?.id?.id as string | undefined;
            const canvas = viewer.scene.canvas;
            const rect = canvas.getBoundingClientRect();
            const x = rect.left + movement.endPosition.x;
            const y = rect.top + movement.endPosition.y;
            if (!id) {
              hoveredVehicleIdRef.current = null;
              setHoveredVehicleId(null);
              hoverVRef.current(null, 0, 0);
              hoverFRef.current(null, 0, 0);
              hoverStationRef.current?.(null, 0, 0);
              canvas.style.cursor = "";
              return;
            }
            canvas.style.cursor = "pointer";
            const vehicleKey = id.startsWith("veh:")
              ? id.slice(4)
              : id.startsWith("rim:")
                ? id.slice(4)
                : id.startsWith("ferryhalo:")
                  ? id.slice(10)
                  : null;
            if (vehicleKey) {
              const v = vehiclesRef.current.find((item) => item.id === vehicleKey);
              hoveredVehicleIdRef.current = v?.id ?? null;
              setHoveredVehicleId(v?.id ?? null);
              hoverFRef.current(null, 0, 0);
              hoverVRef.current(v ?? null, x, y);
              return;
            }
            if (id.startsWith("flt:")) {
              const a = aircraftRef.current.find((item) => `flt:${item.id}` === id);
              hoveredVehicleIdRef.current = null;
              setHoveredVehicleId(null);
              hoverVRef.current(null, 0, 0);
              hoverFRef.current(a ?? null, x, y);
              hoverStationRef.current?.(null, 0, 0);
              return;
            }
            if (id.startsWith("bom:")) {
              const station = stationsRef.current.find(
                (item) => `bom:${item.id}` === id,
              );
              hoveredVehicleIdRef.current = null;
              setHoveredVehicleId(null);
              hoverVRef.current(null, 0, 0);
              hoverFRef.current(null, 0, 0);
              hoverStationRef.current?.(station ?? null, x, y);
              return;
            }
            hoveredVehicleIdRef.current = null;
            setHoveredVehicleId(null);
            hoverVRef.current(null, 0, 0);
            hoverFRef.current(null, 0, 0);
            hoverStationRef.current?.(null, 0, 0);
          },
          Cesium.ScreenSpaceEventType.MOUSE_MOVE,
        );
        handler.setInputAction(
          (click: { position: import("cesium").Cartesian2 }) => {
            const picked = viewer.scene.pick(click.position);
            const id = picked?.id?.id as string | undefined;
            if (id?.startsWith("spot:") || id?.startsWith("spotlabel:") || id?.startsWith("spothalo:")) {
              selectRef.current(id.slice(id.indexOf(":") + 1));
              return;
            }
            const vehicleKey = id?.startsWith("veh:")
              ? id.slice(4)
              : id?.startsWith("rim:")
                ? id.slice(4)
                : id?.startsWith("ferryhalo:")
                  ? id.slice(10)
                  : null;
            if (vehicleKey) {
              const v = vehiclesRef.current.find((item) => item.id === vehicleKey);
              selectVRef.current?.(v ?? null);
              return;
            }
            if (id?.startsWith("flt:")) {
              const a = aircraftRef.current.find((item) => `flt:${item.id}` === id);
              selectFRef.current?.(a ?? null);
              return;
            }
            if (id?.startsWith("ship:")) {
              const ship = shipsRef.current.find((item) => `ship:${item.mmsi}` === id);
              selectShipRef.current?.(ship ?? null);
              return;
            }
            if (id?.startsWith("cam:")) {
              const camera = camerasRef.current.find((item) => `cam:${item.id}` === id);
              selectCamRef.current?.(camera ?? null);
              return;
            }
            if (id?.startsWith("haz:")) {
              const hazard = hazardsRef.current.find((item) => `haz:${item.id}` === id);
              selectHazRef.current?.(hazard ?? null);
              return;
            }
            if (id?.startsWith("beach:")) {
              const beach = beachesRef.current.find((item) => `beach:${item.id}` === id);
              selectBeachRef.current?.(beach ?? null);
              return;
            }
            if (id?.startsWith("rfs:")) {
              const incident = incidentsRef.current.find((item) => `rfs:${item.id}` === id);
              selectIncidentRef.current?.(incident ?? null);
              return;
            }
            if (id?.startsWith("bom:")) {
              const station = stationsRef.current.find(
                (item) => `bom:${item.id}` === id,
              );
              const rect = viewer.scene.canvas.getBoundingClientRect();
              selectStationRef.current?.(station ?? null);
              hoverStationRef.current?.(
                station ?? null,
                rect.left + click.position.x,
                rect.top + click.position.y,
              );
              return;
            }
            if (
              id?.startsWith("hub:") ||
              id?.startsWith("hublabel:") ||
              id?.startsWith("hubstem:")
            ) {
              const hubId = id.slice(id.indexOf(":") + 1);
              const hub = SYDNEY_HUBS.find((item) => item.id === hubId);
              selectHubRef.current?.(hub ?? null);
            }
          },
          Cesium.ScreenSpaceEventType.LEFT_CLICK,
        );
        handler.setInputAction(
          (click: { position: import("cesium").Cartesian2 }) => {
            const picked = viewer.scene.pick(click.position);
            const id = picked?.id?.id as string | undefined;
            const zoom = (target: ZoomTarget) => {
              flyCesiumZoom(viewer, Cesium, target);
            };
            if (id?.startsWith("spot:") || id?.startsWith("spotlabel:") || id?.startsWith("spothalo:")) {
              const spot = spotsRef.current.find((item) => item.id === id.slice(id.indexOf(":") + 1));
              if (spot) {
                selectRef.current(spot.id);
                zoom({
                  kind: "spot",
                  id: spot.id,
                  lng: spot.lng,
                  lat: spot.lat,
                  aspect: spot.aspect,
                  zoom2d: spot.zoom,
                });
              }
              return;
            }
            const vehicleKey = id?.startsWith("veh:")
              ? id.slice(4)
              : id?.startsWith("rim:")
                ? id.slice(4)
                : id?.startsWith("ferryhalo:")
                  ? id.slice(10)
                  : null;
            if (vehicleKey) {
              const v = vehiclesRef.current.find((item) => item.id === vehicleKey);
              if (v) {
                selectVRef.current?.(v);
                zoom({
                  kind: "vehicle",
                  id: v.id,
                  lng: v.displayLng,
                  lat: v.displayLat,
                  headingDeg: v.displayBearing ?? v.bearing,
                });
              }
              return;
            }
            if (id?.startsWith("flt:")) {
              const a = aircraftRef.current.find((item) => `flt:${item.id}` === id);
              if (a) {
                selectFRef.current?.(a);
                zoom({
                  kind: "flight",
                  id: a.id,
                  lng: a.lng,
                  lat: a.lat,
                  headingDeg: a.headingDeg,
                  heightM: a.altitudeM,
                });
              }
              return;
            }
            if (id?.startsWith("ship:")) {
              const ship = shipsRef.current.find((item) => `ship:${item.mmsi}` === id);
              if (ship) {
                selectShipRef.current?.(ship);
                zoom({
                  kind: "ship",
                  id: String(ship.mmsi),
                  lng: ship.lon,
                  lat: ship.lat,
                  headingDeg: ship.headingDeg,
                });
              }
              return;
            }
            if (id?.startsWith("cam:")) {
              const camera = camerasRef.current.find((item) => `cam:${item.id}` === id);
              if (camera) {
                selectCamRef.current?.(camera);
                zoom({ kind: "camera", id: camera.id, lng: camera.lng, lat: camera.lat });
              }
              return;
            }
            if (id?.startsWith("haz:")) {
              const hazard = hazardsRef.current.find((item) => `haz:${item.id}` === id);
              if (hazard) {
                selectHazRef.current?.(hazard);
                zoom({ kind: "hazard", id: hazard.id, lng: hazard.lng, lat: hazard.lat });
              }
              return;
            }
            if (id?.startsWith("beach:")) {
              const beach = beachesRef.current.find((item) => `beach:${item.id}` === id);
              if (beach) {
                selectBeachRef.current?.(beach);
                zoom({ kind: "beach", id: beach.id, lng: beach.lng, lat: beach.lat });
              }
              return;
            }
            if (id?.startsWith("rfs:")) {
              const incident = incidentsRef.current.find((item) => `rfs:${item.id}` === id);
              if (incident) {
                selectIncidentRef.current?.(incident);
                zoom({
                  kind: "incident",
                  id: incident.id,
                  lng: incident.lng,
                  lat: incident.lat,
                });
              }
              return;
            }
            if (
              id?.startsWith("hub:") ||
              id?.startsWith("hublabel:") ||
              id?.startsWith("hubstem:")
            ) {
              const hubId = id.slice(id.indexOf(":") + 1);
              const hub = SYDNEY_HUBS.find((item) => item.id === hubId);
              if (hub) {
                selectHubRef.current?.(hub);
                zoom({ kind: "hub", id: hub.id, lng: hub.lng, lat: hub.lat });
              }
            }
          },
          Cesium.ScreenSpaceEventType.LEFT_DOUBLE_CLICK,
        );
        const clearHover = () => {
          hoveredVehicleIdRef.current = null;
          setHoveredVehicleId(null);
          hoverVRef.current(null, 0, 0);
          hoverFRef.current(null, 0, 0);
          hoverStationRef.current?.(null, 0, 0);
          viewer.scene.canvas.style.cursor = "";
        };
        viewer.scene.canvas.addEventListener("mouseleave", clearHover);
        handlerRef.current = handler;
        (
          viewer.scene.canvas as HTMLCanvasElement & {
            __clearHover?: () => void;
          }
        ).__clearHover = clearHover;
      } catch (err) {
        onFailed(err instanceof Error ? err.message : "Cesium failed to start");
      }
    })();

    return () => {
      cancelled = true;
      unsubscribe?.();
      handlerRef.current?.destroy();
      handlerRef.current = null;
      const viewer = viewerRef.current;
      const canvas = viewer?.scene.canvas as
        | (HTMLCanvasElement & { __clearHover?: () => void })
        | undefined;
      if (canvas?.__clearHover) {
        canvas.removeEventListener("mouseleave", canvas.__clearHover);
      }
      if (viewer && !viewer.isDestroyed()) viewer.destroy();
      viewerRef.current = null;
      wakes.clear();
      setViewerReady(false);
    };
    // Token is the only init input; live layers sync in the next effect.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [token]);

  useEffect(() => {
    const viewer = viewerRef.current;
    const Cesium = cesiumRef.current;
    if (!viewerReady || !viewer || viewer.isDestroyed() || !Cesium) return;

    const wanted = new Set<string>();

    const distanceFade = (position: import("cesium").Cartesian3) => {
      const distance = Cesium.Cartesian3.distance(
        viewer.camera.positionWC,
        position,
      );
      const scale =
        distance <= 2500
          ? 1
          : distance >= 18000
            ? 0.7
            : 1 - ((distance - 2500) / 15500) * 0.3;
      const alpha =
        distance <= 2500
          ? 1
          : distance >= 18000
            ? 0
            : distance <= 6000
              ? 1 - ((distance - 2500) / 3500) * 0.45
              : distance <= 12000
                ? 0.55 - ((distance - 6000) / 6000) * 0.3
                : 0.25 - ((distance - 12000) / 6000) * 0.25;
      return { scale, alpha };
    };

    const upsertBillboard = (
      id: string,
      lng: number,
      lat: number,
      height: number,
      image: string,
      color: string,
      headingDeg: number | null,
      width: number,
      billboardHeight: number,
      angleOffset = 0,
      alpha = 1,
      depthOverride = false,
    ) => {
      wanted.add(id);
      const position = Cesium.Cartesian3.fromDegrees(lng, lat, height);
      let existing = viewer.entities.getById(id);
      if (existing && !existing.billboard) {
        viewer.entities.remove(existing);
        existing = undefined;
      }
      const cameraHeadingDeg = Cesium.Math.toDegrees(viewer.camera.heading);
      const rotation = Cesium.Math.toRadians(
        cameraHeadingDeg - (headingDeg ?? 0) + angleOffset,
      );
      const fade = distanceFade(position);
      const tint = Cesium.Color.fromCssColorString(color).withAlpha(
        alpha * fade.alpha,
      );
      const depth = depthOverride ? Number.POSITIVE_INFINITY : 0;
      if (existing?.billboard) {
        existing.position = new Cesium.ConstantPositionProperty(position);
        existing.billboard.image = new Cesium.ConstantProperty(image);
        existing.billboard.rotation = new Cesium.ConstantProperty(rotation);
        existing.billboard.width = new Cesium.ConstantProperty(width * fade.scale);
        existing.billboard.height = new Cesium.ConstantProperty(
          billboardHeight * fade.scale,
        );
        existing.billboard.color = new Cesium.ConstantProperty(tint);
        existing.billboard.disableDepthTestDistance = new Cesium.ConstantProperty(
          depth,
        );
        existing.billboard.show = new Cesium.ConstantProperty(fade.alpha > 0.02);
        return;
      }
      viewer.entities.add({
        id,
        position,
        billboard: {
          image,
          width: width * fade.scale,
          height: billboardHeight * fade.scale,
          rotation,
          color: tint,
          disableDepthTestDistance: depth,
          verticalOrigin: Cesium.VerticalOrigin.CENTER,
          show: fade.alpha > 0.02,
        },
      });
    };

    const upsertPoint = (
      id: string,
      lng: number,
      lat: number,
      height: number,
      pixelSize: number,
      color: string,
      outline: string,
      alpha = 1,
      depthOverride = false,
    ) => {
      wanted.add(id);
      let existing = viewer.entities.getById(id);
      if (existing && !existing.point) {
        viewer.entities.remove(existing);
        existing = undefined;
      }
      const position = Cesium.Cartesian3.fromDegrees(lng, lat, height);
      const fade = distanceFade(position);
      const tint = Cesium.Color.fromCssColorString(color).withAlpha(
        alpha * fade.alpha,
      );
      const depth = depthOverride ? Number.POSITIVE_INFINITY : 0;
      if (existing?.point) {
        existing.position = new Cesium.ConstantPositionProperty(position);
        existing.point.pixelSize = new Cesium.ConstantProperty(
          pixelSize * fade.scale,
        );
        existing.point.color = new Cesium.ConstantProperty(tint);
        existing.point.outlineColor = new Cesium.ConstantProperty(
          outline === "none"
            ? Cesium.Color.TRANSPARENT
            : Cesium.Color.fromCssColorString(outline),
        );
        existing.point.outlineWidth = new Cesium.ConstantProperty(
          outline === "none" ? 0 : 1.15,
        );
        existing.point.disableDepthTestDistance = new Cesium.ConstantProperty(
          depth,
        );
        existing.point.show = new Cesium.ConstantProperty(fade.alpha > 0.02);
        return;
      }
      viewer.entities.add({
        id,
        position,
        point: {
          pixelSize: pixelSize * fade.scale,
          color: tint,
          outlineColor:
            outline === "none"
              ? Cesium.Color.TRANSPARENT
              : Cesium.Color.fromCssColorString(outline),
          outlineWidth: outline === "none" ? 0 : 1.15,
          disableDepthTestDistance: depth,
          show: fade.alpha > 0.02,
        },
      });
    };

    if (spotsVisible) {
      for (const spot of spots) {
        const selected = spot.id === selectedSpotId;
        const color = verdictColor(reachability.get(spot.id)?.verdict);
        upsertPoint(
          `spot:${spot.id}`,
          spot.lng,
          spot.lat,
          spotEllipsoidM(),
          selected ? 13 : 9,
          color,
          selected ? "#ffe2b0" : "#fff8ee",
          1,
          true,
        );
        upsertPoint(
          `spothalo:${spot.id}`,
          spot.lng,
          spot.lat,
          spotEllipsoidM() - 0.4,
          selected ? 22 : 15,
          selected ? "#ffb060" : color,
          "none",
          selected ? 0.34 : 0.2,
          true,
        );
        const labelId = `spotlabel:${spot.id}`;
        wanted.add(labelId);
        const labelPos = Cesium.Cartesian3.fromDegrees(
          spot.lng,
          spot.lat,
          spotEllipsoidM() + 16,
        );
        const existingLabel = viewer.entities.getById(labelId);
        const labelText = spot.name;
        if (existingLabel?.label) {
          existingLabel.position = new Cesium.ConstantPositionProperty(labelPos);
          existingLabel.label.text = new Cesium.ConstantProperty(labelText);
          existingLabel.label.fillColor = new Cesium.ConstantProperty(
            Cesium.Color.fromCssColorString(selected ? "#ffe2b0" : "#f4efe6"),
          );
          existingLabel.label.font = new Cesium.ConstantProperty(
            selected
              ? "13px IBM Plex Mono, monospace"
              : "11px IBM Plex Mono, monospace",
          );
          existingLabel.label.showBackground = new Cesium.ConstantProperty(selected);
          existingLabel.label.disableDepthTestDistance = new Cesium.ConstantProperty(
            Number.POSITIVE_INFINITY,
          );
        } else {
          if (existingLabel) viewer.entities.remove(existingLabel);
          viewer.entities.add({
            id: labelId,
            position: labelPos,
            label: {
              text: labelText,
              font: selected
                ? "13px IBM Plex Mono, monospace"
                : "11px IBM Plex Mono, monospace",
              fillColor: Cesium.Color.fromCssColorString(
                selected ? "#ffe2b0" : "#f4efe6",
              ),
              outlineColor: Cesium.Color.fromCssColorString("#14100c"),
              outlineWidth: 3,
              style: Cesium.LabelStyle.FILL_AND_OUTLINE,
              pixelOffset: new Cesium.Cartesian2(0, -18),
              disableDepthTestDistance: Number.POSITIVE_INFINITY,
              showBackground: selected,
              backgroundColor: Cesium.Color.fromCssColorString("rgba(28, 18, 10, 0.78)"),
              backgroundPadding: new Cesium.Cartesian2(7, 4),
            },
          });
        }
      }
    }

    const anySelection = Boolean(selectedVehicleId || selectedFlightId);
    const liveVehicles = motionStore.vehicles.length ? motionStore.vehicles : vehicles;
    const liveAircraft = motionStore.aircraft.length ? motionStore.aircraft : aircraft;
    for (const v of liveVehicles) {
      if (v.mode !== "bus" && v.delaySec >= 300) {
        upsertPoint(
          `delay:${v.id}`,
          v.displayLng,
          v.displayLat,
          vehicleEllipsoidM(v.mode as TransitMode) - 0.4,
          9.5,
          v.delaySec >= 480 ? "#c45c56" : "#d6a45a",
          "none",
          0.28,
          true,
        );
      }
      if (!visibility[v.mode as TransitMode]) continue;
      const selected = v.id === selectedVehicleId;
      const hovered = v.id === hoveredVehicleId;
      const emphasized = selected || hovered;
      const dim = anySelection && !selected ? 0.45 : 1;
      if (v.mode === "bus") {
        upsertBillboard(
          `veh:${v.id}`,
          v.displayLng,
          v.displayLat,
          vehicleEllipsoidM("bus"),
          vehicleIconUrl("bus", lineColorForRoute(v.route, v.mode)),
          "#ffffff",
          0,
          emphasized ? 11 : 8,
          emphasized ? 11 : 8,
          0,
          dim * 0.88,
          emphasized,
        );
        continue;
      }
      const ferry = v.mode === "ferry";
      if (ferry) {
        upsertPoint(
          `ferryhalo:${v.id}`,
          v.displayLng,
          v.displayLat,
          vehicleEllipsoidM("ferry") - 1,
          emphasized ? 11 : 8.2,
          "#0b1016",
          "none",
          0.55 * dim,
          emphasized,
        );
        upsertBillboard(
          `veh:${v.id}`,
          v.displayLng,
          v.displayLat,
          vehicleEllipsoidM("ferry"),
          vehicleIconUrl(v.mode, lineColorForRoute(v.route, v.mode)),
          "#ffffff",
          v.displayBearing ?? v.bearing,
          emphasized ? 16 : 12,
          emphasized ? 10 : 7.4,
          0,
          dim,
          emphasized,
        );
        continue;
      }
      const bearing = v.displayBearing ?? v.bearing;
      if (emphasized && bearing != null) {
        upsertBillboard(
          `veh:${v.id}`,
          v.displayLng,
          v.displayLat,
          vehicleEllipsoidM(v.mode as TransitMode),
          vehicleIconUrl(
            v.mode as "train" | "nsw_train" | "metro" | "light_rail",
            lineColorForRoute(v.route, v.mode),
          ),
          "#ffffff",
          bearing,
          13,
          5.2,
          90,
          dim,
          true,
        );
        continue;
      }
      upsertPoint(
        `veh:${v.id}`,
        v.displayLng,
        v.displayLat,
        vehicleEllipsoidM(v.mode as TransitMode),
        emphasized ? 7.5 : 5.5,
        lineColorForRoute(v.route, v.mode),
        "#0b1016",
        dim,
        emphasized,
      );
    }

    if (shipsVisible) {
      for (const ship of ships) {
        const selected = ship.mmsi === selectedShipId;
        upsertBillboard(
          `ship:${ship.mmsi}`,
          ship.lon,
          ship.lat,
          vehicleEllipsoidM("ferry"),
          SHIP_ICON_URL,
          "#ffffff",
          ship.headingDeg,
          selected ? vesselSizePx(ship.lengthM) + 3 : vesselSizePx(ship.lengthM),
          selected ? vesselSizePx(ship.lengthM) + 3 : vesselSizePx(ship.lengthM),
          0,
          0.92,
          selected,
        );
      }
    }
    for (const camera of cameras) {
      upsertPoint(`cam:${camera.id}`, camera.lng, camera.lat, spotEllipsoidM(), 4.2, "#e8d3b0", "#2a2118", 0.9, true);
    }
    for (const hazard of hazards) {
      const tone = hazardTone(hazard.kind);
      const color = tone === "crimson" ? "#c45c56" : tone === "amber" ? "#d6a45a" : "#969aa2";
      upsertPoint(`haz:${hazard.id}`, hazard.lng, hazard.lat, spotEllipsoidM(), 5.2, color, "#1a1410", 0.92, true);
    }
    for (const beach of beaches) {
      const tone = beachTone(beach.rating);
      const color = tone === "emerald" ? "#5ac496" : tone === "amber" ? "#d6a45a" : "#c45c56";
      upsertPoint(`beach:${beach.id}`, beach.lng, beach.lat, spotEllipsoidM(), 4, color, "#102018", 0.9, true);
    }
    for (const incident of incidents) {
      const tone = rfsTone(incident.category);
      const color = tone === "crimson" ? "#c45c56" : tone === "amber" ? "#d6a45a" : "#a89c8c";
      upsertPoint(`rfs:${incident.id}`, incident.lng, incident.lat, spotEllipsoidM(), 5.4, color, "#1a1410", 0.88, true);
    }
    for (const station of stations) {
      if (station.source !== "live") continue;
      upsertPoint(
        `bom:${station.id}`,
        station.lon,
        station.lat,
        spotEllipsoidM(),
        4.4,
        "#9ec4d4",
        "#1a2428",
        0.88,
        true,
      );
    }

    if (hubsVisible) {
      for (const hub of hubs) {
        const hubHeight = hubEllipsoidM();
        upsertPoint(`hub:${hub.id}`, hub.lng, hub.lat, hubHeight, 7.2, "#e8d3b0", "#2a2118", 0.96, true);
        const labelId = `hublabel:${hub.id}`;
        wanted.add(labelId);
        const labelPos = Cesium.Cartesian3.fromDegrees(hub.lng, hub.lat, hubHeight + 18);
        const existingLabel = viewer.entities.getById(labelId);
        if (existingLabel?.label) {
          existingLabel.position = new Cesium.ConstantPositionProperty(labelPos);
          existingLabel.label.text = new Cesium.ConstantProperty(hub.name);
          existingLabel.label.disableDepthTestDistance = new Cesium.ConstantProperty(
            Number.POSITIVE_INFINITY,
          );
        } else {
          if (existingLabel) viewer.entities.remove(existingLabel);
          viewer.entities.add({
            id: labelId,
            position: labelPos,
            label: {
              text: hub.name,
              font: "11px IBM Plex Mono, monospace",
              fillColor: Cesium.Color.fromCssColorString("#e8d3b0"),
              outlineColor: Cesium.Color.fromCssColorString("#14100c"),
              outlineWidth: 3,
              style: Cesium.LabelStyle.FILL_AND_OUTLINE,
              pixelOffset: new Cesium.Cartesian2(0, -14),
              disableDepthTestDistance: Number.POSITIVE_INFINITY,
              showBackground: false,
            },
          });
        }
        const stemId = `hubstem:${hub.id}`;
        wanted.add(stemId);
        const stemPositions = [
          Cesium.Cartesian3.fromDegrees(hub.lng, hub.lat, spotEllipsoidM()),
          Cesium.Cartesian3.fromDegrees(hub.lng, hub.lat, hubHeight),
        ];
        const existingStem = viewer.entities.getById(stemId);
        if (existingStem?.polyline) {
          existingStem.polyline.positions = new Cesium.ConstantProperty(stemPositions);
        } else {
          if (existingStem) viewer.entities.remove(existingStem);
          viewer.entities.add({
            id: stemId,
            polyline: {
              positions: stemPositions,
              width: 1.1,
              material: Cesium.Color.fromCssColorString("#e8d3b0").withAlpha(0.35),
            },
          });
        }
      }
    }
    for (const shark of sharks) {
      upsertPoint(`shark:${shark.id}`, shark.lng, shark.lat, spotEllipsoidM(), 4.2, "#8fb8c9", "#102028", 0.8, true);
    }

    if (flightsVisible) {
      for (const a of liveAircraft) {
        if (a.onGround) continue;
        upsertBillboard(
          `flt:${a.id}`,
          a.lng,
          a.lat,
          Math.max(40, a.altitudeM),
          PLANE_ICON_URL,
          "#F4EEE3",
          a.headingDeg,
          a.id === selectedFlightId ? 20 : 14,
          a.id === selectedFlightId ? 20 : 14,
          0,
          anySelection && a.id !== selectedFlightId ? 0.45 : 1,
          true,
        );
      }
    }

    const stale: string[] = [];
    for (const entity of viewer.entities.values) {
      if (entity.id && !wanted.has(entity.id)) stale.push(entity.id);
    }
    for (const id of stale) viewer.entities.removeById(id);
  }, [
    vehicles,
    visibility,
    aircraft,
    flightsVisible,
    spots,
    reachability,
    spotsVisible,
    selectedSpotId,
    weatherMoodEnabled,
    selectedVehicleId,
    selectedFlightId,
    hoveredVehicleId,
    viewerReady,
    ships,
    shipsVisible,
    cameras,
    hazards,
    beaches,
    incidents,
    stations,
    selectedShipId,
    hubs,
    hubsVisible,
    sharks,
  ]);

  useEffect(() => {
    const viewer = viewerRef.current;
    const Cesium = cesiumRef.current;
    if (!viewer || viewer.isDestroyed() || !Cesium || !zoomRequest) return;
    if (followTargetRef.current) return;
    flyCesiumZoom(viewer, Cesium, zoomRequest.target);
  }, [zoomRequest]);

  useEffect(() => {
    const viewer = viewerRef.current;
    const Cesium = cesiumRef.current;
    if (!viewerReady || !viewer || viewer.isDestroyed() || !Cesium || !cameraPreset) {
      return;
    }
    if (followTargetRef.current) return;
    if (zoomRequest) return;
    wakesRef.current.clear();
    const pose = cesiumPoseForPreset(cameraPreset);
    viewer.camera.flyTo({
      destination: Cesium.Cartesian3.fromDegrees(
        pose.lng,
        pose.lat,
        pose.height,
      ),
      orientation: {
        heading: Cesium.Math.toRadians(pose.headingDeg),
        pitch: Cesium.Math.toRadians(pose.pitchDeg),
        roll: 0,
      },
      duration: 1.8,
    });
  }, [cameraPreset, viewerReady, zoomRequest]);


  useEffect(() => {
    const viewer = viewerRef.current;
    const Cesium = cesiumRef.current;
    if (!viewerReady || !viewer || viewer.isDestroyed() || !Cesium) return;
    if (!followTarget) {
      followPoseRef.current = null;
      return;
    }
    viewer.camera.cancelFlight();
    let raf = 0;
    let last = performance.now();
    const canvas = viewer.scene.canvas;
    const cancelFromUser = (reason: "drag" | "zoom") => {
      if (
        shouldCancelFollow({
          reason,
          userInitiated: true,
        })
      ) {
        followCancelRef.current?.();
      }
    };
    const onPointer = () => cancelFromUser("drag");
    const onWheel = () => cancelFromUser("zoom");
    canvas.addEventListener("pointerdown", onPointer);
    canvas.addEventListener("wheel", onWheel, { passive: true });
    canvas.addEventListener("touchstart", onPointer, { passive: true });

    const tick = (now: number) => {
      const target = followTargetRef.current;
      if (!target || viewer.isDestroyed()) return;
      const liveVehicles = motionStore.vehicles.length
        ? motionStore.vehicles
        : vehiclesRef.current;
      const liveAircraft = motionStore.aircraft.length
        ? motionStore.aircraft
        : aircraftRef.current;
      const liveShips = motionStore.ships.length
        ? motionStore.ships
        : shipsRef.current;
      const fix = resolveFollowFix(target, liveVehicles, liveAircraft, liveShips);
      if (fix) {
        const desired = chaseCameraPose(fix, target.kind);
        const current = followPoseRef.current ?? desired;
        const next = dampChasePose(
          current,
          desired,
          followDampAlpha(target.kind, now - last),
        );
        followPoseRef.current = next;
        viewer.camera.setView({
          destination: Cesium.Cartesian3.fromDegrees(next.lng, next.lat, next.height),
          orientation: {
            heading: Cesium.Math.toRadians(next.headingDeg),
            pitch: Cesium.Math.toRadians(next.pitchDeg),
            roll: 0,
          },
        });
      }
      last = now;
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(raf);
      canvas.removeEventListener("pointerdown", onPointer);
      canvas.removeEventListener("wheel", onWheel);
      canvas.removeEventListener("touchstart", onPointer);
    };
  }, [followTarget, viewerReady]);

  useEffect(() => {
    const viewer = viewerRef.current;
    const Cesium = cesiumRef.current;
    const canvas = canvasRef.current;
    if (!viewerReady || !viewer || viewer.isDestroyed() || !Cesium || !canvas) {
      return;
    }

    const remember = (
      id: string,
      lng: number,
      lat: number,
      height: number,
      kind: "ground" | "flight",
    ) => {
      const prev = wakesRef.current.get(id) ?? [];
      wakesRef.current.set(
        id,
        appendWakePoint(
          prev,
          { lng, lat, height, t: performance.now() },
          kind,
        ),
      );
    };

    const paint = () => {
      if (viewer.isDestroyed()) return;
      const ctx = canvas.getContext("2d");
      if (!ctx) return;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const width = canvas.clientWidth;
      const height = canvas.clientHeight;
      if (canvas.width !== Math.round(width * dpr) || canvas.height !== Math.round(height * dpr)) {
        canvas.width = Math.round(width * dpr);
        canvas.height = Math.round(height * dpr);
      }
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      const live = new Set<string>();
      const wakes: WakeHudStroke[] = [];
      const visibilityNow = visibilityRef.current;
      const liveVehicles = motionStore.vehicles.length
        ? motionStore.vehicles
        : vehiclesRef.current;
      for (const vehicle of liveVehicles) {
        const entity = viewer.entities.getById(`veh:${vehicle.id}`);
        if (entity) {
          entity.position = new Cesium.ConstantPositionProperty(
            Cesium.Cartesian3.fromDegrees(
              vehicle.displayLng,
              vehicle.displayLat,
              vehicleEllipsoidM(vehicle.mode as TransitMode),
            ),
          );
        }
        if (vehicle.mode === "bus" || !visibilityNow[vehicle.mode as TransitMode]) {
          continue;
        }
        const emphasized =
          vehicle.id === selectedVehicleId ||
          vehicle.id === hoveredVehicleIdRef.current;
        if (!emphasized) continue;
        live.add(vehicle.id);
        remember(
          vehicle.id,
          vehicle.displayLng,
          vehicle.displayLat,
          vehicleEllipsoidM(vehicle.mode as TransitMode),
          "ground",
        );
        const points = wakesRef.current.get(vehicle.id) ?? [];
        if (points.length >= 2) {
          wakes.push({
            color: lineColorForRoute(vehicle.route, vehicle.mode),
            points,
            selected: vehicle.id === selectedVehicleId,
            kind: "ground",
          });
        }
      }
      if (flightsVisibleRef.current) {
        const liveCraft = motionStore.aircraft.length
          ? motionStore.aircraft
          : aircraftRef.current;
        for (const craft of liveCraft) {
          if (craft.onGround) continue;
          const entity = viewer.entities.getById(`flt:${craft.id}`);
          if (entity) {
            entity.position = new Cesium.ConstantPositionProperty(
              Cesium.Cartesian3.fromDegrees(
                craft.lng,
                craft.lat,
                Math.max(40, craft.altitudeM),
              ),
            );
          }
          const id = `flt:${craft.id}`;
          if (craft.id !== selectedFlightId && liveCraft.length > 18) continue;
          live.add(id);
          remember(id, craft.lng, craft.lat, Math.max(40, craft.altitudeM), "flight");
          const points = wakesRef.current.get(id) ?? [];
          if (points.length >= 2) {
            wakes.push({
              color: "#f0e6d4",
              points,
              selected: craft.id === selectedFlightId,
              kind: "flight",
            });
          }
        }
      }
      if (shipsVisibleRef.current && selectedShipRef.current != null) {
        const ship = shipsRef.current.find((item) => item.mmsi === selectedShipRef.current);
        if (ship) {
          const id = `ship:${ship.mmsi}`;
          live.add(id);
          remember(id, ship.lon, ship.lat, vehicleEllipsoidM("ferry"), "ground");
          const points = wakesRef.current.get(id) ?? [];
          if (points.length >= 2) {
            wakes.push({
              color: "#f3e6cc",
              points,
              selected: true,
              kind: "ground",
            });
          }
        }
      }
      for (const id of [...wakesRef.current.keys()]) {
        if (!live.has(id)) wakesRef.current.delete(id);
      }

      const highlightRouteNow = highlightRouteRef.current;
      const highlightModeNow = highlightModeRef.current;
      const linesOn = Boolean(linesVisibleRef.current) && getCorridorLinesVisible();
      canvas.dataset.lines = linesOn ? "on" : "off";
      const strokes = linesOn
        ? corridorStrokesForPaint(
            visibilityNow,
            true,
            highlightRouteNow,
            highlightModeNow,
            moodRef.current,
          )
        : highlightRouteNow
          ? corridorStrokesForPaint(
              visibilityNow,
              false,
              highlightRouteNow,
              highlightModeNow,
              moodRef.current,
            )
          : [];
      const camera = viewer.camera.positionCartographic;
      const cameraHeight = camera?.height ?? 0;
      const nearAirport =
        cameraPresetRef.current?.id === "airport" ||
        (camera != null &&
          cameraHeight < 2400 &&
          distanceMeters(
            Cesium.Math.toDegrees(camera.longitude),
            Cesium.Math.toDegrees(camera.latitude),
            151.177,
            -33.946,
          ) < 7000);
      drawCorridorHud(
        Cesium,
        viewer.scene,
        ctx,
        [
          ...strokes,
          ...(flightsVisibleRef.current && nearAirport
            ? runwayHudStrokes(
                cameraPresetRef.current?.id === "airport"
                  ? runwayPathsForFlow(runwayFlowRef.current).flatMap((path) =>
                      dashedRunwayPath(path),
                    )
                  : SYD_RUNWAYS,
              )
            : []),
        ],
        wakes,
      );

      const cameraHeadingDeg = Cesium.Math.toDegrees(viewer.camera.heading);
      for (const vehicle of liveVehicles) {
        if (vehicle.mode === "bus" || vehicle.mode === "ferry") continue;
        const bearing = vehicle.displayBearing ?? vehicle.bearing;
        if (bearing == null) continue;
        const entity = viewer.entities.getById(`veh:${vehicle.id}`);
        if (!entity?.billboard) continue;
        entity.billboard.rotation = new Cesium.ConstantProperty(
          Cesium.Math.toRadians(cameraHeadingDeg - bearing + 90),
        );
      }
    };

    paintHudRef.current = paint;
    viewer.scene.postRender.addEventListener(paint);
    paint();
    viewer.scene.requestRender();
    return () => {
      paintHudRef.current = null;
      if (!viewer.isDestroyed()) {
        viewer.scene.postRender.removeEventListener(paint);
      }
    };
  }, [
    viewerReady,
    selectedVehicleId,
    selectedFlightId,
    linesVisible,
    highlightRoute,
    highlightMode,
  ]);

  useLayoutEffect(() => {
    linesVisibleRef.current = linesVisible;
    setCorridorLinesVisible(linesVisible);
    const canvas = canvasRef.current;
    const viewer = viewerRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (ctx) {
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.clearRect(0, 0, canvas.width, canvas.height);
    }
    canvas.dataset.lines = linesVisible ? "on" : "off";
    paintHudRef.current?.();
    if (viewer && !viewer.isDestroyed()) viewer.scene.requestRender();
  }, [linesVisible, highlightRoute, highlightMode, selectedVehicleId, hoveredVehicleId]);

  return (
    <div className="absolute inset-0 h-full w-full">
      <div
        ref={containerRef}
        className="absolute inset-0 h-full w-full"
        role="img"
        aria-label="Photorealistic 3D view of Sydney"
      />
      <canvas
        ref={canvasRef}
        className="pointer-events-none absolute inset-0 h-full w-full"
        aria-hidden
      />
    </div>
  );
}
