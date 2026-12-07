#!/usr/bin/env python3
"""Cracked-ember art for Dr.Witnesser X Clips.

Plates come from a Voronoi diagram. The cracks between them glow where `heat` is high and thin out to nothing
where lettering sits. Everything is drawn from a fixed seed, so a re-run gives the same art.

  python3 tools/draw-cracks.py bottom assets/cracks-bottom.svg 33   strip along the foot of the hero; tiles left to right without a seam
  python3 tools/draw-cracks.py top    assets/cracks-top.svg 21      strip along the top of the hero; tiles the same way
  python3 tools/draw-cracks.py banner banner-backdrop.svg 8         YouTube banner backdrop, 2560x1440, logo area in the middle left clear
  python3 tools/draw-cracks.py share  share-backdrop.svg 8          share image backdrop, 1200x630

Needs numpy and scipy (pip install numpy scipy). The site itself needs nothing: the SVG files are checked in.
"""
import math, sys
import numpy as np
from scipy.spatial import Voronoi

mode, out = sys.argv[1], sys.argv[2]
seed = int(sys.argv[3]) if len(sys.argv) > 3 else 5
rng = np.random.default_rng(seed)
TAU = 2 * math.pi


def smooth(t):
    t = max(0.0, min(1.0, t)); return t * t * (3 - 2 * t)


PHASE = rng.uniform(0, TAU, 3)
if mode in ('bottom', 'top'):
    W, H, SP, WMAX, BLUR, TILE = 1600, (220 if mode == 'bottom' else 160), 100, 5.6, 6, True
    def heat(x, y):
        # hot at the outer edge, nothing at the inner one; a slow wave along the strip makes hot and quiet stretches
        t = (y - 36) / (H - 62) if mode == 'bottom' else (H - 36 - y) / (H - 62)
        wave = .78 + .22 * math.sin(TAU * x / W * 2 + PHASE[0]) * math.sin(TAU * x / W * 3 + PHASE[1])
        return smooth(t) * wave * (1 if mode == 'bottom' else .78)
elif mode == 'banner':
    W, H, SP, WMAX, BLUR, TILE = 2560, 1440, 158, 9.5, 11, False
    def heat(x, y):
        dx = max(0, abs(x - W / 2) - 810) / 360      # 0 inside the 1546x423 safe area, 1 well outside it
        dy = max(0, abs(y - H / 2) - 245) / 330
        return smooth(math.hypot(dx, dy)) * (.8 + .2 * math.sin(x / 190 + PHASE[0]) * math.sin(y / 170 + PHASE[1]))
else:
    W, H, SP, WMAX, BLUR, TILE = 1200, 630, 84, 4.8, 6, False
    def heat(x, y):
        dx = max(0, abs(x - W / 2) - 520) / 120
        dy = max(0, abs(y - H / 2) - 172) / 135
        return smooth(math.hypot(dx, dy)) * (.8 + .2 * math.sin(x / 110 + PHASE[0]) * math.sin(y / 90 + PHASE[1]))

# Plate centres: a jittered grid, so plates are irregular but never huge or tiny.
cols, rows = round(W / SP), int(H / SP) + 5
cw = W / cols
base = [((gx + rng.uniform(.04, .96)) * cw, (gy - 2 + rng.uniform(.04, .96)) * SP) for gy in range(rows) for gx in range(cols)]
N = len(base)
if TILE:      # the same plates again one tile to the left and right, so a crack that crosses the seam meets itself
    pts = base + [(x - W, y) for x, y in base] + [(x + W, y) for x, y in base]
else:         # a margin of extra plates, so cracks run off the canvas instead of stopping at it
    pts = base + [((gx + rng.uniform(.04, .96)) * cw, (gy + rng.uniform(.04, .96)) * SP)
                  for gy in range(-2, rows) for gx in (-2, -1, cols, cols + 1)]
vor = Voronoi(np.array(pts))
V = vor.vertices


def jagged(p0, p1, r):
    """A crack between two plate corners: split and nudge sideways, so it is never a ruler line."""
    line = [tuple(p0), tuple(p1)]
    amp = math.dist(p0, p1) * .12
    for _ in range(3):
        nxt = [line[0]]
        for a, b in zip(line, line[1:]):
            if math.dist(a, b) > SP * .15:
                dx, dy = b[0] - a[0], b[1] - a[1]; n = math.hypot(dx, dy)
                k = r.uniform(-1, 1) * amp
                nxt.append(((a[0] + b[0]) / 2 - dy / n * k, (a[1] + b[1]) / 2 + dx / n * k))
            nxt.append(b)
        line, amp = nxt, amp * .55
    return line


def ribbon(line, widths):
    left, right = [], []
    for i, (x, y) in enumerate(line):
        x0, y0 = line[max(0, i - 1)]; x1, y1 = line[min(len(line) - 1, i + 1)]
        dx, dy = x1 - x0, y1 - y0; n = math.hypot(dx, dy) or 1
        h = widths[i] / 2
        left.append((x - dy / n * h, y + dx / n * h)); right.append((x + dy / n * h, y - dx / n * h))
    return 'M' + 'L'.join('%.1f %.1f' % p for p in left + right[::-1]) + 'Z'


