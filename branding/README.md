# Branding icons

Generated from the IDEVSLOP/OS archive by [`scripts/export_branding_icons.py`](../scripts/export_branding_icons.py).

- `icons/symbols/<slug>.png` — the bare ASCII glyph for the project.
- `icons/tiles/<slug>.png` — the framed archive tile, including the language badge and object number.
- `icons/manifest.txt` — the exported object list.

All PNGs are 1440 × 1440, white, with a transparent background.

The [`Export branding icons`](../.github/workflows/export-branding-icons.yml) workflow runs hourly and can be triggered manually. It renders every featured/private build from `data/private-repos.json` and every public repository shown in the archive. Shortcuts are excluded. When a new public repository appears, its icons are added on the next run. A private entry can set `logoBadge` in the manifest (for example `K` for Kirby) to override the first letter of its language.

Do not edit these files by hand — they are regenerated. The exporter uses the bundled Cascadia Mono font in `scripts/fonts/` (SIL Open Font License).
