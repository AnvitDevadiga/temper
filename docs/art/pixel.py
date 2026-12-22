"""Tiny pixel-art toolkit for the Temper README: an original 5x7 font, original sprites and block textures.
Everything is drawn as SVG rectangles, so it renders the same everywhere and needs no fonts."""
import random

# ------------------------------------------------------------------ font (5 x 7, upper case only)
_F = {
 "A": ".###.|#...#|#...#|#####|#...#|#...#|#...#", "B": "####.|#...#|#...#|####.|#...#|#...#|####.",
 "C": ".###.|#...#|#....|#....|#....|#...#|.###.", "D": "####.|#...#|#...#|#...#|#...#|#...#|####.",
 "E": "#####|#....|#....|####.|#....|#....|#####", "F": "#####|#....|#....|####.|#....|#....|#....",
 "G": ".###.|#...#|#....|#.###|#...#|#...#|.###.", "H": "#...#|#...#|#...#|#####|#...#|#...#|#...#",
 "I": ".###.|..#..|..#..|..#..|..#..|..#..|.###.", "J": "..###|...#.|...#.|...#.|...#.|#..#.|.##..",
 "K": "#...#|#..#.|#.#..|##...|#.#..|#..#.|#...#", "L": "#....|#....|#....|#....|#....|#....|#####",
 "M": "#...#|##.##|#.#.#|#.#.#|#...#|#...#|#...#", "N": "#...#|##..#|#.#.#|#..##|#...#|#...#|#...#",
 "O": ".###.|#...#|#...#|#...#|#...#|#...#|.###.", "P": "####.|#...#|#...#|####.|#....|#....|#....",
 "Q": ".###.|#...#|#...#|#...#|#.#.#|#..#.|.##.#", "R": "####.|#...#|#...#|####.|#.#..|#..#.|#...#",
 "S": ".####|#....|#....|.###.|....#|....#|####.", "T": "#####|..#..|..#..|..#..|..#..|..#..|..#..",
 "U": "#...#|#...#|#...#|#...#|#...#|#...#|.###.", "V": "#...#|#...#|#...#|#...#|#...#|.#.#.|..#..",
 "W": "#...#|#...#|#...#|#.#.#|#.#.#|##.##|#...#", "X": "#...#|#...#|.#.#.|..#..|.#.#.|#...#|#...#",
 "Y": "#...#|#...#|.#.#.|..#..|..#..|..#..|..#..", "Z": "#####|....#|...#.|..#..|.#...|#....|#####",
 "0": ".###.|#...#|#..##|#.#.#|##..#|#...#|.###.", "1": "..#..|.##..|..#..|..#..|..#..|..#..|.###.",
 "2": ".###.|#...#|....#|...#.|..#..|.#...|#####", "3": "####.|....#|....#|.###.|....#|....#|####.",
 "4": "...#.|..##.|.#.#.|#..#.|#####|...#.|...#.", "5": "#####|#....|####.|....#|....#|#...#|.###.",
 "6": ".###.|#....|#....|####.|#...#|#...#|.###.", "7": "#####|....#|...#.|..#..|.#...|.#...|.#...",
 "8": ".###.|#...#|#...#|.###.|#...#|#...#|.###.", "9": ".###.|#...#|#...#|.####|....#|....#|.###.",
 ".": ".....|.....|.....|.....|.....|.##..|.##..", ",": ".....|.....|.....|.....|.##..|..#..|.#...",
 ":": ".....|.##..|.##..|.....|.##..|.##..|.....", "-": ".....|.....|.....|#####|.....|.....|.....",
 "+": ".....|..#..|..#..|#####|..#..|..#..|.....", "/": "....#|....#|...#.|..#..|.#...|#....|#....",
 "%": "##..#|##..#|...#.|..#..|.#...|#..##|#..##", "(": "...#.|..#..|.#...|.#...|.#...|..#..|...#.",
 ")": ".#...|..#..|...#.|...#.|...#.|..#..|.#...", "!": "..#..|..#..|..#..|..#..|..#..|.....|..#..",
 "?": ".###.|#...#|....#|...#.|..#..|.....|..#..", ">": "#....|.#...|..#..|...#.|..#..|.#...|#....",
 "<": "....#|...#.|..#..|.#...|..#..|...#.|....#", "=": ".....|#####|.....|#####|.....|.....|.....",
 "'": "..#..|..#..|.....|.....|.....|.....|.....", "_": ".....|.....|.....|.....|.....|.....|#####",
 "#": ".#.#.|#####|.#.#.|.#.#.|#####|.#.#.|.....", "*": ".....|#.#.#|.###.|#####|.###.|#.#.#|.....",
}
FONT = {k: [r for r in v.split("|")] for k, v in _F.items()}
for _k, _rows in FONT.items():
    assert len(_rows) == 7 and all(len(r) == 5 for r in _rows), _k
