#!/usr/bin/env python3
"""Rebuild src/lib/transit/corridorShapes.json from OpenStreetMap route relations.

Usage:
  python3 scripts/build-corridor-shapes.py /path/to/overpass-geom.json

The input is an Overpass `out geom` dump of Sydney train, metro, light rail,
and ferry route relations. Bus routes are intentionally excluded.
"""

from __future__ import annotations

import json
import math
import sys
from collections import defaultdict
from pathlib import Path

MODE = {
    "train": "train",
    "subway": "metro",
    "light_rail": "light_rail",
    "ferry": "ferry",
}
MIN_LEN = {"ferry": 280, "light_rail": 700, "metro": 700, "train": 900}
EPS = {"ferry": 6, "light_rail": 5, "metro": 6, "train": 7}


def hav(a, b):
    lon1, lat1 = a
    lon2, lat2 = b
    r = 6371000.0
    p1, p2 = math.radians(lat1), math.radians(lat2)
    dp = math.radians(lat2 - lat1)
    dl = math.radians(lon2 - lon1)
    h = math.sin(dp / 2) ** 2 + math.cos(p1) * math.cos(p2) * math.sin(dl / 2) ** 2
    return 2 * r * math.asin(min(1, math.sqrt(h)))


def perp_dist(p, a, b):
    lat0 = math.radians((a[1] + b[1] + p[1]) / 3)

    def xy(q):
        return (
            math.radians(q[0]) * math.cos(lat0) * 6371000,
            math.radians(q[1]) * 6371000,
        )

    px, py = xy(p)
    ax, ay = xy(a)
    bx, by = xy(b)
    dx, dy = bx - ax, by - ay
    if dx == 0 and dy == 0:
        return math.hypot(px - ax, py - ay)
    t = max(0, min(1, ((px - ax) * dx + (py - ay) * dy) / (dx * dx + dy * dy)))
    return math.hypot(px - (ax + t * dx), py - (ay + t * dy))


def douglas(points, eps):
    if len(points) < 3:
        return points
    stack = [(0, len(points) - 1)]
    keep = [False] * len(points)
    keep[0] = keep[-1] = True
    while stack:
        i, j = stack.pop()
        maxd = -1
        idx = None
        for k in range(i + 1, j):
            d = perp_dist(points[k], points[i], points[j])
            if d > maxd:
                maxd = d
                idx = k
        if idx is not None and maxd > eps:
            keep[idx] = True
            stack.append((i, idx))
            stack.append((idx, j))
    return [p for p, k in zip(points, keep) if k]


def stitch(ways, tol=28):
    unused = [w[:] for w in ways if len(w) >= 2]
    chains = []
    while unused:
        chain = unused.pop(0)
        changed = True
        while changed:
            changed = False
            for i, w in enumerate(unused):
                if hav(chain[-1], w[0]) <= tol:
                    chain.extend(w[1:])
                    unused.pop(i)
                    changed = True
                    break
                if hav(chain[-1], w[-1]) <= tol:
                    chain.extend(reversed(w[:-1]))
                    unused.pop(i)
                    changed = True
                    break
                if hav(chain[0], w[-1]) <= tol:
                    chain = w[:-1] + chain
                    unused.pop(i)
                    changed = True
                    break
                if hav(chain[0], w[0]) <= tol:
                    chain = list(reversed(w))[:-1] + chain
                    unused.pop(i)
                    changed = True
                    break
        chains.append(chain)
    return chains


def path_len(path):
    return sum(hav(path[i], path[i + 1]) for i in range(len(path) - 1))


def main() -> None:
    if len(sys.argv) != 2:
        raise SystemExit("usage: build-corridor-shapes.py overpass-geom.json")
    raw = json.load(open(sys.argv[1]))
    groups = defaultdict(dict)
    for element in raw["elements"]:
        tags = element.get("tags") or {}
        mode = MODE.get(tags.get("route"))
        ref = tags.get("ref")
        if not mode or not ref:
            continue
        for member in element.get("members") or []:
            if member.get("type") != "way" or not member.get("geometry"):
                continue
            geom = [(p["lon"], p["lat"]) for p in member["geometry"]]
            if len(geom) >= 2:
                groups[(mode, ref)][member.get("ref")] = geom

    shapes = []
    for (mode, ref), ways in sorted(groups.items()):
        kept = []
        for chain in stitch(list(ways.values())):
            if path_len(chain) < MIN_LEN[mode]:
                continue
            rounded = []
            for lon, lat in douglas(chain, EPS[mode]):
                point = [round(lon, 5), round(lat, 5)]
                if not rounded or rounded[-1] != point:
                    rounded.append(point)
            if len(rounded) >= 2 and path_len(rounded) >= MIN_LEN[mode]:
                kept.append(rounded)
        if kept:
            shapes.append(
                {"id": f"{mode}:{ref}", "mode": mode, "route": ref, "paths": kept}
            )

    out = Path(__file__).resolve().parents[1] / "src/lib/transit/corridorShapes.json"
    payload = {
        "source": "OpenStreetMap contributors",
        "license": "ODbL-1.0",
        "shapes": shapes,
    }
    out.write_text(json.dumps(payload, separators=(",", ":")))
    print(f"wrote {out} ({out.stat().st_size} bytes, {len(shapes)} routes)")


if __name__ == "__main__":
    main()
