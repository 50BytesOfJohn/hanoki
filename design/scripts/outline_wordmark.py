"""Rebuild the approved Outfit wordmark in font units, with the baseline at y=0."""
import json
from pathlib import Path

from fontTools.pens.boundsPen import BoundsPen
from fontTools.pens.svgPathPen import SVGPathPen
from fontTools.pens.transformPen import TransformPen
from fontTools.ttLib import TTFont

SRC = Path(__file__).resolve().parents[1] / "brand/src"
# Optical gaps between ink bounds in thousandths of an em, from proposal B.
GAPS = [72, 83, 68, 71, 58]

font = TTFont(SRC / "outfit/Outfit-515.ttf")
glyphs = font.getGlyphSet()
cmap = font.getBestCmap()
pen = SVGPathPen(glyphs)
width = 0
for char, gap in zip("hanoki", [0, *GAPS], strict=True):
    glyph = glyphs[cmap[ord(char)]]
    bounds = BoundsPen(glyphs)
    glyph.draw(bounds)
    left, _, right, top = bounds.bounds
    if char == "h":
        height = top
    x = width + gap - left
    glyph.draw(TransformPen(pen, (1, 0, 0, -1, x, 0)))
    width = x + right

wordmark = {"family": "Outfit", "weight": font["OS/2"].usWeightClass, "height": height,
            "width": width, "path": pen.getCommands()}
(SRC / "wordmark.json").write_text(json.dumps(wordmark, indent=2) + "\n")
