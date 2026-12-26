#!/usr/bin/env node
/**
 * Capture Sydney Live GitHub media from a running app.
 *
 * Stills land in OUT_DIR (default: docs/media). Intermediate frames land in
 * WORK_DIR (default: a temp folder under the OS tmpdir).
 *
 *   BASE_URL=https://sydney-live.vercel.app node scripts/capture-media.mjs
 *   BASE_URL=http://localhost:3000 OUT_DIR=docs/media node scripts/capture-media.mjs
 *
 * Environment:
 *   BASE_URL     App origin to capture. Default: https://sydney-live.vercel.app
 *   OUT_DIR      Destination for named stills. Default: <repo>/docs/media
 *   WORK_DIR     Scratch frames (camera presets, day-strip sources, timelapse).
 *                Default: <os tmpdir>/sydney-live-media-work
 *   CHROME_PATH  Chrome or Chromium executable. Default: first match among
 *                google-chrome, chromium, chromium-browser, and common macOS paths.
 *
 * Requires: playwright-core, Chrome/Chromium, python3 + Pillow (frame quality).
 * ffmpeg is optional; when present, `--assemble` encodes GIFs/MP4s from WORK_DIR.
 *
 *   node scripts/capture-media.mjs              # capture stills + scratch frames
 *   node scripts/capture-media.mjs --assemble   # encode clips from WORK_DIR
 *   node scripts/capture-media.mjs --help
 */
import { chromium } from "playwright-core";
import { mkdir } from "node:fs/promises";
import { existsSync } from "node:fs";
import { spawnSync } from "node:child_process";
import { tmpdir } from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
const args = process.argv.slice(2);

function arg(name, fallback) {
  const i = args.indexOf(name);
  return i >= 0 ? args[i + 1] : fallback;
}

const BASE = (process.env.BASE_URL || arg("--base", "https://sydney-live.vercel.app")).replace(
  /\/$/,
  "",
);
const OUT = path.resolve(process.env.OUT_DIR || arg("--out", path.join(ROOT, "docs", "media")));
const WORK = path.resolve(
  process.env.WORK_DIR || arg("--work", path.join(tmpdir(), "sydney-live-media-work")),
);

