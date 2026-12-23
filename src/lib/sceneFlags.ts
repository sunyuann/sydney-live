/** Client-side scene flags that shouldn't clobber live weather observations. */
let weatherMoodEnabled = true;

export function setWeatherMoodEnabled(on: boolean): void {
  weatherMoodEnabled = on;
}

export function isWeatherMoodEnabled(): boolean {
  return weatherMoodEnabled;
}
