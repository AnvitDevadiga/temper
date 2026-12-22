#!/usr/bin/env python3
"""Draws the README art for Temper. Usage: make_readme_art.py <repo root> <output dir>

Every number in the images is read from files in the repository (the overnight log) or is written
down in the alt text of the image. The sprites, the font and the blocks are drawn here, in pixel.py."""
import sys, pathlib, re, collections, random

sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent))
from pixel import *  # noqa: E402,F403

ROOT = pathlib.Path(sys.argv[1])
OUT = pathlib.Path(sys.argv[2])
OUT.mkdir(parents=True, exist_ok=True)

NIGHT, INK, MUTED = "#080613", "#f5f1ff", "#b1aec3"
PINK, CYAN, GOLD, GREEN = "#ff5adc", "#4df2ff", "#ffd23f", "#5cff8a"


def svg(w, h, title, desc, body, defs=""):
    return (f'<svg xmlns="http://www.w3.org/2000/svg" width="{w}" height="{h}" viewBox="0 0 {w} {h}" '
            f'shape-rendering="crispEdges" role="img" aria-labelledby="t d"><title id="t">{title}</title>'
            f'<desc id="d">{desc}</desc><defs>{defs}</defs>{body}</svg>')


def put(name, content):
    (OUT / name).write_text(content, encoding="utf8")


def twinkle(dur, begin, lo=.15):
    return f'<animate attributeName="opacity" values="1;{lo};1" dur="{dur}s" begin="{begin}s" repeatCount="indefinite"/>'


# ------------------------------------------------------------------ shared scenery
def sky(W, ground, bands=7, colors=None):
    colors = colors or ["#06041a", "#0a0624", "#10092e", "#170b3a", "#1f0d45", "#2a1054", "#3a1566"]
    bh = ground // len(colors)
    out, defs = [], []
    for i, c in enumerate(colors):
        y0 = i * bh
        y1 = ground if i == len(colors) - 1 else (i + 1) * bh
        out.append(f'<rect x="0" y="{y0}" width="{W}" height="{y1 - y0}" fill="{c}"/>')
        if i < len(colors) - 1:
            n = colors[i + 1]
            defs.append(f'<pattern id="dz{i}" width="16" height="16" patternUnits="userSpaceOnUse"><rect width="8" height="8" fill="{n}"/>'
                        f'<rect x="8" y="8" width="8" height="8" fill="{n}"/></pattern>')
            out.append(f'<rect x="0" y="{y1 - 16}" width="{W}" height="16" fill="url(#dz{i})"/>')
    return "".join(out), "".join(defs)


def stars(rnd, W, ymax, n, twinkles=14, avoid=()):
    out = []
    i = -1
    while i < n - 1:
        x, y = rnd.randrange(8, W - 8, 4), rnd.randrange(8, ymax, 4)
        if any(a <= x <= c and b <= y <= d for a, b, c, d in avoid):
            continue
        i += 1
        col = rnd.choice(["#cfc2f2", "#ffffff", "#8a86ff", "#cfc2f2"])
        big = rnd.random() < .16
        tw = twinkle(round(rnd.uniform(2.2, 4.6), 1), round(rnd.uniform(0, 3), 1)) if i < twinkles else ""
        if big:
            out.append(f'<g fill="{col}">{tw}<rect x="{x}" y="{y + 4}" width="12" height="4"/><rect x="{x + 4}" y="{y}" width="4" height="12"/></g>')
        else:
            out.append(f'<rect x="{x}" y="{y}" width="4" height="4" fill="{col}" opacity="{rnd.choice([.45, .7, .95])}">{tw}</rect>')
    return "".join(out)


CLOUD = ["......####......", "...##########...", "..############..", "################", ".##############."]


def clouds(W, spec):
    """slow drifting pixel clouds. spec is a list of (y, scale, seconds, start offset in seconds)"""
    out = []
    for y, sc, dur, off in spec:
        cell = 8 * sc
        rects = []
        for r, row in enumerate(CLOUD):
            for c, ch in enumerate(row):
                if ch == "#":
                    rects.append(f'M{c * cell} {r * cell}h{cell}v{cell}h-{cell}z')
        d = "".join(rects)
        x0, span = -len(CLOUD[0]) * cell, W + len(CLOUD[0]) * cell
        out.append(f'<g opacity=".5"><path fill="#33196a" d="{d}"/>'
                   f'<animateTransform attributeName="transform" type="translate" values="{x0} {y};{x0 + span} {y}" dur="{dur}s" begin="-{off}s" repeatCount="indefinite"/></g>')
    return "".join(out)


def moon(x, y, cell=8):
    rows = ["..######..", ".########.", "##########", "##########", "##########", "##########", "##########", "##########", ".########.", "..######.."]
    out = [f'<rect x="{x - 24}" y="{y - 24}" width="{10 * cell + 48}" height="{10 * cell + 48}" fill="#ffeb4e" opacity=".025"/>',
           f'<rect x="{x - 12}" y="{y - 12}" width="{10 * cell + 24}" height="{10 * cell + 24}" fill="#ffeb4e" opacity=".035"/>']
    craters = {(3, 2), (4, 2), (6, 5), (6, 6), (2, 6), (7, 3)}
    for r, row in enumerate(rows):
        for c, ch in enumerate(row):
            if ch == "#":
                col = "#c9bf8a" if (c, r) in craters else ("#fff6c9" if (c + r) % 5 == 0 else "#f4edc2")
                out.append(f'<rect x="{x + c * cell}" y="{y + r * cell}" width="{cell}" height="{cell}" fill="{col}"/>')
    return "".join(out)