const CHROME_CANDIDATES = [
  process.env.CHROME_PATH,
  "/usr/bin/google-chrome",
  "/usr/bin/chromium",
  "/usr/bin/chromium-browser",
  "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
  "C:/Program Files/Google/Chrome/Application/chrome.exe",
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

function printHelp() {
  console.log(`Capture Sydney Live media.

Usage:
  node scripts/capture-media.mjs
  node scripts/capture-media.mjs --assemble
  BASE_URL=http://localhost:3000 OUT_DIR=docs/media WORK_DIR=/tmp/sl-frames \\
    node scripts/capture-media.mjs

Flags:
  --base URL     Override BASE_URL
  --out DIR      Override OUT_DIR
  --work DIR     Override WORK_DIR
  --assemble     Encode GIF/MP4/day-strip from existing WORK_DIR frames
  --help         Show this message
`);
}

function run(cmd, argv, opts = {}) {
  const r = spawnSync(cmd, argv, { encoding: "utf8", ...opts });
  if (r.status !== 0) {
    throw new Error(`${cmd} ${argv.join(" ")} failed\n${r.stderr || r.stdout}`);
  }
  return r.stdout;
}

function py(code) {
  return run("python3", ["-c", code]);
}

function chromePath() {
  return CHROME_CANDIDATES.find((candidate) => existsSync(candidate));
}

/** Reject blank, black, or lavender "tiles not loaded" frames. */
function frameQuality(file) {
  const out = py(`
from PIL import Image
im = Image.open(${JSON.stringify(file)}).convert("RGB")
im = im.resize((160, 100))
px = list(im.getdata())
n = len(px)
avg = [sum(p[i] for p in px)/n for i in range(3)]
var = sum((p[0]-avg[0])**2 + (p[1]-avg[1])**2 + (p[2]-avg[2])**2 for p in px)/n
pink = sum(1 for r,g,b in px if r>170 and b>170 and g>140 and abs(r-b)<40 and g>r-30)/n
dark = sum(1 for r,g,b in px if r+g+b < 40)/n
print(f"{avg[0]:.1f} {avg[1]:.1f} {avg[2]:.1f} {var:.1f} {pink:.3f} {dark:.3f}")
`);
  const [r, g, b, v, pink, dark] = out.trim().split(/\s+/).map(Number);
  const bad = pink > 0.28 || dark > 0.55 || v < 180;
  return { r, g, b, v, pink, dark, bad };
}

async function launch() {
  const executablePath = chromePath();
  return chromium.launch({
    executablePath,
    headless: true,
    args: GL_ARGS,
  });
}

async function newPage(browser, { mobile = false } = {}) {
  if (mobile) {
    return browser.newPage({
      viewport: { width: 390, height: 844 },
      deviceScaleFactor: 2,
      isMobile: true,
      hasTouch: true,
    });
  }
  return browser.newPage({ viewport: { width: 1280, height: 800 }, deviceScaleFactor: 1 });
}

async function settle(page, ms) {
  await page.waitForTimeout(ms);
}

async function shotChecked(page, file, { tries = 3, wait = 8000 } = {}) {
  for (let i = 0; i < tries; i++) {
    await page.screenshot({ path: file, type: "png" });
    const q = frameQuality(file);
    console.log("quality", path.basename(file), JSON.stringify(q), "try", i + 1);
    if (!q.bad) return q;
    await page.waitForTimeout(wait);
  }
  console.warn("WARNING: frame still looks unloaded:", file);
  return frameQuality(file);
}

async function gotoApp(page, url, waitMs) {
  await page.goto(url, { waitUntil: "domcontentloaded", timeout: 90000 });
  await settle(page, waitMs);
}

async function setScrub(page, mins) {
  await page.evaluate((m) => {
    const inp = document.querySelector('input[aria-label="Scrub Sydney time of day"]');
    if (!inp) throw new Error("sky scrubber not found");
    const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value").set;
    setter.call(inp, String(m));
    inp.dispatchEvent(new Event("input", { bubbles: true }));
    inp.dispatchEvent(new Event("change", { bubbles: true }));
  }, mins);
}

async function openCatch(page) {
  const btn = page.getByRole("button", { name: /open Catch the sunset/ });
  await btn.click();
  await page.waitForTimeout(1500);
}

async function selectSpot(page, name) {
  await page.getByRole("button", { name: new RegExp(name) }).first().click();
  await page.waitForTimeout(2500);
}

async function clickVehicle(page) {
  const shot = path.join(WORK, "probe.png");
  await page.screenshot({ path: shot });
  const pts = py(`
from PIL import Image
im = Image.open(${JSON.stringify(shot)}).convert("RGB")
px = im.load(); w,h = im.size
pts=[]
for y in range(150, 700):
  for x in range(20, w-20):
    r,g,b = px[x,y]
    if max(r,g,b) > 90 and (max(r,g,b)-min(r,g,b)) > 55:
      pts.append((x,y,r,g,b))
clusters=[]
for x,y,r,g,b in pts:
  placed=False
  for c in clusters:
    if abs(c[0]-x)<7 and abs(c[1]-y)<7:
      c[2]+=1
      placed=True
      break
  if not placed:
    clusters.append([x,y,1,r,g,b])
clusters=[c for c in clusters if 3 <= c[2] <= 40]
def score(c):
  r,g,b=c[3],c[4],c[5]
  green = g>r+15 and g>b+10
  orange = r>150 and g>80 and b<90
  cyan = b>140 and g>140 and r<120
  red = r>150 and g<90 and b<90
  return (4 if green else 0) + (3 if orange else 0) + (3 if cyan else 0) + (2 if red else 0)
clusters.sort(key=lambda c: -score(c))
for c in clusters[:80]:
  print(c[0], c[1], c[2], c[3], c[4], c[5], score(c))
`)
    .trim()
    .split("\n")
    .filter(Boolean);
  const before = (await page.evaluate(() => document.body.innerText)).length;
  for (const line of pts) {
    const [x, y] = line.split(/\s+/).map(Number);
    await page.mouse.click(x, y);
    await page.waitForTimeout(700);
    const text = await page.evaluate(() => document.body.innerText);
    if (
      text.length > before + 40 &&
      /Close/.test(text) &&
      /(FERRY|TRAIN|METRO|BUS|LIGHT RAIL|FLIGHT|TRAM)/i.test(text)
    ) {
      console.log("inspector opened at", x, y);
      console.log(text.split("\n").filter(Boolean).slice(8, 28).join(" | "));
      return true;
    }
  }
  console.warn("vehicle inspector not opened by colour probe");
  return false;
}

function ffmpegAvailable() {
  const r = spawnSync("ffmpeg", ["-version"], { encoding: "utf8" });
  return r.status === 0;
}

function ffmpeg(argv) {
  const r = spawnSync("ffmpeg", ["-y", "-loglevel", "error", ...argv], { stdio: "inherit" });
  if (r.status !== 0) throw new Error("ffmpeg failed. Install ffmpeg and retry --assemble.");
}

function assemble() {
  if (!ffmpegAvailable()) {
    throw new Error("ffmpeg is required for --assemble");
  }
  const dawn = path.join(WORK, "strip-dawn.png");
  const noon = path.join(WORK, "strip-noon.png");
  const golden = path.join(WORK, "strip-golden.png");
  const night = path.join(WORK, "strip-night.png");
  if ([dawn, noon, golden, night].every((file) => existsSync(file))) {
    ffmpeg([
      "-i",
      dawn,
      "-i",
      noon,
      "-i",
      golden,
      "-i",
      night,
      "-filter_complex",
      "[0][1][2][3]hstack=inputs=4",
      "-q:v",
      "3",
      path.join(OUT, "day-strip.jpg"),
    ]);
    console.log("wrote", path.join(OUT, "day-strip.jpg"));
  } else {
    console.warn("day-strip sources missing in WORK_DIR; skip day-strip.jpg");
  }

  const tlPattern = path.join(WORK, "tl-%03d.png");
  if (existsSync(path.join(WORK, "tl-000.png"))) {
    const mp4 = path.join(OUT, "timelapse.mp4");
    const gif = path.join(OUT, "timelapse.gif");
    ffmpeg([
      "-framerate",
      "8",
      "-i",
      tlPattern,
      "-c:v",
      "libx264",
      "-pix_fmt",
      "yuv420p",
      "-crf",
      "22",
      "-movflags",
      "+faststart",
      mp4,
    ]);
    ffmpeg([
      "-i",
      mp4,
      "-vf",
      "fps=8,scale=860:-1:flags=lanczos,split[a][b];[a]palettegen=max_colors=160[p];[b][p]paletteuse=dither=bayer",
      "-loop",
      "0",
      gif,
    ]);
    console.log("wrote", mp4, "and", gif);
  } else {
    console.warn("timelapse frames missing in WORK_DIR; skip timelapse encode");
  }
}

async function capture() {
  await mkdir(OUT, { recursive: true });
  await mkdir(WORK, { recursive: true });
  const browser = await launch();
  try {
    {
      const page = await newPage(browser);
      await gotoApp(page, `${BASE}/`, 32000);
      await shotChecked(page, path.join(OUT, "hero-harbour.png"), { tries: 4, wait: 10000 });
      await page.close();
    }

    {
      const page = await newPage(browser);
      await gotoApp(page, `${BASE}/?view=city&cam=bondi`, 36000);
      await shotChecked(page, path.join(OUT, "bondi-3d.png"), { tries: 4, wait: 10000 });
      await page.close();
    }

    for (const cam of ["bridge", "cbd", "airport"]) {
      const page = await newPage(browser);
      await gotoApp(page, `${BASE}/?cam=${cam}`, 40000);
      await shotChecked(page, path.join(WORK, `cam-${cam}.png`), { tries: 4, wait: 12000 });
      await page.close();
    }

    {
      const page = await newPage(browser);
      await gotoApp(page, `${BASE}/`, 32000);
      await openCatch(page);
      await selectSpot(page, "Mrs Macquaries Chair");
      await settle(page, 8000);
      await shotChecked(page, path.join(OUT, "catch-sunset.png"), { tries: 3, wait: 8000 });
      await page.close();
    }

    {
      const page = await newPage(browser);
      await gotoApp(page, `${BASE}/?view=live`, 34000);
      const ok = await clickVehicle(page);
      if (!ok) {
        for (const [x, y] of [
          [620, 388],
          [640, 400],
          [600, 380],
          [700, 410],
          [210, 386],
        ]) {
          await page.mouse.click(x, y);
          await page.waitForTimeout(900);
          const t = await page.evaluate(() => document.body.innerText);
          if (/Close/.test(t) && /(FERRY|TRAIN|METRO|BUS|LIGHT RAIL|FLIGHT)/i.test(t)) break;
        }
      }
      await settle(page, 2500);
      await shotChecked(page, path.join(OUT, "transit-inspector.png"), { tries: 3, wait: 6000 });
      await page.close();
    }

    {
      const page = await newPage(browser);
      await gotoApp(page, `${BASE}/?view=sky`, 32000);
      await shotChecked(page, path.join(OUT, "sky-timelapse.png"), { tries: 3, wait: 8000 });
      await page.close();
    }

    {
      const page = await newPage(browser);
      await gotoApp(page, `${BASE}/?view=coast`, 32000);
      const ships = page.getByRole("button", { name: /^Ships/ });
      if (await ships.count()) {
        await ships.first().click();
        await settle(page, 8000);
      }
      await shotChecked(page, path.join(OUT, "coast-panel.png"), { tries: 3, wait: 8000 });
      await page.close();
    }

    {
      const page = await newPage(browser);
      await gotoApp(page, `${BASE}/?view=roads`, 32000);
      for (let i = 0; i < 4; i++) {
        const t = await page.evaluate(() => document.body.innerText);
        if (!/UNAVAILABLE|429/.test(t)) break;
        console.log("roads unavailable, reloading");
        await page.reload({ waitUntil: "domcontentloaded" });
        await settle(page, 18000);
      }
      await shotChecked(page, path.join(OUT, "roads-panel.png"), { tries: 3, wait: 8000 });
      await page.close();
    }

    {
      const page = await newPage(browser, { mobile: true });
      await gotoApp(page, `${BASE}/`, 40000);
      await shotChecked(page, path.join(OUT, "phone.png"), { tries: 4, wait: 12000 });
      await page.close();
    }

    {
      const page = await newPage(browser);
      await gotoApp(page, `${BASE}/?view=sky`, 34000);
      const times = [
        ["dawn", 5 * 60 + 20],
        ["noon", 12 * 60 + 30],
        ["golden", 19 * 60 + 40],
        ["night", 22 * 60 + 30],
      ];
      for (const [name, mins] of times) {
        await setScrub(page, mins);
        await settle(page, 3500);
        await shotChecked(page, path.join(WORK, `strip-${name}.png`), { tries: 3, wait: 5000 });
      }

      const seq = [];
      for (let m = 5 * 60 + 20; m <= 23 * 60; m += 20) seq.push(m);
      let i = 0;
      for (const m of seq) {
        await setScrub(page, m);
        await settle(page, 900);
        const file = path.join(WORK, `tl-${String(i).padStart(3, "0")}.png`);
        await page.screenshot({ path: file, type: "png" });
        i++;
      }
      console.log("timelapse frames", i);
      await page.close();
    }

    {
      const page = await newPage(browser);
      await gotoApp(page, `${BASE}/?view=city`, 32000);
      await shotChecked(page, path.join(WORK, "city-view.png"), { tries: 3, wait: 8000 });
      await page.close();
    }
  } finally {
    await browser.close();
  }
  console.log("capture done");
  console.log("stills:", OUT);
  console.log("scratch frames:", WORK);
}

async function main() {
  if (args.includes("--help") || args.includes("-h")) {
    printHelp();
    return;
  }
  if (args.includes("--assemble")) {
    await mkdir(OUT, { recursive: true });
    assemble();
    return;
  }
  await capture();
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
