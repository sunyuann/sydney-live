"use client";

import { useEffect, useRef, useState } from "react";
import type { CityMood } from "@/lib/cityMood";
import { subscribeCityMood } from "@/lib/cityMood";
import { cesiumLookForMood } from "@/lib/cesium/atmosphere";
import {
  TILESET_GRADE_FRAGMENT,
  tilesetGradeForMood,
} from "@/lib/cesium/tilesetGrade";
import { syncCorridorOverlay } from "@/lib/cesium/corridorOverlay";
import {
  spotEllipsoidM,
  sydneyEllipsoidHeight,
  vehicleEllipsoidM,
} from "@/lib/cesium/heights";
import { lineColorForRoute } from "@/lib/transit/colors";
import { corridorLines, densifyCorridorPath } from "@/lib/transit/corridors";
import { PLANE_ICON_URL, vehicleIconUrl } from "@/lib/mapIcons";
import type { CameraPreset } from "@/lib/cameraPresets";
import type { GlideVehicle } from "@/lib/transit/interpolate";
import type { ModeVisibility, TransitMode } from "@/lib/transit/types";
import type { Aircraft } from "@/lib/flights";
import { SYD_RUNWAYS } from "@/lib/flights";
import type { SpotReachability, SunsetSpot } from "@/lib/spots";
import { SYDNEY } from "@/lib/sydney";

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
  cameraPreset?: CameraPreset | null;
  onSelectSpot: (id: string) => void;
  onSelectVehicle?: (vehicle: GlideVehicle | null) => void;
  onSelectFlight?: (craft: Aircraft | null) => void;
  onHoverVehicle: (vehicle: GlideVehicle | null, x: number, y: number) => void;
  onHoverFlight: (craft: Aircraft | null, x: number, y: number) => void;
  onFailed: (message: string) => void;
}

type CesiumNS = typeof import("cesium");

