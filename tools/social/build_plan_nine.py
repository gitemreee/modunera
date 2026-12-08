#!/usr/bin/env python3
"""The plan nine — five floor plans on one standard.

Three sets have gone out: what the company makes (08), how it is built and
reaches a plot (18), what it is like inside (20). The question every enquiry
asks next is the one none of them answers with a drawing: what goes where, and
which length do I need. In December 2026 the owner gave the standard envelope —
2.55 m wide, 4.00 m high, lengths of 7, 8, 9 and 10 m, and an L on the same
standard — and the plans were drawn from it (tools/build-floor-plans.mjs).

The plans are designs, not surveys of a delivered house, so every one carries
the CONCEPT mark, the same as a render. The three figures on the cards are the
owner's standard and nothing else: no price, no lead time, no area for a loft,
because the loft's usable area depends on build-ups that are not known.

Same rules as the three sets before it: checkerboard with pictures on the
corners and the centre so a card never touches a card; only the site's colour
pairings; contrast asserted before render; and, new for this set, the room
names asserted legible at the size they are drawn — a plan whose words cannot
be read on a phone is a picture of a plan.

    1  7 metres          2  one standard card   3  8 metres
    4  2,55 numeral      5  the L               6  4,00 numeral
    7  9 metres          8  which plan card     9  10 metres

Writes social/instagram/22-plan-nine/post-N.jpg, grid.jpg, manifest.json,
and the rendered plans it was built from under plans/.

Usage: python3 tools/social/build_plan_nine.py
"""
from __future__ import annotations

import json
import re
import subprocess
import sys
from pathlib import Path

from PIL import Image, ImageDraw

sys.path.insert(0, str(Path(__file__).resolve().parent))
import build_instagram_grid as g   # noqa: E402
import build_launch_nine as ln     # noqa: E402

OUT = g.ROOT / "social/instagram/22-plan-nine"
SVG = OUT / "plans/svg"
PNG = OUT / "plans/png"

# 2.2x the web text size. At 1.0 a 10 m plan fitted to a post puts a room name
# at about 13 px; at 2.2 it is about 28 px.
TEXT_SCALE = 2.0
PLAN_W = g.POST_W - 2 * g.MARGIN          # 968, the width the type also runs to
ROOM_MM = 150                             # FS.room in build-floor-plans.mjs
MIN_ROOM_PX = 18                          # below this the post fails

PLAN = [
    dict(n=1, role="picture", template="plan", model="md-7m",
         title="7 METRES", sub="LAYOUT VARIANT",
         ground=g.PAPER, type_colour=g.ROOF, rule_colour=g.INK,
         why="The shortest length opens the set: everything a household needs "
             "in seven metres, which is the plan people assume cannot work."),
    dict(n=2, role="card", template="card",
         lines=["ONE STANDARD.", "FIVE PLANS."], size=80,
         ground=g.MOSS_DEEP, type_colour=g.WHITE, rule_colour=g.CREAM, light_type=True,
         why="The idea of the set in four words. The shell is fixed and the "
             "inside is drawn to it — which is how the range is actually built."),
    dict(n=3, role="picture", template="plan", model="md-8m",
         title="8 METRES", sub="LAYOUT VARIANT",
         ground=g.PAPER, type_colour=g.ROOF, rule_colour=g.INK,
         why="One metre more goes to the living space, not to a second room."),
    dict(n=4, role="card", template="numeral", figure="2,55",
         label=["METRES WIDE —", "EVERY MODEL"],
         ground=g.MOSS, type_colour=g.WHITE, rule_colour=g.CREAM, light_type=True,
         why="The width is the one number every plan shares, and it is the "
             "road-transport width — the reason the house can arrive on a truck."),
    dict(n=5, role="picture", template="plan", model="md-l",
         title="THE L", sub="TWO MODULES  ·  ONE FLOOR",
         ground=g.PAPER, type_colour=g.ROOF, rule_colour=g.INK,
         why="The centre tile is the plan unlike the others: two modules at a "
             "right angle, a bedroom you do not climb to."),
    dict(n=6, role="card", template="numeral", figure="4,00",
         label=["METRES HIGH —", "EVERY MODEL"],
         ground=g.ROOF, type_colour=g.WHITE, rule_colour=g.CREAM, light_type=True,
         why="The height that makes a loft possible. The card stops at the "
             "height: what the loft gives in usable area is not claimed."),
    dict(n=7, role="picture", template="plan", model="md-9m",
         title="9 METRES", sub="LAYOUT VARIANT",
         ground=g.PAPER, type_colour=g.ROOF, rule_colour=g.INK,
         why="The longest open plan in the range: kitchen, living, bath and stair "
             "in one line."),
    dict(n=8, role="card", template="card",
         lines=["WHICH PLAN", "FITS YOUR", "PLOT?"], size=76,
         ground=g.CHARCOAL, type_colour=g.WHITE, rule_colour=g.CREAM, light_type=True,
         why="The question the set exists to start. The answer happens on "
             "WhatsApp, which is where the caption sends it."),
    dict(n=9, role="picture", template="plan", model="md-10m",
         title="10 METRES", sub="LAYOUT VARIANT",
         ground=g.PAPER, type_colour=g.ROOF, rule_colour=g.INK,
         why="At ten metres the extra length becomes a separate ground-floor "
             "bedroom rather than a bigger room."),
]


