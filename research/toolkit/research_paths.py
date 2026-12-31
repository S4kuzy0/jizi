"""Portable safety boundary for isolated research outputs.
Original/public production corpus files are inputs only. Neither copy nor import a catalogue.
"""
from pathlib import Path
import os

def candidate_path(value):
    p = Path(value).expanduser().resolve()
    for parent in (p, *p.parents):
        # A Jizi production checkout has these three markers; its research
        # output belongs elsewhere, even if target is a new empty subdirectory.
        if (parent / "tools" / "works.json").is_file() and (parent / "build.cjs").is_file() and any((parent / rel).is_file() for rel in ("page.html.in", "src/page.html.in")):
            raise ValueError("Choose an isolated output outside the production catalogue checkout")
    return p

def frameqa_path(value):
    root = candidate_path(os.environ.get("JIZI_FRAMEQA_WORKSPACE", str(Path.cwd() / "frameqa-candidates")))
    out = candidate_path(value)
    if out == root or root not in out.parents:
        raise ValueError("Set JIZI_FRAMEQA_WORKSPACE and use an isolated child of that workspace")
    return out

def review_font(size):
    from PIL import ImageFont
    font = os.environ.get("JIZI_REVIEW_FONT")
    if font:
        return ImageFont.truetype(font, size)
    for candidate in ("DejaVuSans.ttf", "Arial.ttf"):
        try:
            return ImageFont.truetype(candidate, size)
        except OSError:
            pass
    return ImageFont.load_default()
