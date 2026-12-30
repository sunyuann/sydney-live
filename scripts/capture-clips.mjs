#!/usr/bin/env node
/**
 * Frame-by-frame README clips for Sydney Live.
 *
 * Records a steady 30 fps by setting the camera (or Sky scrubber) once per
 * frame, waiting for the canvas to paint, then encoding MP4 + GIF.
 *
 *   BASE_URL=http://localhost:3000 node scripts/capture-clips.mjs
 *
 * Requires photoreal 3D, playwright-core, Chrome/Chromium, and ffmpeg.
 */
import { chromium } from "playwright-core";
import { copyFile, mkdir, rm, writeFile } from "node:fs/promises";
import { existsSync } from "node:fs";
import { spawnSync } from "node:child_process";
import { tmpdir } from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
const BASE = (process.env.BASE_URL || "http://localhost:3000").replace(/\/$/, "");
const OUT = path.resolve(process.env.OUT_DIR || path.join(ROOT, "docs", "media"));
const WORK = path.resolve(
  process.env.WORK_DIR || path.join(tmpdir(), "sydney-live-clips-work"),
);
const FPS = 30;
const WIDTH = 1280;
const HEIGHT = 800;

const CHROME_CANDIDATES = [
  process.env.CHROME_PATH,
  "/usr/bin/google-chrome",
  "/usr/local/bin/google-chrome",
  "/usr/bin/chromium",
  "/usr/bin/chromium-browser",
].filter(Boolean);

const GL_ARGS = [
  "--use-gl=angle",
  "--use-angle=swiftshader",
  "--enable-webgl",
  "--ignore-gpu-blocklist",
  "--enable-unsafe-swiftshader",
  "--no-sandbox",
  "--disable-dev-shm-usage",
];

function chromePath() {
  return CHROME_CANDIDATES.find((candidate) => existsSync(candidate));
}

function ffmpeg(argv) {
  const r = spawnSync("ffmpeg", ["-y", "-loglevel", "error", ...argv], {
    stdio: "inherit",
  });
  if (r.status !== 0) throw new Error(`ffmpeg failed: ${argv.join(" ")}`);
}

function easeInOut(t) {
  const x = Math.min(1, Math.max(0, t));
  return x < 0.5 ? 2 * x * x : 1 - (-2 * x + 2) ** 2 / 2;
}

function lerp(a, b, t) {
  return a + (b - a) * t;
}

function lerpHeading(a, b, t) {
  const delta = ((b - a + 540) % 360) - 180;
  return (a + delta * t + 360) % 360;
}

function lerpPose(a, b, t) {
  const e = easeInOut(t);
  return {
    lng: lerp(a.lng, b.lng, e),
    lat: lerp(a.lat, b.lat, e),
    height: lerp(a.height, b.height, e),
    headingDeg: lerpHeading(a.headingDeg, b.headingDeg, e),
    pitchDeg: lerp(a.pitchDeg, b.pitchDeg, e),
  };
}

async function waitForScene(page) {
  await page.goto(`${BASE}/?mode=3d&capture=1`, {
    waitUntil: "domcontentloaded",
    timeout: 90000,
  });
  await page.waitForFunction(
    () =>
      !document.querySelector(".boot-screen") &&
      (window.__sydneyCapture || document.querySelector("canvas")),
    { timeout: 90000 },
  );
  await page.waitForTimeout(1500);
}

async function clickPreset(page, label) {
  await page.getByRole("button", { name: new RegExp(`^${label}$`, "i") }).click();
  await page.waitForTimeout(2400);
}

async function readPose(page) {
  const pose = await page.evaluate(() => window.__sydneyCapture?.getPose?.() ?? null);
  if (!pose) throw new Error("capture pose unavailable");
  return pose;
}

async function setPose(page, pose) {
  await page.evaluate((next) => {
    window.__sydneyCapture.setPose(next);
  }, pose);
  await page.evaluate(
    () =>
      new Promise((resolve) => {
        requestAnimationFrame(() => requestAnimationFrame(resolve));
      }),
  );
}

async function captureSequence(page, dir, frames) {
  await mkdir(dir, { recursive: true });
  let previous = null;
  for (let i = 0; i < frames.length; i++) {
    const reuse = await frames[i]();
    const file = path.join(dir, `f-${String(i).padStart(4, "0")}.jpg`);
    if (reuse && previous) {
      await copyFile(previous, file);
    } else {
      await page.screenshot({ path: file, type: "jpeg", quality: 86 });
      previous = file;
    }
    if (i % 10 === 0) console.log(path.basename(dir), "frame", i, "/", frames.length);
  }
}