# Pass 1: choose the cracks. Pass 2: draw them, thinning any end that no other crack meets.
chosen, degree = [], {}
for (sa, sb), (a, b) in zip(vor.ridge_points, vor.ridge_vertices):
    if a < 0 or b < 0:
        continue
    p0, p1 = V[a], V[b]
    mid = (p0 + p1) / 2
    if not (-SP * 1.6 < mid[0] < W + SP * 1.6 and -SP * 1.6 < mid[1] < H + SP * 1.6):
        continue
    if (p1[1], p1[0]) < (p0[1], p0[0]):      # one fixed direction, so a crack and its copy across the seam are drawn alike
        p0, p1, a, b = p1, p0, b, a
    # Randomness for this crack comes from the pair of plates it separates, so its copy in the next tile matches.
    r = np.random.default_rng([seed, min(sa % N, sb % N), max(sa % N, sb % N)]) if TILE else rng
    strength = r.uniform(0, 1) ** 1.8          # most cracks are fine, a few are wide
    keep = r.uniform() >= .22                  # some plates stay fused: the net is not complete
    shape = jagged(np.zeros(2), p1 - p0, r)    # drawn from the first corner, so a copy across the seam has the same shape
    if not keep and strength < .5:
        continue
    line = [(p0[0] + x, p0[1] + y) for x, y in shape]
    w_edge = 1.0 + (WMAX - 1.0) * strength
    widths = [max(0.0, w_edge * heat(x, y) ** .85) for x, y in line]
    if max(widths) < .55:
        continue
    chosen.append((a, b, line, widths))
    degree[a] = degree.get(a, 0) + 1; degree[b] = degree.get(b, 0) + 1

body, core, joints = [], [], {}
for a, b, line, widths in chosen:
    run = [0.0]
    for q0, q1 in zip(line, line[1:]):
        run.append(run[-1] + math.dist(q0, q1))
    total = run[-1] or 1
    if degree[a] == 1:      # a free end: the crack peters out instead of stopping square
        widths = [w * smooth(d / (total * .7)) for w, d in zip(widths, run)]
    if degree[b] == 1:
        widths = [w * smooth((total - d) / (total * .7)) for w, d in zip(widths, run)]
    if max(widths) < .5:
        continue
    body.append(ribbon(line, widths))
    if max(widths) > 2.3:
        core.append(ribbon(line, [w * .3 if w > 1.5 else 0 for w in widths]))
    for v, w in ((a, widths[0]), (b, widths[-1])):
        joints[v] = max(joints.get(v, 0), w)

defs = ('<defs><filter id="b" x="-10%" y="-25%" width="120%" height="150%"><feGaussianBlur stdDeviation="' + str(BLUR) + '"/></filter>'
        '<filter id="s" x="-60%" y="-60%" width="220%" height="220%"><feGaussianBlur stdDeviation="1.5"/></filter>'
        '<linearGradient id="hot" gradientUnits="userSpaceOnUse" x1="0" y1="0" x2="0" y2="' + str(H) + '"><stop offset="0" stop-color="#ff7d1c"/><stop offset="1" stop-color="#ffa52e"/></linearGradient>'
        '<g id="c">' + ''.join('<path d="%s"/>' % d for d in body)
        + ''.join('<circle cx="%.1f" cy="%.1f" r="%.1f"/>' % (V[v][0], V[v][1], w / 2) for v, w in joints.items() if w > .9) + '</g></defs>')
o = ['<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 %d %d">' % (W, H),
     '<!-- Cracked-ember plates, drawn for Dr.Witnesser X Clips (generated from a fixed seed). -->', defs,
     '<use href="#c" fill="#ff5200" filter="url(#b)" opacity=".82"/>',
     '<use href="#c" fill="url(#hot)"/>',
     '<g fill="#ffe6b0" fill-opacity=".92">' + ''.join('<path d="%s"/>' % d for d in core) + '</g>']
if mode != 'top':      # sparks lifting off the hot edge
    k = W / 1600
    o.append('<g fill="#ffb347">')
    for _ in range(int(40 * k)):
        x = rng.uniform(8, W - 8); lift = rng.uniform() ** 2.0
        y = H - 14 * k - lift * (H * .8 if TILE else H * .2)
        if heat(x, y) < .1:
            continue
        rad = rng.uniform(.9, 2.4) * (1 - lift * .5) * max(1, k * .8)
        o.append('<circle cx="%.0f" cy="%.0f" r="%.1f" fill-opacity="%.2f"%s/>' % (x, y, rad, rng.uniform(.3, .85) * (1 - lift * .6), ' filter="url(#s)"' if rng.uniform() < .35 else ''))
    o.append('</g>')
o.append('</svg>')
s = '\n'.join(o) + '\n'
open(out, 'w').write(s)
print(mode, seed, len(body), 'cracks', len(core), 'with a hot core', len(s), 'bytes')
