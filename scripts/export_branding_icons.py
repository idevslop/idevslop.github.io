#!/usr/bin/env python3
"""Render transparent branding icons for every object in the IDEVSLOP/OS archive.

The archive builds the same ASCII glyphs in the browser. This script mirrors the
glyph generator and renders each project's bare symbol and framed archive tile
to 1440x1440 transparent PNGs.

The GitHub workflow runs this hourly (and on demand) and commits the results to
branding/icons/. No website download control is involved.

    python scripts/export_branding_icons.py

Requires Pillow and the bundled Cascadia Mono font.
"""
from __future__ import annotations

import json
import os
import pathlib
import re
import shutil
import urllib.request

from PIL import Image, ImageDraw, ImageFont

ROOT = pathlib.Path(__file__).resolve().parent.parent
FONT_PATH = ROOT / "scripts" / "fonts" / "CascadiaMono-Regular.ttf"
OUT = ROOT / "branding" / "icons"
SYMBOLS = OUT / "symbols"
TILES = OUT / "tiles"

SIZE = 1440
TILE_FONT_SIZE = 150
SYMBOL_FONT_SIZE = 190
FONT_TRACKING = 1.04

LOGIN = "idevslop"
PROFILE_REPO = "idevslop"
EXCLUDE = set()

FEATURED = []
PINNED = ["seshat-archive"]
REPO_OVERRIDES = {
    "seshat-archive": {
        "display_name": "Seshat Archive",
        "logo_kind": "star",
    },
}

STAR_LOGO = [
    "    ██    ",
    "   ████   ",
    " ████████ ",
    "   ████   ",
    "    ██    ",
]


def hash_string(text: str) -> int:
    value = 2166136261
    for character in text:
        value ^= ord(character)
        value = (value * 16777619) & 0xFFFFFFFF
    return value


def mulberry32(seed: int):
    value = seed & 0xFFFFFFFF

    def random() -> float:
        nonlocal value
        value = (value + 0x6D2B79F5) & 0xFFFFFFFF
        mixed = ((value ^ (value >> 15)) * (1 | value)) & 0xFFFFFFFF
        mixed = ((mixed + (((mixed ^ (mixed >> 7)) * (61 | mixed)) & 0xFFFFFFFF)) & 0xFFFFFFFF) ^ mixed
        mixed &= 0xFFFFFFFF
        return ((mixed ^ (mixed >> 14)) & 0xFFFFFFFF) / 4294967296

    return random


def make_sigil(seed: str, index: int) -> list[str]:
    random = mulberry32(hash_string(f"{seed}:{index}"))
    rows: list[str] = []

    for _ in range(5):
        left: list[str] = []
        for _ in range(3):
            filled = random() < 0.46
            shade = "▓" if random() < 0.3 else "█"
            left.append(shade if filled else " ")
        if all(cell == " " for cell in left):
            left[1] = "█" if random() < 0.5 else "▓"
        columns = [left[0], left[1], left[2], left[1], left[0]]
        rows.append("".join("  " if cell == " " else cell + cell for cell in columns))

    lit = sum(1 for character in "".join(rows) if not character.isspace())
    if lit < 10:
        rows[2] = "██████████"
    return rows


def slugify(name: str) -> str:
    return re.sub(r"[^a-z0-9]+", "-", name.lower())


def fetch_repos() -> list[dict]:
    url = (
        f"https://api.github.com/users/{LOGIN}/repos"
        "?per_page=100&sort=full_name&direction=asc"
    )
    headers = {"User-Agent": "idevslop-branding-exporter"}
    token = os.environ.get("GITHUB_TOKEN")
    if token:
        headers["Authorization"] = f"Bearer {token}"
    request = urllib.request.Request(url, headers=headers)
    with urllib.request.urlopen(request, timeout=30) as response:
        data = json.load(response)
    if not isinstance(data, list):
        raise RuntimeError("Unexpected GitHub response")
    return data