def ground(W, y0, rows=6, cell=8, seed=3, dim=.28):
    rnd = random.Random(seed)
    cols = W // cell + 1
    grass = ["#2f6b3a", "#285c32", "#3c8248", "#245a2f"]
    dirt = ["#5b3a22", "#4a2e1a", "#6b4528", "#523420"]
    out = []
    for r in range(rows):
        for c in range(cols):
            if r == 0:
                col = rnd.choice(grass)
            elif r == 1:
                col = rnd.choice(grass if rnd.random() < .35 else dirt)
            else:
                col = rnd.choice(dirt)
                if rnd.random() < .04:
                    col = rnd.choice(["#4df2ff", "#ff3b3b", "#ffd23f", "#8d8aa8"])
            out.append(f'<rect x="{c * cell}" y="{y0 + r * cell}" width="{cell}" height="{cell}" fill="{col}"/>')
    out.append(f'<rect x="0" y="{y0}" width="{W}" height="{rows * cell}" fill="{NIGHT}" opacity="{dim}"/>')
    out.append(f'<rect x="0" y="{y0}" width="{W}" height="4" fill="#7dd88a" opacity=".35"/>')
    return "".join(out)


ANVIL_ROWS = [(3, 22), (0, 22), (3, 22), (7, 19), (9, 17), (9, 17), (8, 18), (5, 21), (4, 22), (4, 22)]


def anvil(x, y, cell=12):
    out = []
    cols = ["#b8b5d0", "#8d8aa8", "#76738f", "#5f5c7a", "#5f5c7a", "#545170", "#4a4766", "#46435f", "#3d3a56", "#2a2840"]
    for r, (a, b) in enumerate(ANVIL_ROWS):
        out.append(f'<rect x="{x + a * cell}" y="{y + r * cell}" width="{(b - a) * cell}" height="{cell}" fill="{cols[r]}"/>')
        out.append(f'<rect x="{x + a * cell}" y="{y + r * cell}" width="{cell // 2}" height="{cell}" fill="#1c1c2e" opacity=".45"/>')
        out.append(f'<rect x="{x + (b - 1) * cell + cell // 2}" y="{y + r * cell}" width="{cell // 2}" height="{cell}" fill="#1c1c2e" opacity=".55"/>')
    out.append(f'<rect x="{x + 3 * cell}" y="{y}" width="{19 * cell}" height="3" fill="#e6e4f5"/>')
    return "".join(out)


def ingot(x, y):
    glow = (f'<rect x="{x - 24}" y="{y - 20}" width="{64 + 48}" height="{24 + 40}" fill="#ff8a1f" opacity=".10">'
            f'<animate attributeName="opacity" values=".06;.2;.06" dur="1.8s" repeatCount="indefinite"/></rect>'
            f'<rect x="{x - 12}" y="{y - 10}" width="{64 + 24}" height="{24 + 20}" fill="#ff8a1f" opacity=".14"/>')
    body = (f'<rect x="{x}" y="{y}" width="64" height="24" fill="#ff8a1f"/><rect x="{x}" y="{y}" width="64" height="8" fill="#ffd23f"/>'
            f'<rect x="{x + 8}" y="{y + 8}" width="40" height="8" fill="#ffb347"/><rect x="{x + 56}" y="{y}" width="8" height="24" fill="#c4510f"/>'
            f'<rect x="{x}" y="{y + 16}" width="64" height="8" fill="#c4510f"/>')
    rnd = random.Random(11)
    sparks = []
    for i in range(9):
        sx, sy = x + rnd.randrange(-24, 88, 4), y + rnd.randrange(-52, -4, 4)
        d = round(rnd.uniform(1.1, 2.2), 1)
        sparks.append(f'<rect x="{sx}" y="{sy}" width="4" height="4" fill="{rnd.choice(["#ffd23f", "#ff8a1f", "#fff3b0"])}" opacity="0">'
                      f'<animate attributeName="opacity" values="0;1;0" dur="{d}s" begin="{round(rnd.uniform(0, 1.6), 1)}s" repeatCount="indefinite"/>'
                      f'<animate attributeName="y" values="{sy + 12};{sy - 8}" dur="{d}s" begin="0s" repeatCount="indefinite"/></rect>')
    return glow + body + "".join(sparks)


def torch(x, ground_y):
    return (f'<rect x="{x}" y="{ground_y - 44}" width="8" height="44" fill="#6b4528"/><rect x="{x}" y="{ground_y - 44}" width="4" height="44" fill="#8a5a2b"/>'
            f'<rect x="{x - 4}" y="{ground_y - 64}" width="16" height="20" fill="#ff8a1f"><animate attributeName="opacity" values="1;.7;1" dur=".7s" repeatCount="indefinite"/></rect>'
            f'<rect x="{x}" y="{ground_y - 72}" width="8" height="12" fill="#ffd23f"><animate attributeName="opacity" values="1;.6;1" dur=".5s" repeatCount="indefinite"/></rect>'
            f'<rect x="{x - 32}" y="{ground_y - 96}" width="72" height="72" fill="#ff8a1f" opacity=".07"/>')