SPACE = 4  # cells


def _glyph(ch):
    return FONT.get(ch.upper(), FONT["?"])


def text_cells(text):
    """cell width of the text, glyphs are 5 wide with a 1 cell gap"""
    w = 0
    for ch in text:
        w += SPACE if ch == " " else 6
    return max(w - 1, 0)


def text_width(text, cell):
    return text_cells(text) * cell


def _runs(row):
    out, i = [], 0
    while i < len(row):
        if row[i] == "#":
            j = i
            while j < len(row) and row[j] == "#":
                j += 1
            out.append((i, j - i))
            i = j
        else:
            i += 1
    return out


def text_rects(text, x, y, cell):
    """list of (x, y, w, h, row) rectangles for the text"""
    rects, cx = [], 0
    for ch in text:
        if ch == " ":
            cx += SPACE
            continue
        g = _glyph(ch)
        for r, row in enumerate(g):
            for start, n in _runs(row):
                rects.append((x + (cx + start) * cell, y + r * cell, n * cell, cell, r))
        cx += 6
    return rects


def _path(rects, off=0):
    return "".join(f"M{a + off} {b + off}h{c}v{d}h-{c}z" for a, b, c, d, _ in rects)


def text(text, x, y, cell, fill, shadow=None, anchor="start"):
    """pixel text as svg, one path per colour. shadow is a colour, drawn half a cell down and right (game style)."""
    w = text_width(text, cell)
    if anchor == "middle":
        x -= w // 2
    elif anchor == "end":
        x -= w
    rr = text_rects(text, x, y, cell)
    parts = []
    if shadow:
        parts.append(f'<path fill="{shadow}" d="{_path(rr, cell // 2 or 1)}"/>')
    parts.append(f'<path fill="{fill}" d="{_path(rr)}"/>')
    return "".join(parts)


def mix(c1, c2, t):
    a = [int(c1[i:i + 2], 16) for i in (1, 3, 5)]
    b = [int(c2[i:i + 2], 16) for i in (1, 3, 5)]
    return "#%02x%02x%02x" % tuple(round(a[i] + (b[i] - a[i]) * t) for i in range(3))


