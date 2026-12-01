"""Outline the Hanoki wordmark from Fraunces at the brand settings.

Usage: python outline_wordmark.py <Fraunces[SOFT,WONK,opsz,wght].ttf> <out.json>
Writes glyph paths (y-down, font units, baseline at y=0) plus the seal square.
"""
import io, json, sys
from fontTools.ttLib import TTFont
from fontTools.varLib import instancer
from fontTools.pens.svgPathPen import SVGPathPen
from fontTools.pens.transformPen import TransformPen
from fontTools.pens.boundsPen import BoundsPen
import uharfbuzz as hb

AXES = {"wght": 520, "opsz": 48, "SOFT": 30, "WONK": 0}
TRACKING = -0.015  # em
TEXT = "hanokı"  # dotless i; the seal replaces the dot
SEAL = 0.15  # em
SEAL_R = 0.028  # em

src, out = sys.argv[1], sys.argv[2]
font = instancer.instantiateVariableFont(TTFont(src), AXES)
buf = io.BytesIO(); font.save(buf); data = buf.getvalue()
upm = font["head"].unitsPerEm
gs = font.getGlyphSet()
cmap = font.getBestCmap()

face = hb.Face(data); hbfont = hb.Font(face)
b = hb.Buffer(); b.add_str(TEXT); b.guess_segment_properties()
hb.shape(hbfont, b, {"kern": True, "liga": False})
order = font.getGlyphOrder()

x = 0.0; glyphs = []
for info, pos in zip(b.glyph_infos, b.glyph_positions):
    name = order[info.codepoint]
    pen = SVGPathPen(gs)
    gs[name].draw(TransformPen(pen, (1, 0, 0, -1, x + pos.x_offset, -pos.y_offset)))
    bp = BoundsPen(gs); gs[name].draw(bp)
    glyphs.append({"name": name, "x": x, "d": pen.getCommands(), "bounds": bp.bounds})
    x += pos.x_advance + TRACKING * upm
width = x - TRACKING * upm

# Seal: centre it on the font's own i-dot.
ig = gs[cmap[ord("i")]]
from fontTools.pens.recordingPen import DecomposingRecordingPen
rp = DecomposingRecordingPen(gs); ig.draw(rp)
# split contours, find the one entirely above x-height (the dot)
xh = font["OS/2"].sxHeight
contours, cur = [], []
for op, args in rp.value:
    cur.append((op, args))
    if op in ("closePath", "endPath"):
        contours.append(cur); cur = []
dot = None
for c in contours:
    ys = [p[1] for op, args in c for p in args]
    xs = [p[0] for op, args in c for p in args]
    if ys and min(ys) > xh:
        dot = ((min(xs) + max(xs)) / 2, (min(ys) + max(ys)) / 2)
last = glyphs[-1]
iadv_offset = last["x"]
# horizontal: centre of the dotless-i stem; vertical: centre of the original dot
bx0, by0, bx1, by1 = last["bounds"]
cx = iadv_offset + (bx0 + bx1) / 2
cy = -dot[1]
s = SEAL * upm
seal = {"x": cx - s / 2, "y": cy - s / 2, "size": s, "r": SEAL_R * upm}

asc = max(g["bounds"][3] for g in glyphs if g["bounds"])
json.dump({"upm": upm, "xHeight": xh, "ascender": asc, "width": width, "axes": AXES,
           "tracking": TRACKING, "glyphs": [{"x": g["x"], "d": g["d"]} for g in glyphs], "seal": seal},
          open(out, "w"), indent=1)
print("upm", upm, "xHeight", xh, "width", round(width), "seal", {k: round(v, 1) for k, v in seal.items()}, "asc", asc)