# ------------------------------------------------------------------ banner
def banner():
    W, H, G = 1280, 440, 392
    rnd = random.Random(2026)
    s, defs = sky(W, G)
    body = [s, stars(rnd, W, 300, 70, avoid=[(40, 20, 800, 380), (930, 10, 1270, 80)]), clouds(W, [(120, 1, 150, 40), (228, 2, 210, 130), (70, 1, 180, 90)]), moon(1040, 96)]
    # far hills, stepped
    hills = []
    x = 0
    while x < W:
        w = rnd.randrange(80, 200, 8)
        h = rnd.randrange(24, 72, 8)
        hills.append(f'<rect x="{x}" y="{G - h}" width="{w}" height="{h}" fill="#0f0925"/>')
        x += w
    body.append("".join(hills))
    body.append(ground(W, G))
    # title
    rows = [mix(PINK, CYAN, i / 6) for i in range(7)]
    body.append(block_text("TEMPER", 64, 84, 14, rows, depth=8))
    body.append(text("FINDS THE BUGS YOUR TESTS MISS,", 64, 216, 3, INK, "#000000"))
    body.append(text("THEN WRITES THE TESTS THAT CATCH THEM.", 64, 248, 3, INK, "#000000"))
    body.append(text("OVERNIGHT CREW / TIRION / OMEGA / SONARQUBE CLOUD", 64, 288, 2, MUTED, "#000000"))
    # eyebrow
    a = "NIGHT SHIFT HACKATHON"
    body.append(text(a, 64, 30, 2, GOLD, "#000000"))
    body.append(text(" / WEMAKEDEVS X SONAR X FUTURE AGI", 64 + text_width(a, 2), 30, 2, MUTED, "#000000"))
    # date panel
    body.append(panel(940, 20, 320, 52, b=4))
    body.append(text("DEC 17-23 2026", 960, 34, 2, INK, "#000000"))
    body.append(text("ONLINE", 1130, 34, 2, GREEN, "#000000"))
    # gold plate
    body.append(panel(64, 318, 648, 52, bg="#e8ca17", hi="#fff3b0", lo="#8a6b00", b=4))
    body.append(text("ONE OVERNIGHT RUN: 78.8% TO 96.3%", 88, 334, 3, "#2a1d00"))
    # scene: bugs, anvil, torches
    body.append(f'<g><animateTransform attributeName="transform" type="translate" values="0 0;0 -4;0 0" dur=".9s" repeatCount="indefinite"/>{sprite("bug", "bug", 716, G - 84, 7)}</g>')
    body.append(sprite("bug", "bug_dead", 806, G - 84, 7))
    body.append(torch(30, G))
    body.append(anvil(920, G - 120))
    body.append(ingot(1004, G - 120 - 24))
    body.append(torch(1218, G))
    body.append(f'<rect x=".5" y=".5" width="{W - 1}" height="{H - 1}" rx="14" fill="none" stroke="#2f2650"/>')
    clip = f'<clipPath id="r"><rect width="{W}" height="{H}" rx="14"/></clipPath>'
    inner = f'<g clip-path="url(#r)">{"".join(body)}</g>'
    put("banner.svg", svg(W, H, "Temper",
        "Pixel-art banner. Temper finds the bugs your tests miss, then writes the tests that catch them. Built for the WeMakeDevs "
        "Night Shift hackathon. One overnight run on class-validator took the mutation score from 78.8% to 96.3%.", inner, defs + clip))


# ------------------------------------------------------------------ data from the real log
def read_run():
    lines = (ROOT / "runs/run-20261220-112838.log").read_text(encoding="utf8").split("\n")
    order, outcome, when = [], {}, {}
    for l in lines:
        m = re.match(r"(\S+) crew\s+attempt (\d+) started on mutant (\d+): ", l)
        if m and m[3] not in order:
            order.append(m[3])
        m = re.match(r"(\S+) crew\s+proven mutant (\d+) ", l)
        if m:
            outcome[m[2]], when[m[2]] = "proven", m[1]
        m = re.match(r"(\S+) crew\s+gave_up mutant (\d+) after \d+ attempt\(s\): (.*)", l)
        if m:
            why = m[3]
            kind = "notests" if why.startswith("no tests ran") else "equiv" if "equivalent" in why else "both"
            outcome[m[2]], when[m[2]] = kind, m[1]
    secs = collections.defaultdict(float)
    for l in lines:
        m = re.match(r"\S+ writer\s+\[(\d+)-a\d+-r\d+\] .* in (\d+(?:\.\d+)?)s", l)
        if m:
            secs[m[1]] += float(m[2])
    m = [re.search(r"scout\s+(\d+) surviving", l) for l in lines[:5]]
    total = int([x for x in m if x][0][1])
    kinds = [outcome[o] for o in order] + ["notreached"] * (total - len(order))
    seconds = [secs[o] for o in order] + [0.0] * (total - len(order))
    by_hour = collections.Counter(when[o][11:13] for o in order if outcome[o] == "proven")
    cnt = collections.Counter(kinds)
    expect = {"proven": 365, "notests": 65, "equiv": 31, "both": 22, "notreached": 44}
    assert dict(cnt) == expect, (dict(cnt), expect)
    assert sum(by_hour.values()) == 365
    return kinds, by_hour, total, seconds


