"use client";

import { useEffect, useRef } from "react";
import type { CityMood } from "@/lib/cityMood";
import { subscribeCityMood } from "@/lib/cityMood";
import { cesiumLookForMood } from "@/lib/cesium/atmosphere";
import { lineColorForRoute } from "@/lib/transit/colors";
import { corridorLines } from "@/lib/transit/corridors";
import { corridorMatchesVehicle } from "@/lib/transit/labels";
import { offsetLngLat } from "@/lib/mapGlyphs";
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
  const handlerRef = useRef<import("cesium").ScreenSpaceEventHandler | null>(
    null,
  );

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
            if (id.startsWith("veh:")) {
              const v = vehiclesRef.current.find((item) => `veh:${item.id}` === id);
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
            if (id?.startsWith("veh:")) {
              const v = vehiclesRef.current.find((item) => `veh:${item.id}` === id);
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
    };
    // Token is the only init input; live layers sync in the next effect.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [token]);

  useEffect(() => {
    const viewer = viewerRef.current;
    const Cesium = cesiumRef.current;
    if (!viewer || viewer.isDestroyed() || !Cesium) return;

    const wanted = new Set<string>();

    const corridors = corridorLines(visibility);
    for (const line of corridors) {
      const positions = line.path.map(([lng, lat]) =>
        Cesium.Cartesian3.fromDegrees(lng, lat, line.mode === "ferry" ? 1 : 6),
      );
      const selectedVehicle = highlightRoute
        ? vehicles.find((item) => item.route === highlightRoute)
        : null;
      const selected = Boolean(
        highlightRoute &&
          corridorMatchesVehicle(
            line.route,
            line.mode,
            highlightRoute,
            selectedVehicle?.mode ?? line.mode,
          ),
      );
      const dimmed = Boolean(highlightRoute && !selected);
      const haloId = `halo:${line.id}`;
      const coreId = `line:${line.id}`;
      wanted.add(haloId);
      wanted.add(coreId);
      const haloColor = Cesium.Color.fromCssColorString(line.color).withAlpha(
        selected ? 0.38 : dimmed ? 0.04 : line.mode === "bus" ? 0.06 : 0.22,
      );
      const coreColor = Cesium.Color.fromCssColorString(line.color).withAlpha(
        selected ? 0.98 : dimmed ? 0.18 : line.mode === "bus" ? 0.16 : 0.82,
      );
      const upsertLine = (
        id: string,
        width: number,
        color: import("cesium").Color,
      ) => {
        const existing = viewer.entities.getById(id);
        const material = new Cesium.ColorMaterialProperty(color);
        if (existing?.polyline) {
          existing.polyline.positions = new Cesium.ConstantProperty(positions);
          existing.polyline.material = material;
          existing.polyline.width = new Cesium.ConstantProperty(width);
          return;
        }
        viewer.entities.add({
          id,
          polyline: {
            positions,
            width,
            material,
            clampToGround: false,
          },
        });
      };
      upsertLine(haloId, line.haloWidth, haloColor);
      upsertLine(coreId, line.coreWidth, coreColor);
    }

    if (flightsVisible) {
      SYD_RUNWAYS.forEach((path, i) => {
        const id = `rwy:${i}`;
        wanted.add(id);
        if (viewer.entities.getById(id)) return;
        viewer.entities.add({
          id,
          polyline: {
            positions: path.map(([lng, lat]) =>
              Cesium.Cartesian3.fromDegrees(lng, lat, 4),
            ),
            width: 2,
            material: new Cesium.ColorMaterialProperty(
              Cesium.Color.fromCssColorString("#e8dcc4").withAlpha(0.35),
            ),
          },
        });
      });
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

    if (spotsVisible) {
      for (const spot of spots) {
        const selected = spot.id === selectedSpotId;
        upsertPoint(
          `spot:${spot.id}`,
          spot.lng,
          spot.lat,
          18,
          selected ? 7 : 3.4,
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
        upsertPoint(
          `veh:${v.id}`,
          v.displayLng,
          v.displayLat,
          6,
          selected ? 5.2 : 4,
          lineColorForRoute(v.route, v.mode),
          "none",
          dim,
        );
        continue;
      }
      const ferry = v.mode === "ferry";
      if (ferry) {
        upsertBillboard(
          `veh:${v.id}`,
          v.displayLng,
          v.displayLat,
          2,
          vehicleIconUrl(v.mode, lineColorForRoute(v.route, v.mode)),
          "#ffffff",
          v.displayBearing ?? v.bearing,
          selected ? 12 : 8,
          selected ? 7.5 : 5,
          0,
          dim,
        );
        continue;
      }
      // Ground-aligned capsules — never screen-upright pillars.
      const heading = v.displayBearing ?? v.bearing ?? 0;
      const halfM = selected ? 28 : 18;
      const tail = offsetLngLat(
        v.displayLng,
        v.displayLat,
        (heading + 180) % 360,
        halfM,
      );
      const nose = offsetLngLat(v.displayLng, v.displayLat, heading, halfM);
      const capsuleId = `veh:${v.id}`;
      wanted.add(capsuleId);
      const positions = [
        Cesium.Cartesian3.fromDegrees(tail[0], tail[1], 7),
        Cesium.Cartesian3.fromDegrees(nose[0], nose[1], 7),
      ];
      const material = new Cesium.ColorMaterialProperty(
        Cesium.Color.fromCssColorString(
          lineColorForRoute(v.route, v.mode),
        ).withAlpha(dim),
      );
      const existing = viewer.entities.getById(capsuleId);
      if (existing?.polyline) {
        existing.polyline.positions = new Cesium.ConstantProperty(positions);
        existing.polyline.material = material;
        existing.polyline.width = new Cesium.ConstantProperty(selected ? 5 : 3.2);
      } else {
        viewer.entities.add({
          id: capsuleId,
          polyline: {
            positions,
            width: selected ? 5 : 3.2,
            material,
            clampToGround: false,
          },
        });
      }
      const wakeTail = offsetLngLat(
        v.displayLng,
        v.displayLat,
        (heading + 180) % 360,
        selected ? 90 : 48,
      );
      const wakeId = `wake:${v.id}`;
      wanted.add(wakeId);
      const wakePositions = [
        Cesium.Cartesian3.fromDegrees(wakeTail[0], wakeTail[1], 6),
        Cesium.Cartesian3.fromDegrees(tail[0], tail[1], 6),
      ];
      const wakeMaterial = new Cesium.ColorMaterialProperty(
        Cesium.Color.fromCssColorString(
          lineColorForRoute(v.route, v.mode),
        ).withAlpha(selected ? 0.55 : 0.28 * dim),
      );
      const existingWake = viewer.entities.getById(wakeId);
      if (existingWake?.polyline) {
        existingWake.polyline.positions = new Cesium.ConstantProperty(wakePositions);
        existingWake.polyline.material = wakeMaterial;
      } else {
        viewer.entities.add({
          id: wakeId,
          polyline: {
            positions: wakePositions,
            width: selected ? 2.4 : 1.4,
            material: wakeMaterial,
            clampToGround: false,
          },
        });
      }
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
          const trailId = `trl:${a.id}`;
          wanted.add(trailId);
          const positions = trail.map(([lng, lat, h]) =>
            Cesium.Cartesian3.fromDegrees(lng, lat, h),
          );
          const existing = viewer.entities.getById(trailId);
          const material = new Cesium.ColorMaterialProperty(
            Cesium.Color.fromCssColorString(
              a.id === selectedFlightId ? "#ffe8c0" : "#e8e0d2",
            ).withAlpha(a.id === selectedFlightId ? 0.7 : 0.42),
          );
          if (existing?.polyline) {
            existing.polyline.positions = new Cesium.ConstantProperty(positions);
            existing.polyline.material = material;
          } else {
            viewer.entities.add({
              id: trailId,
              polyline: {
                positions,
                width: 1.2,
                material,
              },
            });
          }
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