def render_plans() -> None:
    """Draw the plans bare and at social text size, then rasterise them."""
    subprocess.run(["node", str(g.ROOT / "tools/build-floor-plans.mjs"), "--bare",
                    "--text-scale", str(TEXT_SCALE), "--lang", "en", "--out", str(SVG)],
                   check=True, capture_output=True)
    files = sorted(str(p) for p in SVG.glob("*-en.svg"))
    subprocess.run(["node", str(g.ROOT / "tools/social/render_svg.cjs"),
                    str(PLAN_W * 2), str(PNG), *files], check=True, capture_output=True)


def view_width(model: str, level: str) -> float:
    svg = (SVG / f"{model}-{level}-en.svg").read_text(encoding="utf8")
    return float(re.search(r'viewBox="[^"]+"', svg).group(0).split()[2])


def levels_of(model: str) -> list[str]:
    return [lv for lv in ("eg", "loft") if (PNG / f"{model}-{lv}-en.png").exists()]


LEVEL_LABEL = {"eg": "GROUND FLOOR", "loft": "LOFT"}


def plan_post(spec: dict) -> tuple[Image.Image, float]:
    """A plan on paper. Heading in roof red, as every section h2 on a light
    ground; the drawing left-aligned to the same margin as the type, because
    nothing in this account is centred. Returns the post and the pixel size a
    room name ended up at, so the build can refuse an illegible one."""
    canvas = Image.new("RGB", (g.POST_W, g.POST_H), spec["ground"])
    draw = ImageDraw.Draw(canvas)
    g.place_logo(canvas, light=False)

    title_y = 236
    draw.rectangle([g.MARGIN, title_y - 40, g.MARGIN + 92, title_y - 37], fill=spec["rule_colour"])
    g.tracked(draw, (g.MARGIN, title_y), spec["title"], g.F_TITLE(84), spec["type_colour"],
              tracking=-84 * 0.021)
    g.tracked(draw, (g.MARGIN, title_y + 112), spec["sub"], g.F_LABEL(24), g.INK,
              tracking=24 * 0.15 * 0.42)

    levels = levels_of(spec["model"])
    images = [Image.open(PNG / f"{spec['model']}-{lv}-en.png").convert("RGBA") for lv in levels]
    top, bottom, label_h, gap = title_y + 176, g.POST_H - 96, 36 if len(levels) > 1 else 0, 26
    room = bottom - top - label_h * len(levels) - gap * (len(levels) - 1)
    scale = min(PLAN_W / images[0].width, room / sum(im.height for im in images))

    y = top
    for lv, im in zip(levels, images):
        if len(levels) > 1:
            g.tracked(draw, (g.MARGIN, y), LEVEL_LABEL[lv], g.F_LABEL(20), g.MUTED,
                      tracking=20 * 0.15 * 0.42)
            y += label_h
        w, h = round(im.width * scale), round(im.height * scale)
        im = im.resize((w, h), Image.LANCZOS)
        canvas.paste(im, (g.MARGIN, y), im)
        y += h + gap

    g.concept_mark(draw, light=False)
    g.place_domain(draw, light=False, on_photo=False, ground=spec["ground"])

    # millimetres of room-name type -> pixels on the post
    px_per_mm = (images[0].width * scale) / view_width(spec["model"], levels[0])
    return canvas, ROOM_MM * TEXT_SCALE * px_per_mm


