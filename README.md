# idevslop.github.io

The portfolio for [idevslop](https://github.com/idevslop) — a single static page, hand-written and hosted on GitHub Pages.

No framework, no build step, no trackers. The repository grid is pulled live from the GitHub REST API, with a local cache so the page stays fast and survives rate limits.

## Preview locally

Any static file server works. From this folder:

```sh
python -m http.server 8000
# then open http://localhost:8000
```

A server is required (rather than opening `index.html` directly) for the GitHub API request to run normally.

## Publish on GitHub Pages

1. Create a **public** repository named exactly `idevslop.github.io` under the `idevslop` account.
2. Push this folder to the `main` branch.
3. On GitHub, open **Settings → Pages** and set **Source** to *Deploy from a branch*, branch `main`, folder `/ (root)`.
4. The site goes live at <https://idevslop.github.io> within a minute or two.

```sh
git init -b main
git add .
git commit -m "Portfolio site"
git remote add origin https://github.com/idevslop/idevslop.github.io.git
git push -u origin main
```

The `.nojekyll` file tells Pages to serve the files as-is, without Jekyll processing.

## How the repo grid works

`assets/js/main.js` fetches `https://api.github.com/users/idevslop/repos`, hides forks and the profile-README repo (`idevslop/idevslop`), then renders the rest.

- Descriptions, languages, stars, forks, topics, and push dates come straight from GitHub. Edit them in each repository's **About** panel.
- Results are cached in `localStorage` for 15 minutes; after that the page revalidates in the background.
- Unauthenticated GitHub API requests are limited to 60 per hour per visitor IP. The cache keeps normal browsing well under that.
- The portfolio repo itself will show up as a card once it is pushed. Give it a description and topics so it looks intentional.

### Pin or hide repositories

At the top of `assets/js/main.js`:

```js
const SITE = {
  user: 'idevslop',
  profileRepo: 'idevslop',
  pinned: [],      // e.g. ['seshat', 'the-yard'] — pinned first, in order
  exclude: [],     // repo names to hide
  cacheKey: 'idevslop:repos:v1',
  cacheMs: 15 * 60 * 1000,
};
```

## Editing the site

- **Featured build** — the Seshat Archive section lives in `index.html` (`.featured`). Its screenshot is `assets/img/seshat-home.png`.
- **Copy** — everything else is plain HTML in `index.html`.
- **Colors and type** — CSS custom properties at the top of `assets/css/style.css`, with a light-theme override.
- **Theme** — follows the visitor's system preference and remembers a manual toggle choice.
- **404** — `404.html` is served automatically by GitHub Pages for missing paths.

## Structure

```
.
├── index.html
├── 404.html
├── assets
│   ├── css/style.css
│   ├── js/main.js
│   ├── img/seshat-home.png
│   └── favicon.svg
├── robots.txt
├── sitemap.xml
├── .nojekyll
└── README.md
```

## Notes

- Update `sitemap.xml` and the absolute URLs in `index.html` if the site moves to a custom domain.
- The screenshot is a captured frame of Seshat Archive; replace it when the UI changes.