def read_steps():
    """'Steps: 0 replayed, 1172 fresh.' from the morning report"""
    m = re.search(r"Steps: (\d+) replayed, (\d+) fresh", (ROOT / "runs/run-20261220-112838-report.md").read_text(encoding="utf8"))
    return int(m[1]), int(m[2])


BLOCKS = {  # kind: (base, light, dark, speck)
    "proven": ("#2fc9db", "#8ff7ff", "#1a8fa6", "#e8ffff"),
    "notests": ("#b3261e", "#ff5a46", "#741212", None),
    "equiv": ("#e0b020", "#fff09a", "#a87a0c", None),
    "both": ("#d2621c", "#ff9a52", "#8f3a0a", None),
    "notreached": ("#3a3846", "#585566", "#201e2a", None),
}
BLOCK_LABEL = {"proven": "PROVEN", "notests": "NO TESTS RAN", "equiv": "EQUIVALENT", "both": "PASSED ON BOTH", "notreached": "NOT REACHED"}


def block_defs(size=20):
    out = []
    for k, (b, l, d, sp) in BLOCKS.items():
        for v in range(4):
            gem = [(1, 1), (3, 2), (2, 3)] if sp and v % 2 == 0 else ([(2, 1), (1, 3)] if sp else None)
            out.append(block_symbol(f"{k}{v}", size, b, l, d, speck=sp, seed=sum(map(ord, k)) * 31 + v, grid=5, gem=gem))
    return "".join(out)


def use(sym, x, y, scale=1):
    t = f' transform="translate({x} {y}) scale({scale:g})"'
    return f'<use href="#{sym}"{t}/>'


def count_label(n, x, y, cell=3):
    """stack count in the corner of a slot, game style"""
    return text(str(n), x, y, cell, "#ffffff", "#3f3f3f", anchor="end")