def render(spec: dict) -> tuple[Image.Image, float | None]:
    t = spec["template"]
    if t == "plan":
        return plan_post(spec)
    if t == "card":
        return g.card_post(spec["lines"], spec["ground"], light_type=spec["light_type"],
                           size=spec["size"], type_colour=spec["type_colour"],
                           rule_colour=spec["rule_colour"]), None
    if t == "numeral":
        return g.numeral_post(spec["figure"], spec["label"], spec["ground"],
                              light_type=spec["light_type"]), None
    raise ValueError(t)


def main() -> None:
    problems = ln.check(PLAN)
    if problems:
        for p in problems:
            print(f"FAIL {p}", file=sys.stderr)
        raise SystemExit(1)

    OUT.mkdir(parents=True, exist_ok=True)
    render_plans()
    rendered = [render(spec) for spec in PLAN]

    legibility = []
    for spec, (_, px) in zip(PLAN, rendered):
        if px is not None and px < MIN_ROOM_PX:
            legibility.append(f"post {spec['n']}: room names at {px:.1f} px, need {MIN_ROOM_PX}")
    if legibility:
        for p in legibility:
            print(f"FAIL {p}", file=sys.stderr)
        raise SystemExit(1)

    images = [im for im, _ in rendered]
    for spec, im in zip(PLAN, images):
        im.save(OUT / f"post-{spec['n']}.jpg", quality=92, optimize=True)
    ln.sheet(images, OUT / "grid.jpg")

    manifest = []
    for spec, (_, px) in zip(PLAN, rendered):
        entry = {"n": spec["n"], "role": spec["role"], "template": spec["template"],
                 "file": f"post-{spec['n']}.jpg", "why": spec["why"],
                 "ground": "#%02X%02X%02X" % spec["ground"],
                 "type": "#%02X%02X%02X" % spec["type_colour"],
                 "contrast": round(g.contrast(spec["type_colour"], spec["ground"]), 2)}
        if px is not None:
            entry["plan"] = spec["model"]
            entry["room_name_px"] = round(px, 1)
        manifest.append(entry)

    (OUT / "manifest.json").write_text(json.dumps({
        "set": "plan nine — five floor plans on one standard",
        "arrangement": "3x3 checkerboard; a card never touches a card",
        "posting_order": "publish 9 first and 1 last, so 1 lands top left",
        "sources": "data/floor-plans.json via tools/build-floor-plans.mjs --bare",
        "figures": "2,55 m wide, 4,00 m high, 7/8/9/10 m and the L: the owner's "
                   "standard, given 2026-12-08. No price, lead time or loft area.",
        "posts": manifest,
    }, indent=2, ensure_ascii=False) + "\n", encoding="utf8")

    print(json.dumps({"posts": len(PLAN), "out": str(OUT.relative_to(g.ROOT)),
                      "room_name_px": {s["model"]: round(px, 1)
                                       for s, (_, px) in zip(PLAN, rendered) if px}}))


if __name__ == "__main__":
    main()