def build_projects(repos: list[dict]) -> list[dict]:
    projects = []

    for featured in FEATURED:
        projects.append({**featured, "index": len(projects)})

    pin_order = {name: index for index, name in enumerate(PINNED)}
    public_repos = [
        repo
        for repo in repos
        if not repo.get("fork")
        and repo["name"] != PROFILE_REPO
        and repo["name"] not in EXCLUDE
    ]
    public_repos.sort(
        key=lambda repo: (
            pin_order.get(repo["name"], len(pin_order)),
            repo["name"].lower(),
        )
    )

    for repo in public_repos:
        overrides = REPO_OVERRIDES.get(repo["name"], {})
        projects.append(
            {
                "name": overrides.get("display_name", repo["name"]),
                "slug": slugify(repo["name"]),
                "language": repo.get("language") or "Other",
                "url": repo.get("html_url", ""),
                "logo_kind": overrides.get("logo_kind", "sigil"),
                "index": len(projects),
            }
        )

    return projects


def symbol_rows(project: dict) -> list[str]:
    if project["logo_kind"] == "star":
        return STAR_LOGO
    return make_sigil(project["slug"], project["index"])


def make_tile(project: dict, rows: list[str]) -> list[str]:
    badge = (project["language"] or "?")[0].upper()
    serial = f"{project['index'] + 1:02d}"
    return [
        f"┌───────[{badge}]┐",
        *[f"│{row}│" for row in rows],
        f"└──────[{serial}]┘",
    ]


def render(lines: list[str], font_size: int, path: pathlib.Path) -> None:
    image = Image.new("RGBA", (SIZE, SIZE), (0, 0, 0, 0))
    draw = ImageDraw.Draw(image)
    font = ImageFont.truetype(str(FONT_PATH), font_size)
    ascent, _descent = font.getmetrics()
    line_height = font_size * FONT_TRACKING
    cell_width = draw.textlength("█", font=font)
    columns = max(len(line) for line in lines)
    art_width = columns * cell_width
    art_height = len(lines) * line_height
    x = (SIZE - art_width) / 2
    y = (SIZE - art_height) / 2

    for row, line in enumerate(lines):
        baseline = y + row * line_height + ascent
        draw.text(
            (x, baseline),
            line,
            font=font,
            fill=(255, 255, 255, 255),
            anchor="ls",
        )

    path.parent.mkdir(parents=True, exist_ok=True)
    image.save(path, "PNG", optimize=True)


def main() -> None:
    if not FONT_PATH.exists():
        raise SystemExit(f"Missing font: {FONT_PATH}")

    repos = fetch_repos()
    projects = build_projects(repos)

    for directory in (SYMBOLS, TILES):
        if directory.exists():
            shutil.rmtree(directory)
        directory.mkdir(parents=True, exist_ok=True)

    manifest = [
        "IDEVSLOP/OS — BRANDING ICON EXPORT",
        "AUTO-GENERATED FROM THE ARCHIVE",
        f"OBJECTS: {len(projects)}",
        "",
    ]

    for project in projects:
        rows = symbol_rows(project)
        tile = make_tile(project, rows)
        slug = project["slug"]
        render(rows, SYMBOL_FONT_SIZE, SYMBOLS / f"{slug}.png")
        render(tile, TILE_FONT_SIZE, TILES / f"{slug}.png")
        manifest.extend(
            [
                project["name"],
                f"  SOURCE: {project.get('url') or 'PRIVATE BUILD'}",
                f"  SYMBOL: symbols/{slug}.png",
                f"  TILE:   tiles/{slug}.png",
                "",
            ]
        )
        print(f"rendered {project['name']}")

    (OUT / "manifest.txt").write_text("\n".join(manifest), encoding="utf-8")
    print(f"{len(projects)} projects -> {OUT}")


if __name__ == "__main__":
    main()