function densifyRunway(path: [number, number][]): [number, number][] {
  return densifyCorridorPath(path, 80);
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
  cameraPreset = null,
  onSelectSpot,
  onSelectVehicle,
  onSelectFlight,
  onHoverVehicle,
  onHoverFlight,
  onFailed,
}: CesiumSydneyProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const viewerRef = useRef<import("cesium").Viewer | null>(null);
  const cesiumRef = useRef<CesiumNS | null>(null);
  const corridorsRef = useRef<import("cesium").PointPrimitiveCollection | null>(
    null,
  );
  const handlerRef = useRef<import("cesium").ScreenSpaceEventHandler | null>(
    null,
  );
  const [viewerReady, setViewerReady] = useState(false);

  const vehiclesRef = useRef(vehicles);
  const visibilityRef = useRef(visibility);
  const aircraftRef = useRef(aircraft);
  const flightsVisibleRef = useRef(flightsVisible);
  const spotsRef = useRef(spots);
  const reachRef = useRef(reachability);
  const spotsVisibleRef = useRef(spotsVisible);
  const selectedRef = useRef(selectedSpotId);
  const weatherRef = useRef(weatherMoodEnabled);
  const trailsRef = useRef(new Map<string, [number, number, number][]>());
  const hoverVRef = useRef(onHoverVehicle);
  const hoverFRef = useRef(onHoverFlight);
  const selectRef = useRef(onSelectSpot);
  const selectVRef = useRef(onSelectVehicle);
  const selectFRef = useRef(onSelectFlight);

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
    hoverVRef.current = onHoverVehicle;
    hoverFRef.current = onHoverFlight;
    selectRef.current = onSelectSpot;
    selectVRef.current = onSelectVehicle;
    selectFRef.current = onSelectFlight;
  });

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    let cancelled = false;
    let unsubscribe: (() => void) | undefined;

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
        });
        if (viewer.scene.globe) viewer.scene.globe.show = false;
        viewer.cesiumWidget.creditContainer.setAttribute(
          "style",
          "opacity:0.55;font-size:10px;",
        );
        viewerRef.current = viewer;

        const tileset = await Cesium.createGooglePhotorealistic3DTileset({
          onlyUsingWithGoogleGeocoder: true,
        });
        if (cancelled || viewer.isDestroyed()) return;
        viewer.scene.primitives.add(tileset);
        const corridorOverlay = new Cesium.PointPrimitiveCollection();
        viewer.scene.primitives.add(corridorOverlay);
        corridorsRef.current = corridorOverlay;
        setViewerReady(true);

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

        const hero = SYDNEY.cesiumHero;
        viewer.camera.setView({
          destination: Cesium.Cartesian3.fromDegrees(
            hero.lng,
            hero.lat,
            hero.height,
          ),
          orientation: {
            heading: Cesium.Math.toRadians(hero.headingDeg),
            pitch: Cesium.Math.toRadians(hero.pitchDeg),
            roll: 0,
          },
        });
        viewer.scene.fog.enabled = true;
        viewer.scene.fog.density = 0.00028;
        if (viewer.scene.skyAtmosphere) {
          viewer.scene.skyAtmosphere.show = true;
        }

        const applyMood = (mood: CityMood) => {
          if (viewer.isDestroyed()) return;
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
              : mood.timeOfDay === "golden" || mood.timeOfDay === "dusk"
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
              hoverVRef.current(null, 0, 0);
              hoverFRef.current(null, 0, 0);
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
              hoverFRef.current(null, 0, 0);
              hoverVRef.current(v ?? null, x, y);
              return;
            }
            if (id.startsWith("flt:")) {
              const a = aircraftRef.current.find((item) => `flt:${item.id}` === id);
              hoverVRef.current(null, 0, 0);
              hoverFRef.current(a ?? null, x, y);
              return;
            }
            hoverVRef.current(null, 0, 0);
            hoverFRef.current(null, 0, 0);
          },
          Cesium.ScreenSpaceEventType.MOUSE_MOVE,
        );
        handler.setInputAction(
          (click: { position: import("cesium").Cartesian2 }) => {
            const picked = viewer.scene.pick(click.position);
            const id = picked?.id?.id as string | undefined;
            if (id?.startsWith("spot:")) {
              selectRef.current(id.slice(5));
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
            }
          },
          Cesium.ScreenSpaceEventType.LEFT_CLICK,
        );
        handlerRef.current = handler;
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
      if (viewer && !viewer.isDestroyed()) viewer.destroy();
      viewerRef.current = null;
      corridorsRef.current = null;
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

    const overlay = corridorsRef.current;
    if (overlay) {
      const selectedVehicle = highlightRoute
        ? vehicles.find((item) => item.route === highlightRoute)
        : null;
      syncCorridorOverlay(Cesium, overlay, corridorLines(visibility), {
        highlightRoute,
        highlightMode: selectedVehicle?.mode ?? null,
      });
      viewer.scene.primitives.raiseToTop(overlay);
    }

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
    ) => {
      wanted.add(id);
      const position = Cesium.Cartesian3.fromDegrees(lng, lat, height);
      const existing = viewer.entities.getById(id);
      const rotation = Cesium.Math.toRadians(-(headingDeg ?? 0) + angleOffset);
      const tint = Cesium.Color.fromCssColorString(color).withAlpha(alpha);
      if (existing) {
        existing.position = new Cesium.ConstantPositionProperty(position);
        if (existing.billboard) {
          existing.billboard.rotation = new Cesium.ConstantProperty(rotation);
          existing.billboard.width = new Cesium.ConstantProperty(width);
          existing.billboard.height = new Cesium.ConstantProperty(billboardHeight);
          existing.billboard.color = new Cesium.ConstantProperty(tint);
          existing.billboard.disableDepthTestDistance =
            new Cesium.ConstantProperty(Number.POSITIVE_INFINITY);
        }
        return;
      }
      viewer.entities.add({
        id,
        position,
        billboard: {
          image,
          width,
          height: billboardHeight,
          rotation,
          color: tint,
          disableDepthTestDistance: Number.POSITIVE_INFINITY,
          verticalOrigin: Cesium.VerticalOrigin.CENTER,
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
    ) => {
      wanted.add(id);
      const existing = viewer.entities.getById(id);
      const position = Cesium.Cartesian3.fromDegrees(lng, lat, height);
      const tint = Cesium.Color.fromCssColorString(color).withAlpha(alpha);
      if (existing) {
        existing.position = new Cesium.ConstantPositionProperty(position);
        if (existing.point) {
          existing.point.pixelSize = new Cesium.ConstantProperty(pixelSize);
          existing.point.color = new Cesium.ConstantProperty(tint);
          existing.point.disableDepthTestDistance = new Cesium.ConstantProperty(
            Number.POSITIVE_INFINITY,
          );
        }
        return;
      }
      viewer.entities.add({
        id,
        position,
        point: {
          pixelSize,
          color: tint,
          outlineColor:
            outline === "none"
              ? Cesium.Color.TRANSPARENT
              : Cesium.Color.fromCssColorString(outline),
          outlineWidth: outline === "none" ? 0 : 1.2,
          disableDepthTestDistance: Number.POSITIVE_INFINITY,
        },
      });
    };

    if (flightsVisible) {
      SYD_RUNWAYS.forEach((path, i) => {
        const dense = path.length >= 2 ? densifyRunway(path) : path;
        dense.forEach(([lng, lat], j) => {
          upsertPoint(
            `rwy:${i}:${j}`,
            lng,
            lat,
            sydneyEllipsoidHeight(6),
            3.2,
            "#e8dcc4",
            "none",
            0.7,
          );
        });
      });
    }

    if (spotsVisible) {
      for (const spot of spots) {
        const selected = spot.id === selectedSpotId;
        upsertPoint(
          `spot:${spot.id}`,
          spot.lng,
          spot.lat,
          spotEllipsoidM(),
          selected ? 7 : 3.6,
          verdictColor(reachability.get(spot.id)?.verdict),
          "#fff8ee",
        );
      }
    }

    const anySelection = Boolean(selectedVehicleId || selectedFlightId);
    for (const v of vehicles) {
      if (!visibility[v.mode as TransitMode]) continue;
      const selected = v.id === selectedVehicleId;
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
          selected ? 11 : 8,
          selected ? 11 : 8,
          0,
          dim * 0.88,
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
          selected ? 11 : 8.2,
          "#0b1016",
          "none",
          0.55 * dim,
        );
        upsertBillboard(
          `veh:${v.id}`,
          v.displayLng,
          v.displayLat,
          vehicleEllipsoidM("ferry"),
          vehicleIconUrl(v.mode, lineColorForRoute(v.route, v.mode)),
          "#ffffff",
          v.displayBearing ?? v.bearing,
          selected ? 16 : 12,
          selected ? 10 : 7.4,
          0,
          dim,
        );
        continue;
      }
      // Billboard capsules use the same always-on-top path as ferries.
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
        v.displayBearing ?? v.bearing,
        selected ? 20 : 16,
        selected ? 8 : 6.2,
        90,
        dim,
      );
    }

    if (flightsVisible) {
      const liveIds = new Set<string>();
      for (const a of aircraft) {
        if (a.onGround) continue;
        liveIds.add(a.id);
        const height = Math.max(40, a.altitudeM);
        const prev = trailsRef.current.get(a.id) ?? [];
        const last = prev[prev.length - 1];
        const moved = !last || last[0] !== a.lng || last[1] !== a.lat;
        const point: [number, number, number] = [a.lng, a.lat, height];
        const next: [number, number, number][] = moved
          ? [...prev, point].slice(-8)
          : prev;
        trailsRef.current.set(a.id, next);
        const heading = ((a.headingDeg ?? 0) * Math.PI) / 180;
        const km = 8.4;
        const dLat = (Math.cos(heading) * km) / 110.54;
        const dLng =
          (Math.sin(heading) * km) /
          (111.32 * Math.max(0.2, Math.cos((a.lat * Math.PI) / 180)));
        const trail: [number, number, number][] =
          next.length >= 2
            ? next
            : [
                [a.lng - dLng, a.lat - dLat, height],
                [a.lng, a.lat, height],
              ];
        if (trail.length >= 2) {
          trail.forEach(([lng, lat, h], index) => {
            upsertPoint(
              `trl:${a.id}:${index}`,
              lng,
              lat,
              h,
              a.id === selectedFlightId ? 3.4 : 2.4,
              a.id === selectedFlightId ? "#ffe8c0" : "#e8e0d2",
              "none",
              a.id === selectedFlightId ? 0.8 : 0.5,
            );
          });
        }
        upsertBillboard(
          `flt:${a.id}`,
          a.lng,
          a.lat,
          height,
          PLANE_ICON_URL,
          "#F4EEE3",
          a.headingDeg,
          a.id === selectedFlightId ? 20 : 14,
          a.id === selectedFlightId ? 20 : 14,
          0,
          anySelection && a.id !== selectedFlightId ? 0.45 : 1,
        );
      }
      for (const id of [...trailsRef.current.keys()]) {
        if (!liveIds.has(id)) trailsRef.current.delete(id);
      }
    } else {
      trailsRef.current.clear();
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
    highlightRoute,
    viewerReady,
  ]);

  useEffect(() => {
    const viewer = viewerRef.current;
    const Cesium = cesiumRef.current;
    if (!viewer || viewer.isDestroyed() || !Cesium || !selectedSpotId) return;
    const deep =
      typeof window !== "undefined" &&
      new URLSearchParams(window.location.search).get("spot");
    // First selected id from a deep link still flies; user picks always fly.
    const spot = spots.find((s) => s.id === selectedSpotId);
    if (!spot) return;
    if (!deep && selectedSpotId) {
      /* user selection — fly */
    }
    viewer.camera.flyTo({
      destination: Cesium.Cartesian3.fromDegrees(spot.lng, spot.lat, 980),
      orientation: {
        heading: Cesium.Math.toRadians(
          spot.aspect.includes("ocean") ? 220 : 200,
        ),
        pitch: Cesium.Math.toRadians(-32),
        roll: 0,
      },
      duration: 1.6,
    });
  }, [selectedSpotId, spots]);

  useEffect(() => {
    const viewer = viewerRef.current;
    const Cesium = cesiumRef.current;
    if (!viewer || viewer.isDestroyed() || !Cesium || !cameraPreset) return;
    viewer.camera.flyTo({
      destination: Cesium.Cartesian3.fromDegrees(
        cameraPreset.cesium.lng,
        cameraPreset.cesium.lat,
        cameraPreset.cesium.height,
      ),
      orientation: {
        heading: Cesium.Math.toRadians(cameraPreset.cesium.headingDeg),
        pitch: Cesium.Math.toRadians(cameraPreset.cesium.pitchDeg),
        roll: 0,
      },
      duration: 1.8,
    });
  }, [cameraPreset]);

  const flownVehicleId = useRef<string | null>(null);
  useEffect(() => {
    const viewer = viewerRef.current;
    const Cesium = cesiumRef.current;
    if (!viewer || viewer.isDestroyed() || !Cesium) return;
    if (!selectedVehicleId) {
      flownVehicleId.current = null;
      return;
    }
    if (flownVehicleId.current === selectedVehicleId) return;
    const vehicle = vehiclesRef.current.find((item) => item.id === selectedVehicleId);
    if (!vehicle) return;
    flownVehicleId.current = selectedVehicleId;
    viewer.camera.flyTo({
      destination: Cesium.Cartesian3.fromDegrees(
        vehicle.displayLng,
        vehicle.displayLat,
        720,
      ),
      orientation: {
        heading: Cesium.Math.toRadians(vehicle.displayBearing ?? vehicle.bearing ?? 320),
        pitch: Cesium.Math.toRadians(-18),
        roll: 0,
      },
      duration: 1.5,
    });
  }, [selectedVehicleId]);

  return (
    <div
      ref={containerRef}
      className="absolute inset-0 h-full w-full"
      role="img"
      aria-label="Photorealistic 3D view of Sydney"
    />
  );
}