function encodeClip(frameDir, mp4Name, gifName) {
  const pattern = path.join(frameDir, "f-%04d.jpg");
  const mp4 = path.join(OUT, mp4Name);
  ffmpeg([
    "-framerate",
    String(FPS),
    "-i",
    pattern,
    "-c:v",
    "libx264",
    "-pix_fmt",
    "yuv420p",
    "-crf",
    "28",
    "-preset",
    "medium",
    "-movflags",
    "+faststart",
    mp4,
  ]);
  if (gifName) {
    const gif = path.join(OUT, gifName);
    ffmpeg([
      "-i",
      mp4,
      "-vf",
      "fps=10,scale=640:-1:flags=lanczos,split[a][b];[a]palettegen=max_colors=80:stats_mode=diff[p];[b][p]paletteuse=dither=bayer:bayer_scale=4",
      "-loop",
      "0",
      gif,
    ]);
  }
  console.log("wrote", mp4, gifName ? path.join(OUT, gifName) : "");
}

async function recordTour(page) {
  const labels = ["Harbour", "Bridge", "CBD", "Bondi", "Airport", "Harbour"];
  const poses = [];
  for (const label of labels) {
    await clickPreset(page, label);
    poses.push(await readPose(page));
  }
  const frames = [];
  const hold = 12;
  const travel = 36;
  for (let s = 0; s < poses.length - 1; s++) {
    for (let i = 0; i < hold; i++) {
      const pose = poses[s];
      frames.push(async () => {
        if (i === 0) await setPose(page, pose);
        return i > 0;
      });
    }
    for (let i = 1; i <= travel; i++) {
      const pose = lerpPose(poses[s], poses[s + 1], i / travel);
      frames.push(async () => {
        await setPose(page, pose);
        return false;
      });
    }
  }
  for (let i = 0; i < hold; i++) {
    const pose = poses[poses.length - 1];
    frames.push(async () => {
      if (i === 0) await setPose(page, pose);
      return i > 0;
    });
  }
  const dir = path.join(WORK, "tour");
  await captureSequence(page, dir, frames);
  encodeClip(dir, "tour.mp4", "tour.gif");
}

async function recordViews(page) {
  await clickPreset(page, "Harbour");
  const views = ["Live", "Sky", "Roads", "Coast", "City", "Live"];
  const frames = [];
  for (const view of views) {
    frames.push(async () => {
      await page.getByRole("tab", { name: new RegExp(`^${view}$`, "i") }).click();
      await page.waitForTimeout(350);
    });
    for (let i = 0; i < 24; i++) {
      frames.push(async () => i > 0);
    }
  }
  const dir = path.join(WORK, "views");
  await captureSequence(page, dir, frames);
  encodeClip(dir, "views.mp4", "views.gif");
}

async function setScrub(page, mins) {
  await page.evaluate((m) => {
    const inp = document.querySelector(
      'input[aria-label="Scrub Sydney time of day"]',
    );
    if (!inp) throw new Error("sky scrubber not found");
    const setter = Object.getOwnPropertyDescriptor(
      HTMLInputElement.prototype,
      "value",
    ).set;
    setter.call(inp, String(m));
    inp.dispatchEvent(new Event("input", { bubbles: true }));
    inp.dispatchEvent(new Event("change", { bubbles: true }));
  }, mins);
}

async function recordTimelapse(page) {
  await clickPreset(page, "Harbour");
  await page.getByRole("tab", { name: /^Sky$/i }).click();
  await page.waitForTimeout(800);
  const start = 5 * 60 + 20;
  const end = 21 * 60;
  const count = 6 * FPS;
  const frames = [];
  for (let i = 0; i < count; i++) {
    const t = i / (count - 1);
    const mins = Math.round(lerp(start, end, easeInOut(t)));
    frames.push(() => setScrub(page, mins));
  }
  const dir = path.join(WORK, "timelapse");
  await captureSequence(page, dir, frames);
  encodeClip(dir, "timelapse.mp4", "timelapse.gif");
}

async function concatDemo() {
  const list = path.join(WORK, "demo-concat.txt");
  const body = ["tour.mp4", "views.mp4", "timelapse.mp4"]
    .map((name) => `file '${path.join(OUT, name)}'`)
    .join("\n");
  await writeFile(list, `${body}\n`);
  ffmpeg([
    "-f",
    "concat",
    "-safe",
    "0",
    "-i",
    list,
    "-c:v",
    "libx264",
    "-pix_fmt",
    "yuv420p",
    "-crf",
    "28",
    "-movflags",
    "+faststart",
    path.join(OUT, "demo.mp4"),
  ]);
  console.log("wrote", path.join(OUT, "demo.mp4"));
}

async function main() {
  await mkdir(OUT, { recursive: true });
  await rm(WORK, { recursive: true, force: true });
  await mkdir(WORK, { recursive: true });
  const executablePath = chromePath();
  if (!executablePath) throw new Error("Chrome/Chromium not found");
  const browser = await chromium.launch({
    executablePath,
    headless: true,
    args: GL_ARGS,
  });
  try {
    const page = await browser.newPage({
      viewport: { width: WIDTH, height: HEIGHT },
      deviceScaleFactor: 1,
    });
    await waitForScene(page);
    if (process.env.SKIP_TOUR !== "1") await recordTour(page);
    if (process.env.SKIP_VIEWS !== "1") await recordViews(page);
    if (process.env.SKIP_TIMELAPSE !== "1") await recordTimelapse(page);
    await concatDemo();
  } finally {
    await browser.close();
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