def block_text(txt, x, y, cell, row_colors, depth=7, side="#1a0c33"):
    """big voxel letters: every cell is a lit block, with a solid extrusion behind them"""
    # expand the text into single cells
    singles = []
    cx = 0
    for ch in txt:
        if ch == " ":
            cx += SPACE
            continue
        for r, row in enumerate(_glyph(ch)):
            for i, c in enumerate(row):
                if c == "#":
                    singles.append((cx + i, r))
        cx += 6
    out = [f'<g fill="{side}">']
    # extrusion: runs of cells repeated along the diagonal
    rows = {}
    for cxi, r in singles:
        rows.setdefault(r, []).append(cxi)
    for d in range(depth, 0, -1):
        for r, xs in rows.items():
            xs = sorted(xs)
            i = 0
            while i < len(xs):
                j = i
                while j + 1 < len(xs) and xs[j + 1] == xs[j] + 1:
                    j += 1
                out.append(f'<rect x="{x + xs[i] * cell + d}" y="{y + r * cell + d}" width="{(j - i + 1) * cell}" height="{cell}"/>')
                i = j + 1
    out.append("</g>")
    b = max(2, cell // 6)
    for cxi, r in singles:
        base = row_colors[r]
        px, py = x + cxi * cell, y + r * cell
        out.append(f'<rect x="{px}" y="{py}" width="{cell}" height="{cell}" fill="{base}"/>')
        out.append(f'<rect x="{px}" y="{py}" width="{cell}" height="{b}" fill="{mix(base, "#ffffff", .45)}"/>')
        out.append(f'<rect x="{px}" y="{py}" width="{b}" height="{cell}" fill="{mix(base, "#ffffff", .25)}"/>')
        out.append(f'<rect x="{px}" y="{py + cell - b}" width="{cell}" height="{b}" fill="{mix(base, "#000000", .35)}"/>')
        out.append(f'<rect x="{px + cell - b}" y="{py}" width="{b}" height="{cell}" fill="{mix(base, "#000000", .22)}"/>')
    return "".join(out)


# ------------------------------------------------------------------ sprites (12 x 12 unless noted)
_S = {
 "gem": """
.....oo.....
....obbo....
...obwbbo...
..obwbbbbo..
.obwbbbbbdo.
obbbbbbbbddo
obbbbbbbbddo
.obbbbbbddo.
..obbbbddo..
...obbddo...
....obdo....
.....oo.....""",
 "book": """
............
..oooooooo..
.oppppppppo.
.opkkkkkkpo.
.oppppppppo.
.opppwwpppo.
.opppwwpppo.
.oppppppppo.
.oppppppppo.
.oaaaaaaaao.
..oooooooo..
............""",
 "clock": """
...oooooo...
..oyyyyyyo..
.oyyyyhyyyo.
.oyyyyhyyyo.
oyyyyyhyyyyo
oyyyyyhhhhyo
oyyyyyyyyyyo
oyyyyyyyyyyo
.oyyyyyyyyo.
.oyyyyyyyyo.
..oyyyyyyo..
...oooooo...""",
 "spy": """
...oooo.....
..owwwwo....
.owcccwwo...
.owcwwwwo...
.owcwwwwo...
.owwwwwwo...
..owwwwo....
...oooohh...
.......hhh..
........hhh.
.........hh.
............""",
 "chest": """
............
.oooooooooo.
.obbbbbbbbo.
.obbbbbbbbo.
.oddddddddo.
.obbbggbbbo.
.obbbggbbbo.
.obbbbbbbbo.
.obbbbbbbbo.
.oooooooooo.
............
............""",
 "tnt": """
......yk....
.......k....
.oooooooooo.
.orrrrrrrro.
.orrrrrrrro.
.owwwwwwwwo.
.owkwkkwkwo.
.owwwwwwwwo.
.orrrrrrrro.
.orrrrrrrro.
.oooooooooo.
............""",
 "funnel": """
............
.oooooooooo.
.oggggggggo.
..oggggggo..
...oggggo...
....oggo....
....oggo....
....oggo....
.....oo.....
............
............
............""",
 "paper": """
............
..oooooooo..
..owwwwwwo..
..owkkkkwo..
..owwwwwwo..
..owkkkkwo..
..owwwwwwo..
..owkkwwwo..
..owwwwwwo..
..oooooooo..
............
............""",
 "shield": """
.oooooooooo.
.obbbbbbbbo.
.obwwbbbbbo.
.obwbbbbbbo.
.obwbbbbbbo.
.obbbbbbbbo.
..obbbbbbo..
..obbbbbbo..
...obbbbo...
....obbo....
.....oo.....
............""",
 "bug": """
.o........o.
..o......o..
...oooooo...
..oggggggo..
..ogrggrgo..
.ooggggggoo.
o.oggddggo.o
.ooggddggoo.
o.oggddggo.o
.ooggggggoo.
...oggggo...
....oooo....""",
 "heart": """
.ooo.ooo.
orrrorrro
orwrrrrro
orrrrrrro
.orrrrro.
..orrro..
...oro...
....o....""",
}
SPR = {}
for _n, _s in _S.items():
    _rows = [r for r in _s.strip("\n").split("\n")]
    assert len({len(r) for r in _rows}) == 1, (_n, [len(r) for r in _rows])
    SPR[_n] = _rows

PAL = {
 "diamond": dict(o="#0a4f63", b="#4df2ff", w="#d6ffff", d="#1aa8c4"),
 "emerald": dict(o="#0a5a2c", b="#2ee67a", w="#c0ffd9", d="#13a050"),
 "redstone": dict(o="#4d0a0a", b="#ff3b3b", w="#ffb8b8", d="#a31515"),
 "gold": dict(o="#5a3d00", b="#ffd23f", w="#fff3b0", d="#c9921a"),
 "book": dict(o="#1c0f3a", p="#7a4dff", k="#ffd23f", w="#efe6ff", a="#f5ecd7"),
 "clock": dict(o="#c9921a", y="#f5ecd7", h="#2a1d4d"),
 "spy": dict(o="#1c0f3a", w="#6fd2ff", c="#ffffff", h="#8a5a2b"),
 "chest": dict(o="#1c0f3a", b="#8a5a2b", d="#5e3b1a", g="#ffd23f"),
 "ender": dict(o="#10061f", b="#3b8f86", d="#245a54", g="#ff5adc"),
 "tnt": dict(o="#3a0a0a", r="#e23b2e", w="#f4ead2", k="#2a1d1d", y="#ffd23f"),
 "funnel": dict(o="#1c1c2e", g="#8d8aa8"),
 "paper": dict(o="#5e3b1a", w="#f5ecd7", k="#6b5a3a"),
 "shield": dict(o="#0a2a63", b="#4d7dff", w="#cfe0ff"),
 "bug": dict(o="#10061f", g="#7a3dd1", d="#4a1f8a", r="#ff3b3b"),
 "bug_dead": dict(o="#10061f", g="#6a6a7e", d="#4a4a5c", r="#10061f"),
 "heart": dict(o="#2a0a14", r="#ff3b4d", w="#ffc2c8"),
 "heart_empty": dict(o="#2a2438", r="#3a3350", w="#4b4466"),
}


def sprite(name, pal, x, y, px):
    rows = SPR[name]
    p = PAL[pal] if isinstance(pal, str) else pal
    out = []
    for r, row in enumerate(rows):
        i = 0
        while i < len(row):
            c = row[i]
            if c == ".":
                i += 1
                continue
            j = i
            while j < len(row) and row[j] == c:
                j += 1
            out.append(f'<rect x="{x + i * px}" y="{y + r * px}" width="{(j - i) * px}" height="{px}" fill="{p[c]}"/>')
            i = j
    return "".join(out)


# ------------------------------------------------------------------ block textures (for <defs>)
def block_symbol(sid, size, base, light, dark, speck=None, seed=0, grid=4, edge="#0c0716", gem=None):
    """a lit, bevelled cube face with noise. grid x grid texture cells."""
    rnd = random.Random(seed)
    c = size / grid
    out = [f'<g id="{sid}">', f'<rect width="{size}" height="{size}" fill="{base}"/>']
    for gy in range(grid):
        for gx in range(grid):
            t = rnd.random()
            col = light if t < .22 else dark if t > .74 else None
            if col:
                out.append(f'<rect x="{gx * c:g}" y="{gy * c:g}" width="{c:g}" height="{c:g}" fill="{col}"/>')
    if gem:
        for (gx, gy) in gem:
            out.append(f'<rect x="{gx * c:g}" y="{gy * c:g}" width="{c:g}" height="{c:g}" fill="{speck}"/>')
    b = max(1, size // 10)
    out.append(f'<rect width="{size}" height="{b}" fill="{mix(base, "#ffffff", .4)}"/>')
    out.append(f'<rect width="{b}" height="{size}" fill="{mix(base, "#ffffff", .22)}"/>')
    out.append(f'<rect y="{size - b}" width="{size}" height="{b}" fill="{mix(base, "#000000", .4)}"/>')
    out.append(f'<rect x="{size - b}" width="{b}" height="{size}" fill="{mix(base, "#000000", .28)}"/>')
    out.append("</g>")
    return "".join(out)


def panel(x, y, w, h, bg="#150e29", hi="#6a58a8", lo="#06030f", b=4):
    """game-style window: dark glass with a bevelled frame"""
    return (f'<rect x="{x}" y="{y}" width="{w}" height="{h}" fill="{lo}"/>'
            f'<rect x="{x}" y="{y}" width="{w - b}" height="{h - b}" fill="{hi}"/>'
            f'<rect x="{x + b}" y="{y + b}" width="{w - 2 * b}" height="{h - 2 * b}" fill="{bg}"/>')


def slot(x, y, s, bg="#0b0716", hi="#2d2250", lo="#3d3166", b=3):
    """inventory slot: sunken, so shadow is top-left and light is bottom-right"""
    return (f'<rect x="{x}" y="{y}" width="{s}" height="{s}" fill="{lo}"/>'
            f'<rect x="{x}" y="{y}" width="{s - b}" height="{s - b}" fill="{hi}"/>'
            f'<rect x="{x + b}" y="{y + b}" width="{s - 2 * b}" height="{s - 2 * b}" fill="{bg}"/>')
