import type { CloudLayers } from "@/lib/sunset/types";
import { demoCloudLayers } from "@/lib/sunset/demo";
import { featuredSkyDays, nextSkyEvent, todayAndTomorrowWindows } from "./windows";
import { scoreSkyEvent } from "./score";
import { demoHourlyProfile } from "./scrubber";
import type { SkyAtmosphere, SkyForecast } from "./types";

export function demoSkyAtmosphere(): SkyAtmosphere {
  return { humidity: 68, visibilityM: 18000, precipitationMm: 0 };
}

export function buildDemoSky(at = new Date()): SkyForecast {
  const clouds: CloudLayers = demoCloudLayers(at.getTime());
  const atmosphere = demoSkyAtmosphere();
  const { today, tomorrow } = todayAndTomorrowWindows(at);
  const featured = featuredSkyDays(at);
  return {
    source: "unavailable",
    updatedAt: at.getTime(),
    clouds,
    atmosphere,
    sunrise: scoreSkyEvent(clouds, atmosphere, "sunrise"),
    sunset: scoreSkyEvent(clouds, atmosphere, "sunset"),
    today,
    tomorrow,
    nextEvent: nextSkyEvent(at),
    featuredSunrise: featured.sunrise,
    featuredSunset: featured.sunset,
    hourly: demoHourlyProfile(clouds, atmosphere),
    reason: "Sky feed unavailable — showing computed sun windows with a demo cloud profile.",
  };
}
