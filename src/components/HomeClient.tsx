"use client";

import { useCallback, useState } from "react";
import type { Map as MapLibreMap } from "maplibre-gl";
import { SydneyMap } from "@/components/SydneyMap";
import { AtmosphericShell } from "@/components/AtmosphericShell";
import { TransitDeck } from "@/components/transit/TransitDeck";
import { TransitPanel } from "@/components/transit/TransitPanel";
import { VehicleTooltip } from "@/components/transit/VehicleTooltip";
import { WeatherPanel } from "@/components/weather/WeatherPanel";
import { SunsetPanel } from "@/components/sunset/SunsetPanel";
import { CatchPanel } from "@/components/spots/CatchPanel";
import { SpotsMapLayer } from "@/components/spots/SpotsMapLayer";
import { useTransitFeed } from "@/hooks/useTransitFeed";
import { useWeatherFeed } from "@/hooks/useWeatherFeed";
import { useSunsetFeed } from "@/hooks/useSunsetFeed";
import { useSpotsFeed } from "@/hooks/useSpotsFeed";
import {
  DEFAULT_MODE_VISIBILITY,
  type ModeVisibility,
  type TransitMode,
} from "@/lib/transit/types";
import type { GlideVehicle } from "@/lib/transit/interpolate";

/**
 * Stage 5 — city map + transit + weather + sunset + Catch-the-sunset spots.
 */
export function HomeClient() {
  const [map, setMap] = useState<MapLibreMap | null>(null);
  const [visibility, setVisibility] = useState<ModeVisibility>(
    DEFAULT_MODE_VISIBILITY,
  );
  const [hover, setHover] = useState<{
    vehicle: GlideVehicle | null;
    x: number;
    y: number;
  }>({ vehicle: null, x: 0, y: 0 });

  const feed = useTransitFeed(true);
  const weatherFeed = useWeatherFeed(true);
  const sunsetFeed = useSunsetFeed(true);
  const spotsFeed = useSpotsFeed({
    enabled: true,
    msToGoldenHour: sunsetFeed.msToGoldenHour,
    msToSunset: sunsetFeed.msToSunset,
    networkHealth: feed.networkHealth,
  });

  const onToggle = useCallback((mode: TransitMode) => {
    setVisibility((v) => ({ ...v, [mode]: !v[mode] }));
  }, []);

  const onHover = useCallback(
    (vehicle: GlideVehicle | null, x: number, y: number) => {
      setHover({ vehicle, x, y });
    },
    [],
  );

  return (
    <main className="relative h-dvh w-full overflow-hidden bg-[var(--bg-deep)]">
      <SydneyMap className="absolute inset-0 h-full w-full" onReady={setMap} />
      <TransitDeck
        map={map}
        vehicles={feed.vehicles}
        visibility={visibility}
        onHover={onHover}
      />
      <SpotsMapLayer
        map={map}
        spots={spotsFeed.spots}
        reachability={spotsFeed.byId}
        selectedId={spotsFeed.selectedId}
        onSelect={spotsFeed.select}
      />
      <AtmosphericShell
        visible
        networkHealth={feed.networkHealth}
        sunsetSlot={
          <SunsetPanel
            sunset={sunsetFeed.sunset}
            loading={sunsetFeed.loading}
            error={sunsetFeed.error}
            msToSunset={sunsetFeed.msToSunset}
            msToGoldenHour={sunsetFeed.msToGoldenHour}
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
            onToggle={onToggle}
            vehicles={feed.vehicles}
            sources={feed.sources}
            networkHealth={feed.networkHealth}
            feedMode={feed.feedMode}
            loading={feed.loading}
            error={feed.error}
          />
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
          />
        }
      />
      <VehicleTooltip
        vehicle={hover.vehicle}
        x={hover.x}
        y={hover.y}
      />
    </main>
  );
}
