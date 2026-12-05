# IDEVSLOP/OS

The portfolio for [idevslop](https://github.com/idevslop), presented as a CRT terminal.

A fake OS boots, prints the username in block ASCII, and drops into a shell. From there, `help` lists the commands and `repos` opens the project archive: a desktop-style object browser fed by live GitHub data, with a unique ASCII sigil for each project.

Single static page. No framework, no build step, no trackers.

## What it does

- **Boot sequence** — BIOS check, memory test, kernel load, and a progress bar. Any key or tap skips it.
- **Terminal shell** — command history, tab completion, clickable commands, and inline links. Supports `help`, `repos`, `seshat`, `snake`, `refresh`, `about`, `whoami`, `github`, `date`, `ls`, `cat readme.txt`, `clear`, `reboot`, `banner`, `fx`, and a couple of hidden jokes.
- **Project archive** — `repos` opens `ARCHIVE.EXE`, a desktop with large ASCII object icons, project metadata, keyboard navigation (`arrows`, `Enter`, `Esc`), and an object inspector window. A large `×` in the corner returns to the terminal. Opening an inspector updates the URL to `#repo/<slug>`, so every repository is linkable.
- **Snake minigame** — `snake` launches a light `SNAKE.EXE` board in the terminal. Steer with arrows or `WASD`, pause with `Space`, and exit with `Esc`. Works with on-screen controls on touch devices and remembers your best score locally.
- **Release downloads** — every public repo inspector resolves the latest GitHub release. If it has assets, the download button points straight at the newest asset (preferring one matching the visitor’s OS); otherwise it opens the release page. Repos without releases show a clear `NO RELEASES` state.
- **Repository READMEs** — every public repo inspector fetches the GitHub-rendered README and embeds its headings, lists, tables, code blocks, images, and videos. Private builds show a clear unavailable state; external shortcuts omit the section. The `seshat` command still includes the standalone preview video.
- **Live repository data** — public repositories come from the GitHub REST API and are cached for 5 minutes. Descriptions, languages, stars, topics, and push dates come from GitHub.
- **Private builds** — `private-repos.txt` allowlists private repositories (`repo | Display name | Optional icon badge`). A scheduled Action reads only those repos with a read-only token and publishes a small metadata manifest; the token stays in GitHub Actions. The archive merges the manifest automatically, so private entries appear, disappear, and change visibility with the allowlist and repository state.
- **Unique ASCII logos** — Seshat gets a star sigil; every other public repo gets a symmetric glyph seeded from its name and index, framed with its language badge and an object number.
- **CRT treatment** — scanlines, an animated scan bar, flicker, grain, a glass reflection, and a slight barrel/fisheye warp applied to the scanline overlay from `assets/img/crt-map.png`. The `FX` control in the bezel turns the effects off and persists the choice.
- **Mobile lite mode** — narrow screens, touch devices, and reduced-motion users automatically drop the SVG warp, animated noise/scan bar/flicker, text glows, and heavy shadows. Static scanlines remain, and the `FX` control switches between `LITE` and `OFF` without ever loading the full effect stack.
- **Responsive** — the same monitor layout at phone size, with the archive stacking into single-column object cards.

The page is deliberately self-contained: the only network request is the GitHub API call.

## Preview locally

From this folder:

```sh
python -m http.server 8000
# open http://localhost:8000
```

A server is required so the API request and the CRT textures load normally. Add `#repos` to the URL to deep-link into the project archive, or `#repo/<slug>` to open a specific repository — for example `/#repo/seshat-archive`.

## Publish

Published at <https://idevslop.github.io> via GitHub Pages, deploying from `main` / root on every push.

To change the deployment source, open **Settings → Pages** and set **Source** to *Deploy from a branch*, branch `main`, folder `/ (root)`. The `.nojekyll` file tells Pages to serve files as-is.

## Branding icons

The archive’s ASCII icons are exported automatically into `branding/icons/` by the [`Export branding icons`](.github/workflows/export-branding-icons.yml) workflow. It runs hourly and on demand, so a newly created public repository gets its branding assets on the next run. This is a build artifact only — there is no download control on the website.

- `icons/symbols/<slug>.png` — the bare ASCII glyph for every pinned/featured build and public repo.
- `icons/tiles/<slug>.png` — the framed archive tile with language badge and object number.
- All PNGs are 1440 × 1440, white on transparent.
- Shortcuts are excluded; the profile README repo is excluded by the archive rules.

The renderer is `scripts/export_branding_icons.py`. It uses the bundled Cascadia Mono font (`scripts/fonts/`, SIL OFL). Run it locally with Pillow installed:

```sh
python scripts/export_branding_icons.py
```

If you change `makeSigil()`, the pinned list, or the icon overrides in `assets/js/main.js`, mirror the change in the exporter so the branding files stay in sync.

## Customize

Most content lives in `assets/js/main.js`:

```js
const CONFIG = {
  user: 'idevslop',
  profileRepo: 'idevslop',   // excluded from the archive
  exclude: ['idevslop.github.io'], // extra repo names to hide
  github: 'https://github.com/idevslop',
  pinned: ['seshat-archive'],// shown first, in this order
  featured: [ /* optional hardcoded private builds */ ],  // shown before public repos
  shortcuts: [ ... ],        // desktop shortcuts such as the GitHub index
};
```

`PROJECT_OVERRIDES` maps a public repo to its archive presentation — the Seshat repo uses it for its star icon, preview video, display name, and longer description.

- **Projects** — public repos appear automatically in alphabetical order, with pinned repos first. Edit each repo’s description and topics on GitHub; those fields feed the object browser. Private repos go in `private-repos.txt`; external shortcuts go in `shortcuts` and render as a distinct full-width link bar. `featured` remains a hardcoded fallback for private builds that should not come from the manifest.
- **Boot log** — edit the `lines` array inside `runBoot()`.
- **Commands** — add cases to `execute()` and rows to `printHelp()`.
- **ASCII sigils** — `makeSigil()` generates the 5×5 symmetric patterns; `makeLogo()` assembles the frame. Replace `STAR_LOGO` or `FOLDER_LOGO` for custom featured/shortcut icons. Mirror generator changes in `scripts/export_branding_icons.py`.
- **Colors and type** — CSS custom properties at the top of `assets/css/style.css`. The display font is VT323; ASCII art and UI chrome use the local monospace stack.
- **CRT warp** — change `scale` on the `feDisplacementMap` in `index.html` (and `404.html`), or regenerate `assets/img/crt-map.png` with a different strength.
- **404** — `404.html` is a static terminal version of the same monitor.

## Files

```
.
├── index.html              terminal, boot output, archive markup
├── 404.html                signal-lost page
├── assets
│   ├── css/style.css
│   ├── js/main.js
│   ├── fonts/vt323.woff2   VT323 (SIL Open Font License, OFL.txt alongside)
│   ├── fonts/cascadia-mono.woff2  Cascadia Mono for ASCII art (SIL OFL, OFL-CascadiaMono.txt alongside)
│   ├── img/crt-map.png     barrel-distortion map for the CRT filter
│   └── img/noise.png       grain texture
├── branding
│   ├── README.md
│   └── icons               generated symbols, tiles, manifest
├── data
│   └── private-repos.json  generated allowlist manifest
├── private-repos.txt       private repos allowed on the public site
├── scripts
│   ├── export_branding_icons.py
│   ├── export_private_repos.py
│   └── fonts               Cascadia Mono (SIL OFL) for the exporter
├── .github/workflows
│   ├── export-branding-icons.yml
│   └── refresh-private-repos.yml
├── robots.txt
├── sitemap.xml
├── .nojekyll
└── README.md
```

## Notes

- Repository data is cached in `localStorage` for 5 minutes. Latest-release lookups are cached in memory per repo for 15 minutes. If GitHub is unreachable, the archive falls back to the cached index (or private builds and shortcuts on a first visit), and release buttons fall back to the GitHub release page.
- Unauthenticated GitHub API requests are limited to 60 per hour per visitor IP; the caches keep normal browsing well under that. README rendering adds one request per opened public repo, cached in memory for 4 minutes. Uploaded README videos use GitHub’s short-lived signed URLs, so they are refreshed with the README.
- Private repo metadata is refreshed by the `Refresh private build manifest` Action. Add a fine-grained personal access token as the `PRIVATE_REPOS_TOKEN` repository secret with **Metadata: read** access to the allowlisted repos. The token is never sent to the browser. Remove a repository from `private-repos.txt` to keep it off the public site.
- Private manifest metadata is public by design. Do not allowlist a repository whose name, description, or topics should stay private.
- The CRT warp is a static SVG displacement map applied to the scanline overlay, so the text stays sharp, the terminal clips cleanly, and the effect costs nothing per frame. `FX` disables it along with the overlay.
- VT323 and Cascadia Mono are licensed under the SIL Open Font License; see `assets/fonts/OFL.txt` and `assets/fonts/OFL-CascadiaMono.txt`.