# ------------------------------------------------------------------ results (hearts, big number, inventory)
def results():
    kinds, by_hour, total, seconds = read_run()
    W, H = 1010, 584
    body = [f'<rect width="{W}" height="{H}" rx="14" fill="{NIGHT}"/>', panel(0, 0, W, H, bg="#120c22", hi="#4a3a7a", lo="#05020c", b=4)]
    body.append(text("RESULTS", 28, 24, 4, GOLD, "#3a2a00"))
    body.append(text("CLASS-VALIDATOR, ONE OVERNIGHT RUN, 20 DECEMBER 2026", 28, 62, 2, MUTED, "#000000"))
    # hearts
    def hearts(label, pct, y, col):
        out = [text(label, 28, y, 2, col, "#000000"), text(f"{pct:.1f}%", 28 + text_width(label, 2) + 16, y, 2, INK, "#000000")]
        full = pct / 5.0
        for i in range(20):
            x = 28 + i * 31
            out.append(sprite("heart", "heart_empty", x, y + 26, 3))
            frac = max(0.0, min(1.0, full - i))
            if frac > 0:
                w = max(1, round(27 * frac))
                out.append(f'<svg x="{x}" y="{y + 26}" width="{w}" height="24" viewBox="0 0 {w} 24" overflow="hidden">{sprite("heart", "heart", 0, 0, 3)}</svg>')
        return "".join(out)
    body.append(hearts("BEFORE", 78.8, 104, MUTED))
    body.append(hearts("AFTER", 96.3, 176, GREEN))
    body.append(text("EACH HEART IS 5% OF THE PLANTED BUGS THAT YOUR TESTS CATCH", 28, 248, 2, MUTED, "#000000"))
    # big number + bar
    bx = 700
    body.append(text("96.3%", bx, 96, 8, "#7cff3a", "#0b2a00"))
    body.append(text("WAS 78.8%", bx, 164, 2, MUTED, "#000000"))
    body.append(text("2394 OF 2486 BUGS CAUGHT", bx, 186, 2, MUTED, "#000000"))
    body.append(f'<rect x="{bx}" y="212" width="282" height="16" fill="#05020c"/><rect x="{bx + 2}" y="214" width="278" height="12" fill="#2a2240"/>')
    body.append(f'<rect x="{bx + 2}" y="214" width="{round(278 * .963)}" height="12" fill="#7cff3a"/><rect x="{bx + 2}" y="214" width="{round(278 * .963)}" height="4" fill="#caff9a"/>')
    body.append(f'<rect x="{bx + 2 + round(278 * .788)}" y="208" width="4" height="26" fill="#ffffff"/>')
    body.append(text("BEFORE", bx + 2 + round(278 * .788) - 42, 240, 2, INK, "#000000"))
    # inventory
    body.append(text("INVENTORY", 28, 286, 3, GOLD, "#3a2a00"))
    items = [
        ("gem", "diamond", 365, "PROVEN"), ("gem", "emerald", 365, "MERGED"), ("book", "book", 586, "WRITER CALLS"), ("clock", "clock", 8, "HOURS RUN"),
        ("spy", "spy", 527, "BUGS FOUND"), ("gem", "redstone", 118, "GAVE UP"), ("BLOCK", "notreached0", 44, "NOT REACHED"), ("chest", "ender", 512, "RECEIPTS"),
    ]
    sx0, sy0, cw, rh, ss = 28, 326, 152, 124, 84
    for i, (spr, pal, n, label) in enumerate(items):
        cx, cy = sx0 + (i % 4) * cw, sy0 + (i // 4) * rh
        body.append(slot(cx, cy, ss))
        if spr == "BLOCK":
            body.append(use(pal, cx + 18, cy + 18, 2.4))
        else:
            body.append(sprite(spr, pal, cx + 12, cy + 12, 5))
        body.append(count_label(n, cx + ss - 6, cy + ss - 24))
        body.append(text(label, cx, cy + ss + 6, 2, MUTED, "#000000"))
    # tooltip for the first slot
    tx, ty, tw, th = 640, 326, 342, 214
    body.append(f'<rect x="{tx}" y="{ty}" width="{tw}" height="{th}" fill="#100010"/><rect x="{tx + 2}" y="{ty + 2}" width="{tw - 4}" height="{th - 4}" fill="#2d0a63"/>'
                f'<rect x="{tx + 4}" y="{ty + 4}" width="{tw - 8}" height="{th - 8}" fill="#12001f"/>')
    body.append(text("PROVEN TEST", tx + 18, ty + 16, 3, "#ffffff", "#3f3f3f"))
    for j, ln in enumerate(["PASSES ON THE REAL CODE,", "FAILS ON THE BUGGED CODE,", "PASSES AGAIN ON REAL CODE."]):
        body.append(text(ln, tx + 18, ty + 54 + j * 22, 2, "#a0a0ff", "#14142a"))
    body.append(text("365 OF 365 ARE MERGED", tx + 18, ty + 132, 2, GREEN, "#06240f"))
    body.append(text("AFTER SONARQUBE PASSED", tx + 18, ty + 156, 2, GREEN, "#06240f"))
    inner = "".join(body)
    put("results.svg", svg(W, H, "Results",
        "Results of one overnight run on class-validator. The mutation score went from 78.8 percent to 96.3 percent, 2,394 of 2,486 planted bugs caught. "
        "365 tests were proven and all 365 are merged after SonarQube passed. The Writer made 586 calls. The crew ran 8 hours. The crew found 527 surviving bugs, "
        "gave up on 118, and did not reach 44. The ledger has 512 receipts.", inner, block_defs()))


# ------------------------------------------------------------------ the night city (one cube per planted bug)
LEVELS = [(12, 1), (15, 2), (20, 3), (30, 4), (50, 5), (1e9, 6)]  # writer seconds -> height level


def level(sec):
    if sec <= 0:
        return 0
    return next(l for t, l in LEVELS if sec < t)


def night_city():
    kinds, by_hour, total, seconds = read_run()
    W, H = 1010, 860
    rows, cols, hw, hh, unit = 17, 31, 14, 7, 5
    assert rows * cols == total == len(kinds)
    ox, oy = 262, 112

    def scr(c, r):
        return ox + (c - r) * hw, oy + (c + r) * hh

    body = [panel(0, 0, W, H, bg="#120c22", hi="#4a3a7a", lo="#05020c", b=4)]
    body.append(text("NIGHT CITY", 28, 24, 4, GOLD, "#3a2a00"))
    body.append(text("ONE BLOCK PER PLANTED BUG. TALLER MEANS TIRION TOOK LONGER.", 28, 62, 2, MUTED, "#000000"))
    # the land under the city
    top = scr(-.5, -.5); right = scr(cols - .5, -.5); bot = scr(cols - .5, rows - .5); left = scr(-.5, rows - .5)
    th = 14
    pts = lambda *p: " ".join(f"{x},{y}" for x, y in p)
    body.append(f'<polygon points="{pts(left, bot, (bot[0], bot[1] + th), (left[0], left[1] + th))}" fill="#4a2e1a" stroke="#4a2e1a"/>')
    body.append(f'<polygon points="{pts(bot, right, (right[0], right[1] + th), (bot[0], bot[1] + th))}" fill="#33200f" stroke="#33200f"/>')
    body.append(f'<polygon points="{pts(top, right, bot, left)}" fill="#17372a" stroke="#17372a"/>')
    cnt = collections.Counter(kinds)
    cubes = []
    for i, k in enumerate(kinds):
        c, r = i // rows, i % rows
        cubes.append((c + r, c, r, k, level(seconds[i]), i))
    for _, c, r, k, lv, i in sorted(cubes):
        base, light, dark, sp = BLOCKS[k]
        x, y = scr(c, r)
        hgt = lv * unit if k != "notreached" else 3
        t = y - hgt
        body.append(f'<polygon points="{pts((x - hw, t), (x, t + hh), (x, y + hh), (x - hw, y))}" fill="{base}" stroke="{base}"/>')
        body.append(f'<polygon points="{pts((x + hw, t), (x, t + hh), (x, y + hh), (x + hw, y))}" fill="{dark}" stroke="{dark}"/>')
        body.append(f'<polygon points="{pts((x, t - hh), (x + hw, t), (x, t + hh), (x - hw, t))}" fill="{light}" stroke="{light}"/>')
        if sp and (c * 5 + r * 3) % 4 == 0:
            body.append(f'<rect x="{x - 2}" y="{t - 2}" width="4" height="2" fill="{sp}"/>')
    # legend
    lx, ly = 716, 100
    body.append(text("LEGEND", lx, ly, 3, INK, "#000000"))
    for j, k in enumerate(["proven", "notests", "equiv", "both", "notreached"]):
        y = ly + 40 + j * 40
        b_, l_, d_, _ = BLOCKS[k]
        body.append(f'<polygon points="{pts((lx, y + 4), (lx + 14, y + 11), (lx + 14, y + 25), (lx, y + 18))}" fill="{b_}" stroke="{b_}"/>'
                    f'<polygon points="{pts((lx + 28, y + 4), (lx + 14, y + 11), (lx + 14, y + 25), (lx + 28, y + 18))}" fill="{d_}" stroke="{d_}"/>'
                    f'<polygon points="{pts((lx + 14, y - 3), (lx + 28, y + 4), (lx + 14, y + 11), (lx, y + 4))}" fill="{l_}" stroke="{l_}"/>')
        body.append(text(BLOCK_LABEL[k], lx + 42, y + 2, 2, INK, "#000000"))
        body.append(text(str(cnt[k]), lx + 42, y + 20, 2, GOLD, "#000000"))
    notes = [f"{total - cnt['notreached']} TRIED, {total} IN ALL", "ORDER: DOWN THE LEFT", "EDGE FIRST, THEN ACROSS.", "",
             "EQUIVALENT IS TIRION'S", "OWN CLAIM. IT WAS NOT", "CHECKED.", "",
             "NO TESTS RAN: 60 BUGS DID", "NOT COMPILE WHEN PLANTED,", "5 ARE UNEXPLAINED."]
    for j, ln in enumerate(notes):
        if ln:
            body.append(text(ln, lx, ly + 246 + j * 20, 2, MUTED, "#000000"))
    # height key
    ky = 500
    body.append(text("HEIGHT IS TIRION SECONDS", 28, ky, 2, INK, "#000000"))
    labels = ["<12", "12-15", "15-20", "20-30", "30-50", ">50"]
    for n, lab in enumerate(labels, start=1):
        x0 = 28 + (n - 1) * 112
        base, light, dark, _ = BLOCKS["proven"]
        y = ky + 66
        t = y - n * unit
        body.append(f'<polygon points="{pts((x0, t), (x0 + 14, t + 7), (x0 + 14, y + 7), (x0, y))}" fill="{base}" stroke="{base}"/>'
                    f'<polygon points="{pts((x0 + 28, t), (x0 + 14, t + 7), (x0 + 14, y + 7), (x0 + 28, y))}" fill="{dark}" stroke="{dark}"/>'
                    f'<polygon points="{pts((x0 + 14, t - 7), (x0 + 28, t), (x0 + 14, t + 7), (x0, t))}" fill="{light}" stroke="{light}"/>')
        body.append(text(lab, x0 + 36, ky + 50, 2, MUTED, "#000000"))
    # towers: proven tests per hour
    ty = 636
    body.append(text("PROVEN TESTS PER HOUR, UTC", 28, ty, 3, INK, "#000000"))
    body.append(text("ONE BLOCK IS 5 TESTS. HOURS 11 AND 19 ARE PARTLY IN THE RUN.", 28, ty + 30, 2, MUTED, "#000000"))
    base_y = H - 44
    hours = [f"{h:02d}" for h in range(11, 20)]
    base, light, dark, _ = BLOCKS["proven"]

    def bar(x, y, h):
        e = 2 if h >= 6 else 1
        return (f'<rect x="{x}" y="{y}" width="32" height="{h}" fill="{base}"/><rect x="{x}" y="{y}" width="32" height="{e}" fill="{light}"/>'
                f'<rect x="{x}" y="{y + h - e}" width="32" height="{e}" fill="{dark}"/><rect x="{x}" y="{y}" width="{e}" height="{h}" fill="{light}" opacity=".5"/>')
    for i, h in enumerate(hours):
        n = by_hour[h]
        x = 60 + i * 104
        full, rem = divmod(n, 5)
        for b in range(full):
            body.append(bar(x, base_y - (b + 1) * 10 + 1, 9))
        top = base_y - full * 10
        if rem:
            hgt = max(2, round(9 * rem / 5))
            body.append(bar(x, top - hgt, hgt))
            top -= hgt + 1
        body.append(text(str(n), x + 16, top - 24, 2, GOLD, "#000000", anchor="middle"))
        body.append(text(h, x + 16, base_y + 12, 2, INK, "#000000", anchor="middle"))
    body.append(f'<rect x="40" y="{base_y}" width="{W - 80}" height="4" fill="#4a3a7a"/>')
    desc = ("Night city. One block for each of the 527 bugs the Scout found, in the order the crew tried them. A taller block means Tirion spent more time writing "
            f"the test. {cnt['proven']} blocks are proven tests, {cnt['notests']} are bugs where no tests ran (60 of them do not compile when planted and 5 are unexplained), "
            f"{cnt['equiv']} are bugs Tirion called equivalent, {cnt['both']} are bugs where the test passed on the real code and on the bugged code, "
            f"and {cnt['notreached']} were not reached. A second chart shows proven tests per hour, from 11:00 to 19:00 UTC: "
            + ", ".join(f"{h} had {by_hour[h]}" for h in hours) + ".")
    put("night-city.svg", svg(W, H, "Night city", desc, "".join(body), block_defs()))


# ------------------------------------------------------------------ the crew (hotbar)
def crew():
    replayed, fresh = read_steps()
    W, H = 1010, 466
    body = [panel(0, 0, W, H, bg="#120c22", hi="#4a3a7a", lo="#05020c", b=4)]
    body.append(text("THE CREW", 28, 24, 4, GOLD, "#3a2a00"))
    body.append(text("ONE TEST PER SURVIVING BUG", 28, 62, 2, MUTED, "#000000"))
    roles = [("SCOUT", "STRYKER", "spy", "spy"), ("WRITER", "TIRION", "book", "book"), ("REFEREE", "THE PROOF", "shield", "shield"),
             ("PUBLISH", "SONARQUBE", "gem", "emerald"), ("REPORTER", "THE REPORT", "paper", "paper")]
    sw, gap = 128, 28
    x0 = (W - (5 * sw + 4 * gap)) // 2
    y0 = 108
    for i, (name, tag, spr, pal) in enumerate(roles):
        x = x0 + i * (sw + gap)
        sel = (name == "WRITER")
        if sel:
            body.append(f'<rect x="{x - 6}" y="{y0 - 6}" width="{sw + 12}" height="{sw + 12}" fill="#ffffff"/>')
        body.append(slot(x, y0, sw, bg="#0b0716"))
        body.append(sprite(spr, pal, x + 22, y0 + 22, 7))
        body.append(text(str(i + 1), x + 10, y0 + 10, 2, "#ffffff", "#3f3f3f"))
        body.append(text(name, x + sw // 2, y0 + sw + 18, 3, INK, "#000000", anchor="middle"))
        body.append(text(tag, x + sw // 2, y0 + sw + 50, 2, CYAN if not sel else PINK, "#000000", anchor="middle"))
        if i < 4:
            body.append(text(">", x + sw + gap // 2 - 7, y0 + sw // 2 - 10, 3, CYAN, "#000000"))
    # omega chest
    cy = 330
    body.append(f'<rect x="28" y="{cy - 14}" width="{W - 56}" height="4" fill="#2d2250"/>')
    body.append(sprite("chest", "ender", 36, cy + 4, 6))
    body.append(text("OMEGA JOURNAL", 130, cy + 2, 3, PINK, "#2a0a24"))
    lines = ["EVERY STEP IS SAVED TO DISK. AFTER KILL -9 THE CREW TAKES OVER THE",
             "STEP THAT WAS IN FLIGHT AND READS FINISHED STEPS BACK FROM THE JOURNAL.",
             f"OVERNIGHT RUN: {fresh} STEPS RAN FRESH, {replayed} WERE REPLAYED, 512 RECEIPTS."]
    for j, ln in enumerate(lines):
        body.append(text(ln, 130, cy + 36 + j * 22, 2, MUTED, "#000000"))
    put("crew.svg", svg(W, H, "The crew",
        f"The crew as a hotbar of five slots. Slot 1 Scout, which uses Stryker to plant bugs and list the survivors. Slot 2 Writer, which is Tirion. "
        "Slot 3 Referee, the proof. Slot 4 Publish, which opens a pull request per proven test, merged after SonarQube passes. Slot 5 Reporter, which writes the "
        "morning report. Under them is the Omega journal: every step is saved to disk, and after kill -9 the crew takes over the step that was in flight. "
        "In the overnight run {fresh:,} steps ran fresh, {replayed} were replayed, and the ledger has 512 receipts.", "".join(body)))


# ------------------------------------------------------------------ achievements
def achievements():
    W, H = 1010, 252
    items = [("clock", "clock", "NIGHT SHIFT", ["THE CREW RAN 8 HOURS WITH", "NOBODY TOUCHING IT."]),
             ("tnt", "tnt", "PULL THE PLUG", ["KILL -9 THE CREW, START IT", "AGAIN, NOTHING IS REPEATED."]),
             ("gem", "emerald", "QUALITY GATE", ["365 PULL REQUESTS MERGED,", "EACH AFTER SONARQUBE PASSED."]),
             ("paper", "paper", "SHOW YOUR WORK", ["EVERY HAND STEP AND EVERY", "UNVERIFIED CLAIM IS LISTED."])]
    body = []
    tw, th, gx, gy = 489, 112, 32, 28
    for i, (spr, pal, title, desc) in enumerate(items):
        x, y = (i % 2) * (tw + gx), (i // 2) * (th + gy)
        body.append(panel(x, y, tw, th, bg="#120c22", hi="#8d7ad6", lo="#05020c", b=4))
        body.append(slot(x + 16, y + 18, 76, bg="#2a1d4d", hi="#0b0716", lo="#5b4a8c"))
        body.append(sprite(spr, pal, x + 22, y + 24, 5))
        body.append(text("ACHIEVEMENT UNLOCKED", x + 108, y + 16, 2, GOLD, "#3a2a00"))
        body.append(text(title, x + 108, y + 40, 3, "#ffffff", "#3f3f3f"))
        for j, ln in enumerate(desc):
            body.append(text(ln, x + 108, y + 70 + j * 20, 2, MUTED, "#000000"))
    put("achievements.svg", svg(W, H, "Achievements",
        "Four achievements. Night shift: the crew ran 8 hours with nobody touching it. Pull the plug: kill -9 the crew, start it again, and nothing is repeated. "
        "Quality gate: 365 pull requests merged, each after SonarQube passed. Show your work: every hand step and every unverified claim is listed.", "".join(body)))


# ------------------------------------------------------------------ divider and debug footer
def divider():
    W, H = 1010, 40
    rnd = random.Random(21)
    top = 16
    body = [ground(W, top, rows=3, cell=8, seed=5, dim=.18)]
    for x in range(0, W, 8):
        t = rnd.random()
        if t < .30:
            h = rnd.choice([4, 4, 8])
            body.append(f'<rect x="{x}" y="{top - h}" width="8" height="{h}" fill="{rnd.choice(["#2f6b3a", "#3c8248", "#285c32"])}" opacity=".85"/>')
        elif t < .36:
            head = rnd.choice(["#ff5adc", "#ffd23f", "#4df2ff", "#ffffff"])
            body.append(f'<rect x="{x + 2}" y="{top - 8}" width="4" height="8" fill="#3c8248"/><rect x="{x}" y="{top - 12}" width="8" height="8" fill="{head}" opacity=".9"/>'
                        f'<rect x="{x + 2}" y="{top - 10}" width="4" height="4" fill="#ffeb4e"/>')
    put("divider.svg", svg(W, H, "Divider", "A strip of grass, flowers and dirt blocks.", "".join(body)))


def watch():
    W, H = 1010, 112
    body = [panel(0, 0, W, H, bg="#120c22", hi="#8d7ad6", lo="#05020c", b=4)]
    body.append(slot(24, 14, 84, bg="#2a1d4d", hi="#0b0716", lo="#5b4a8c"))
    px = 6
    tri = []
    for i, n in enumerate([1, 2, 3, 4, 5, 6, 5, 4, 3, 2, 1]):
        tri.append(f'<rect x="50" y="{23 + i * px}" width="{n * px}" height="{px}" fill="{PINK}"/>')
        tri.append(f'<rect x="50" y="{23 + i * px}" width="{px}" height="{px}" fill="#ffc2ee"/>')
    body.append('<g>' + "".join(tri) + '<animate attributeName="opacity" values="1;.55;1" dur="1.6s" repeatCount="indefinite"/></g>')
    body.append(text("WATCH THE DEMO", 130, 20, 5, GOLD, "#3a2a00"))
    body.append(text("LESS THAN 3 MINUTES. TIRION, THE 8-HOUR LOG AND THE LIVE KILL -9 TEST.", 130, 74, 2, MUTED, "#000000"))
    body.append(f'<g>{text("CLICK TO PLAY", W - 28, 26, 3, GREEN, "#06240f", anchor="end")}<animate attributeName="opacity" values="1;0;1" dur="1.4s" calcMode="discrete" repeatCount="indefinite"/></g>')
    put("watch.svg", svg(W, H, "Watch the demo video",
        "Button that opens the demo video on YouTube. The video is less than 3 minutes. It shows Tirion's session records, the 8-hour overnight log, and the live kill -9 test.",
        "".join(body)))


def debug():
    W, H = 1010, 268
    left = ["TEMPER 0.1.0", "RUN RUN-20261220-112838", "CREW 8H 0M 29S, STOPPED ON ITS DEADLINE", "LEDGER 512 RECEIPTS, VERIFY OK",
            "PULL REQUESTS 365 MERGED, 0 OPEN, 0 BLOCKED", "TESTS 613 PASSED, COVERAGE 95.7%", "SONARQUBE GATE OK"]
    right = ["WRITER TIRION, CLAUDE-HAIKU-5-5", "WRITER CALLS 586", "MAC: MACBOOK AIR M4, 16 GB, NO FAN", "SCORING RUN: 3 STRYKER WORKERS", "SNAPSHOT 22 DEC 2026"]
    body = [f'<rect width="{W}" height="{H}" rx="10" fill="#0b0716"/>']
    for j, ln in enumerate(left):
        w = text_width(ln, 2) + 12
        body.append(f'<rect x="16" y="{16 + j * 30}" width="{w}" height="26" fill="#000000" opacity=".55"/>')
        body.append(text(ln, 22, 22 + j * 30, 2, "#e0e0e0", "#3f3f3f"))
    for j, ln in enumerate(right):
        w = text_width(ln, 2) + 12
        body.append(f'<rect x="{W - 16 - w}" y="{16 + j * 30}" width="{w}" height="26" fill="#000000" opacity=".55"/>')
        body.append(text(ln, W - 22, 22 + j * 30, 2, "#e0e0e0", "#3f3f3f", anchor="end"))
    body.append(text("DRAWN BY DOCS/ART/MAKE_README_ART.PY FROM THE FILES IN RUNS/", W // 2, H - 32, 2, MUTED, "#000000", anchor="middle"))
    put("debug.svg", svg(W, H, "Debug screen",
        "A debug-screen style summary. Temper 0.1.0. Run run-20261220-112838. The crew ran 8 hours 0 minutes 29 seconds and stopped on its deadline. "
        "The ledger has 512 receipts and verifies. 365 pull requests merged, 0 open, 0 blocked. 613 tests pass with 95.7 percent coverage. The SonarQube gate is OK. "
        "The Writer is Tirion on claude-haiku-5-5 and made 586 calls. Snapshot of 22 December 2026.", "".join(body)))


banner()
results()
night_city()
crew()
achievements()
divider()
watch()
debug()
print("wrote", sorted(p.name for p in OUT.glob("*.svg")))
