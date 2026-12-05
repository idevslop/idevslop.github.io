/* ==========================================================================
   IDEVSLOP/OS — terminal, boot sequence, and project archive
   Vanilla JS. No dependencies, no build step, no trackers.
   ========================================================================== */

'use strict';

const CONFIG = {
  user: 'idevslop',
  profileRepo: 'idevslop',
  exclude: ['idevslop.github.io'],
  cacheKey: 'idevslop:os:repos:v3',
  cacheMs: 5 * 60 * 1000,
  privateReposUrl: 'data/private-repos.json',
  github: 'https://github.com/idevslop',
  pinned: ['seshat-archive'],
  featured: [],
  shortcuts: [
    {
      name: 'GitHub / All Repos',
      slug: 'github-all-repos',
      description: 'Open the full repository index on github.com.',
      language: 'GITHUB',
      stars: null,
      forks: null,
      pushedAt: null,
      topics: [],
      url: 'https://github.com/idevslop?tab=repositories',
      linkLabel: 'OPEN GITHUB ↗',
      badge: 'SHORTCUT',
      external: true,
      logoKind: 'folder',
    },
  ],
};

const PROJECT_OVERRIDES = {
  'seshat-archive': {
    name: 'Seshat Archive',
    slug: 'seshat-archive',
    logoKind: 'star',
    showcase: {
      video: 'https://idevslop.github.io/seshat-archive/assets/readme/preview.mp4?v=2',
      poster: 'https://idevslop.github.io/seshat-archive/assets/readme/preview-poster.jpg?v=2',
      href: 'https://idevslop.github.io/seshat-archive/assets/readme/preview.mp4?v=2',
    },
    longDescription: 'Seshat Archive turns exported Patreon folders into a local, searchable library — and can download new creators or posts into it. Everything runs natively: no browser, no server, no database.',
  },
};

const BANNER = [
  '█████ ████  █████ █   █ █████ █     █████ ████ ',
  '  █   █   █ █     █   █ █     █     █   █ █   █',
  '  █   █   █ █     █   █ █     █     █   █ █   █',
  '  █   █   █ ████  █   █ █████ █     █   █ ████ ',
  '  █   █   █ █     █   █     █ █     █   █ █    ',
  '  █   █   █ █      █ █      █ █     █   █ █    ',
  '█████ ████  █████   █   █████ █████ █████ █    ',
].join('\n');

const COMMANDS = [
  'help', 'repos', 'seshat', 'snake', 'refresh', 'about', 'donate', 'whoami', 'github', 'date', 'ls', 'cat',
  'clear', 'reboot', 'banner', 'fx', 'contact', 'sudo', 'exit',
];

const $ = (selector, scope = document) => scope.querySelector(selector);
const $$ = (selector, scope = document) => Array.from(scope.querySelectorAll(selector));
const finePointer = window.matchMedia('(hover: hover) and (pointer: fine)').matches;
const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const liteQuery = window.matchMedia('(max-width: 680px), (hover: none) and (pointer: coarse), (prefers-reduced-motion: reduce)');
let liteMode = liteQuery.matches;

const output = $('#output');
const terminal = $('#terminal');
const terminalInput = $('#terminal-input');
const promptForm = $('#prompt-form');
const input = $('#command');
const bootHint = $('#boot-hint');
const clock = $('#clock');
const osMode = $('#os-mode');
const desktop = $('#desktop');
const desktopSync = $('#desktop-sync');
const objectGrid = $('#object-grid');
const objectEmpty = $('#object-empty');
const desktopNote = $('#desktop-note');
const taskMeta = $('#task-meta');
const taskClose = $('#task-close');
const desktopClose = $('#desktop-close');
const objectWindow = $('#object-window');
const windowBody = $('.window-body', objectWindow);
const windowScrim = $('#window-scrim');
const windowClose = $('#window-close');
const windowTitle = $('#window-title');
const windowKicker = $('#window-kicker');
const windowName = $('#window-name');
const windowDesc = $('#window-desc');
const windowLogo = $('#window-logo');
const windowLang = $('#window-lang');
const windowStars = $('#window-stars');
const windowUpdated = $('#window-updated');
const windowTopics = $('#window-topics');
const windowLink = $('#window-link');
const windowRelease = $('#window-release');
const windowReleaseNote = $('#window-release-note');
const windowReadme = $('#window-readme');
const windowReadmeStatus = $('#window-readme-status');
const windowReadmeBody = $('#window-readme-body');
const windowFoot = $('#window-foot');
const fxToggle = $('#fx-toggle');
const screen = $('#screen');

const BASE_TITLE = 'IDEVSLOP/OS — archive terminal';
const state = {
  booting: true,
  booted: false,
  bootToken: 0,
  deepLinkOpened: false,
  history: [],
  historyIndex: 0,
  loading: true,
  repos: [],
  privateRepos: [],
  projects: [],
  syncSource: 'boot',
  syncAt: 0,
  galleryOpen: false,
  windowOpen: false,
  windowProject: null,
  pendingWindowSlug: null,
  releaseToken: 0,
  readmeToken: 0,
  selectedIndex: 0,
  lastFocus: null,
  fetchStarted: false,
  fetching: false,
  fx: readFx(),
};

/* --------------------------------------------------------------------------
   Helpers
   -------------------------------------------------------------------------- */

const escapeHtml = (value) => String(value).replace(/[&<>"']/g, (ch) => (
  { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]
));

const pad2 = (value) => String(value).padStart(2, '0');

function clockTime(timestamp) {
  const date = new Date(timestamp);
  return `${pad2(date.getHours())}:${pad2(date.getMinutes())}`;
}

function timeAgo(iso) {
  if (!iso) return 'PRIVATE';
  const then = new Date(iso).getTime();
  if (Number.isNaN(then)) return 'UNKNOWN';

  const seconds = Math.max(0, Math.floor((Date.now() - then) / 1000));
  if (seconds < 60) return 'JUST NOW';
  const minutes = Math.floor(seconds / 60);
  if (minutes < 60) return `${minutes}M AGO`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}H AGO`;
  const days = Math.floor(hours / 24);
  if (days < 7) return `${days}D AGO`;
  const weeks = Math.floor(days / 7);
  if (weeks < 5) return `${weeks}W AGO`;
  const months = Math.floor(days / 30);
  if (months < 12) return `${months}MO AGO`;
  return `${Math.floor(days / 365)}Y AGO`;
}

function sleep(ms) {
  if (reducedMotion || ms <= 0) return Promise.resolve();
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function scrollOutput() {
  output.scrollTop = output.scrollHeight;
}

function appendLine(html, className = '') {
  const line = document.createElement('div');
  line.className = `line${className ? ` ${className}` : ''}`;
  line.innerHTML = html;
  output.appendChild(line);
  scrollOutput();
  return line;
}

function appendEcho(command) {
  const line = document.createElement('div');
  line.className = 'line';
  line.innerHTML = `<span class="dim">idevslop@archive:~$</span> ${escapeHtml(command)}`;
  output.appendChild(line);
  scrollOutput();
}

/* --------------------------------------------------------------------------
   Theme / CRT toggle
   -------------------------------------------------------------------------- */

function readFx() {
  try {
    const stored = localStorage.getItem('idevslop:fx');
    if (stored === 'off' || stored === 'on') return stored;
  } catch (error) {
    /* storage blocked */
  }
  return 'on';
}

function applyFx() {
  const enabled = state.fx === 'on';
  const label = liteMode ? (enabled ? 'LITE' : 'OFF') : (enabled ? 'ON' : 'OFF');
  document.body.classList.toggle('no-fx', !enabled);
  fxToggle.textContent = `FX: ${label}`;
  fxToggle.setAttribute('aria-pressed', String(enabled));
  fxToggle.title = liteMode
    ? 'Lite mode: static scanlines only'
    : 'Toggle CRT overlay effects';
}

function toggleFx(announce = false) {
  state.fx = state.fx === 'on' ? 'off' : 'on';
  try {
    localStorage.setItem('idevslop:fx', state.fx);
  } catch (error) {
    /* storage blocked */
  }
  applyFx();
  if (announce) {
    const label = liteMode && state.fx === 'on' ? 'LITE' : state.fx.toUpperCase();
    appendLine(`<span class="dim">CRT OVERLAY:</span> ${label}`);
  }
}

/* --------------------------------------------------------------------------
   Clock
   -------------------------------------------------------------------------- */

function tickClock() {
  const now = new Date();
  clock.textContent = `${pad2(now.getHours())}:${pad2(now.getMinutes())}:${pad2(now.getSeconds())}`;
  clock.title = now.toLocaleString();
}

/* --------------------------------------------------------------------------
   ASCII logos
   -------------------------------------------------------------------------- */

function hashString(text) {
  let hash = 2166136261;
  for (let i = 0; i < text.length; i += 1) {
    hash ^= text.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
}

function mulberry32(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function makeSigil(seed, index) {
  const random = mulberry32(hashString(`${seed}:${index}`));
  const rows = [];

  for (let y = 0; y < 5; y += 1) {
    const left = [];
    for (let x = 0; x < 3; x += 1) {
      const filled = random() < 0.46;
      const shade = random() < 0.3 ? '▓' : '█';
      left.push(filled ? shade : ' ');
    }
    if (left.every((cell) => cell === ' ')) left[1] = random() < 0.5 ? '█' : '▓';
    const columns = [left[0], left[1], left[2], left[1], left[0]];
    rows.push(columns.map((cell) => (cell === ' ' ? '  ' : cell + cell)).join(''));  }

  const lit = rows.join('').replace(/\s/g, '').length;
  if (lit < 10) rows[2] = '██████████';
  return rows;
}

const STAR_LOGO = [
  '    ██    ',
  '   ████   ',
  ' ████████ ',
  '   ████   ',
  '    ██    ',
];

const FOLDER_LOGO = [
  '  ███     ',
  ' ███████  ',
  ' █     █  ',
  ' █     █  ',
  ' ███████  ',
];

function makeLogo(project, index) {
  const badgeOverride = project.logoBadge ? String(project.logoBadge).charAt(0).toUpperCase() : '';
  const badge = project.external
    ? '↗'
    : (badgeOverride || (project.language || '?').charAt(0).toUpperCase() || '?');
  const serial = project.external ? 'GO' : pad2(index + 1);
  const top = `┌───────[${badge}]┐`;
  let rows;

  if (project.logoKind === 'star') rows = STAR_LOGO;
  else if (project.logoKind === 'folder') rows = FOLDER_LOGO;
  else rows = makeSigil(project.slug || project.name, index);

  return [
    top,
    ...rows.map((row) => `│${row}│`),
    `└──────[${serial}]┘`,
  ].join('\n');
}

/* --------------------------------------------------------------------------
   Boot sequence
   -------------------------------------------------------------------------- */

function startBoot() {
  state.booting = true;
  state.booted = false;
  const token = ++state.bootToken;

  document.body.classList.add('is-booting');
  terminalInput.hidden = true;
  bootHint.hidden = false;
  output.innerHTML = '';

  bootHint.innerHTML = finePointer
    ? '<span class="blink" aria-hidden="true">█</span> PRESS ANY KEY TO SKIP BOOT'
    : '<span class="blink" aria-hidden="true">█</span> TAP TO SKIP BOOT';

  runBoot(token);
}

async function runBoot(token) {
  const lines = [
    { html: '<span class="key">IDEVSLOP/OS BIOS</span> v1.0.4 <span class="dim">// 80x25 MONO</span>', delay: 150 },
    { html: 'COPYRIGHT (C) 2026 IDEVSLOP. ALL RIGHTS RESERVED.', className: 'boot-line', delay: 90 },
    { html: '<div class="boot-gap"></div>', delay: 60 },
    { html: '<span class="key">CPU</span>    : HUMAN-CLASS 1 @ 3.20GHZ', className: 'boot-line', delay: 80 },
    { html: '<span class="key">MEMORY</span> : 640K BASE / 640K EXTENDED <span class="dim">[ OK ]</span>', className: 'boot-line', delay: 80 },
    { html: '<span class="key">VIDEO</span>  : CRT-1 / 80x25 / 60HZ <span class="dim">[ OK ]</span>', className: 'boot-line', delay: 80 },
    { html: '<span class="key">DRIVES</span> : /DEV/ARCHIVE /DEV/NICHE', className: 'boot-line', delay: 90 },
    { html: '<div class="boot-gap"></div>', delay: 60 },
    { html: 'CHECKING INTEGRITY ......... <span class="dim">OK</span>', className: 'boot-line', delay: 130 },
    { html: 'LOADING KERNEL ............. <span class="dim">OK</span>', className: 'boot-line', delay: 130 },
    { html: 'MOUNTING /HOME ............. <span class="dim">OK</span>', className: 'boot-line', delay: 130 },
    { html: 'LINKING ARCHIVE INDEX ...... <span class="dim">OK</span>', className: 'boot-line', delay: 130 },
    { html: 'STARTING SHELL ............. <span class="dim">OK</span>', className: 'boot-line', delay: 170 },
    { html: '<div class="boot-gap"></div>', delay: 70 },
  ];

  for (const line of lines) {
    if (token !== state.bootToken) return;
    appendLine(line.html, line.className);
    await sleep(line.delay);
  }

  if (token !== state.bootToken) return;

  const bar = appendLine(
    '<span class="dim">[</span><span class="progress">                    </span><span class="dim">]</span> 0%',
    'progress-line'
  );

  for (let step = 1; step <= 20; step += 1) {
    if (token !== state.bootToken) return;
    bar.innerHTML = `<span class="dim">[</span><span class="progress">${'█'.repeat(step)}${' '.repeat(20 - step)}</span><span class="dim">]</span> ${step * 5}%`;
    scrollOutput();
    await sleep(32);
  }

  if (token !== state.bootToken) return;
  await sleep(380);
  if (token !== state.bootToken) return;
  finishBoot();
}

function skipBoot() {
  if (!state.booting) return;
  state.bootToken += 1;
  finishBoot();
}

function appendBannerBlock() {
  const block = document.createElement('div');
  block.className = 'banner-block';
  block.innerHTML = `
    <pre class="banner" aria-hidden="true">${BANNER}</pre>
    <div class="banner-sub">INDEPENDENT SOFTWARE · EST. 2026</div>
  `;
  output.appendChild(block);
  scrollOutput();
}

function appendWelcome() {
  appendLine('<p class="welcome">Welcome back, operator. This is the personal terminal of <strong>idevslop</strong>.</p>');
  appendLine('<p class="welcome">Type <button type="button" class="inline-cmd" data-cmd="help">help</button> for the command index, or <button type="button" class="inline-cmd" data-cmd="repos">repos</button> to open the project archive.</p>');
}

function finishBoot() {
  state.booting = false;
  state.booted = true;
  document.body.classList.remove('is-booting');
  bootHint.hidden = true;
  terminalInput.hidden = false;
  input.disabled = false;
  output.innerHTML = '';
  appendBannerBlock();
  appendWelcome();
  output.scrollTop = output.scrollHeight;

  if (finePointer) {
    setTimeout(() => input.focus({ preventScroll: true }), 50);
  }

  const deepLink = parseDeepLink();
  if (deepLink && !state.deepLinkOpened) {
    state.deepLinkOpened = true;
    setTimeout(() => {
      openGallery();
      if (deepLink.slug) openWindowBySlug(deepLink.slug);
    }, 260);
  }
}
/* --------------------------------------------------------------------------
   GitHub data
   -------------------------------------------------------------------------- */

function slimRepo(repo) {
  return {
    name: repo.name,
    html_url: repo.html_url,
    description: repo.description,
    language: repo.language,
    stargazers_count: repo.stargazers_count || 0,
    forks_count: repo.forks_count || 0,
    pushed_at: repo.pushed_at,
    topics: Array.isArray(repo.topics) ? repo.topics.slice(0, 6) : [],
    fork: Boolean(repo.fork),
    archived: Boolean(repo.archived),
  };
}

function readCache() {
  try {
    const raw = localStorage.getItem(CONFIG.cacheKey);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (!parsed || !Array.isArray(parsed.repos) || !parsed.repos.length) return null;
    return {
      repos: parsed.repos,
      at: parsed.at || 0,
      stale: Date.now() - (parsed.at || 0) > CONFIG.cacheMs,
    };
  } catch (error) {
    return null;
  }
}

function writeCache(repos) {
  try {
    localStorage.setItem(CONFIG.cacheKey, JSON.stringify({ at: Date.now(), repos: repos.map(slimRepo) }));
  } catch (error) {
    /* storage blocked */
  }
}

async function fetchRepos() {
  const url = `https://api.github.com/users/${encodeURIComponent(CONFIG.user)}/repos?per_page=100&sort=full_name&direction=asc`;
  const response = await fetch(url, {
    headers: { Accept: 'application/vnd.github+json' },
    cache: 'no-store',
  });
  if (!response.ok) throw new Error(`GitHub API responded ${response.status}`);
  const data = await response.json();
  if (!Array.isArray(data)) throw new Error('Unexpected GitHub response');
  return data.map(slimRepo);
}

async function fetchPrivateRepos() {
  try {
    const response = await fetch(`${CONFIG.privateReposUrl}?v=${Date.now()}`, {
      headers: { Accept: 'application/json' },
      cache: 'no-store',
    });
    if (!response.ok) return null;
    const data = await response.json();
    if (!data || !Array.isArray(data.repos)) return null;
    return data.repos.filter((project) => (
      project
      && project.repo
      && project.private !== false
    ));
  } catch (error) {
    return null;
  }
}

function isProject(repo) {
  return !repo.fork
    && repo.name !== CONFIG.profileRepo
    && !CONFIG.exclude.includes(repo.name);
}

function buildProjects(repos, privateRepos = []) {
  const publicNames = new Set(repos.map((repo) => repo.name));
  const privateBySlug = new Map();
  CONFIG.featured.forEach((project) => {
    privateBySlug.set(project.slug || project.name, project);
  });
  privateRepos.forEach((project) => {
    privateBySlug.set(project.slug || project.repo || project.name, project);
  });
  const featured = Array.from(privateBySlug.values())
    .filter((project) => {
      const repoName = project.repo || project.slug || project.name;
      return !publicNames.has(repoName);
    })
    .map((project) => ({ ...project, logoKind: project.logoKind || 'sigil', private: true }));
  const pinnedNames = CONFIG.pinned || [];
  const publicProjects = repos
    .filter(isProject)
    .slice()
    .sort((a, b) => {
      const aPinned = pinnedNames.indexOf(a.name);
      const bPinned = pinnedNames.indexOf(b.name);
      if (aPinned !== -1 || bPinned !== -1) {
        if (aPinned === -1) return 1;
        if (bPinned === -1) return -1;
        return aPinned - bPinned;
      }
      return a.name.localeCompare(b.name);
    })
    .map((repo) => {
      const overrides = PROJECT_OVERRIDES[repo.name] || {};
      const slug = repo.name.toLowerCase().replace(/[^a-z0-9]+/g, '-');
      return {
        name: overrides.name || repo.name,
        slug: overrides.slug || slug,
        description: overrides.description || repo.description || 'No description in the repository metadata.',
        longDescription: overrides.longDescription || repo.description || 'No description in the repository metadata.',
        language: repo.language || 'Other',
        stars: repo.stargazers_count,
        forks: repo.forks_count,
        pushedAt: repo.pushed_at,
        topics: (repo.topics && repo.topics.length) ? repo.topics : (overrides.topics || []),
        url: repo.html_url,
        linkLabel: 'OPEN ON GITHUB ↗',
        badge: repo.archived ? 'ARCHIVED' : 'PUBLIC REPO',
        external: false,
        logoKind: overrides.logoKind || 'sigil',
        logoBadge: overrides.logoBadge,
        repo: repo.name,
        private: false,
      };
    });
  const shortcuts = CONFIG.shortcuts.map((project) => ({ ...project, logoKind: project.logoKind || 'folder' }));

  const projects = [...featured, ...publicProjects, ...shortcuts].sort((a, b) => {
    const aPinned = pinnedNames.indexOf(a.repo || a.slug || a.name);
    const bPinned = pinnedNames.indexOf(b.repo || b.slug || b.name);
    if (aPinned !== -1 || bPinned !== -1) {
      if (aPinned === -1) return 1;
      if (bPinned === -1) return -1;
      return aPinned - bPinned;
    }
    return 0;
  });
  projects.forEach((project, index) => {
    project.index = index;
    project.logo = makeLogo(project, index);
  });
  return projects;
}

function syncText() {
  if (state.loading && !state.syncAt) return 'INDEXING…';
  if (state.fetching) return 'SYNCING…';
  const time = state.syncAt ? clockTime(state.syncAt) : '--:--';
  if (state.syncSource === 'offline') return `OFFLINE · ${time}`;
  if (state.syncSource === 'cache') return `CACHED · ${time}`;
  return `SYNCED · ${time}`;
}

function updateSyncLabels() {
  const label = syncText();
  if (desktopSync) desktopSync.textContent = label;

  const count = state.projects.length;
  if (taskMeta) {
    taskMeta.textContent = `${pad2(count)} ${count === 1 ? 'OBJECT' : 'OBJECTS'} · ${label}`;
  }

  if (!desktopNote) return;
  const publicCount = state.repos.filter(isProject).length;
  if (state.loading && !state.syncAt) {
    desktopNote.textContent = 'INDEXING GITHUB REPOSITORIES… ONE MOMENT.';
  } else if (state.syncSource === 'offline') {
    desktopNote.textContent = 'GITHUB UNREACHABLE. PRIVATE BUILDS AND CACHED OBJECTS ARE SHOWN.';
  } else if (publicCount === 0) {
    desktopNote.textContent = 'NO PUBLIC PROJECTS DETECTED. PRIVATE BUILDS AND SHORTCUTS ARE SHOWN.';
  } else {
    desktopNote.textContent = `${pad2(publicCount)} PUBLIC ${publicCount === 1 ? 'REPOSITORY' : 'REPOSITORIES'} INDEXED. SELECT AN OBJECT TO INSPECT.`;
  }
}

function applyRepos(repos, at, source, privateRepos = state.privateRepos) {
  state.repos = repos;
  state.privateRepos = privateRepos;
  state.projects = buildProjects(repos, privateRepos);
  state.syncAt = at;
  state.syncSource = source;
  state.loading = false;
  state.fetching = false;
  updateSyncLabels();

  if (state.galleryOpen) {
    renderGallery();
    if (state.windowOpen && !state.projects.some((project) => project.slug === state.windowProject?.slug)) {
      closeWindow();
    }
    if (state.pendingWindowSlug && !state.windowOpen) {
      openWindowBySlug(state.pendingWindowSlug);
    }
    if (!state.windowOpen) focusSelected();
  }
}

async function refreshRepos(force = false, announce = false) {
  if (state.fetching) return;

  const cached = readCache();
  if (!force && cached && !cached.stale && state.syncAt) return;

  state.fetching = true;
  updateSyncLabels();
  if (announce) appendLine('<span class="dim">[ARCHIVE] REFRESHING GITHUB INDEX…</span>');

  try {
    const [repos, privateRepos] = await Promise.all([fetchRepos(), fetchPrivateRepos()]);
    writeCache(repos);
    applyRepos(repos, Date.now(), 'live', privateRepos === null ? state.privateRepos : privateRepos);
    if (announce) appendLine('<span class="dim">[ARCHIVE] INDEX UPDATED.</span>');
  } catch (error) {
    state.fetching = false;
    if (cached || state.repos.length) {
      state.syncSource = 'offline';
      state.syncAt = cached ? cached.at : state.syncAt;
      updateSyncLabels();
      if (state.galleryOpen) renderGallery();
    } else {
      applyRepos([], Date.now(), 'offline');
    }
    if (announce) appendLine('<span class="dim">[ARCHIVE] GITHUB UNREACHABLE. USING CACHED OBJECTS.</span>');
  }
}

async function startFetch() {
  if (state.fetchStarted) return;
  state.fetchStarted = true;

  const cached = readCache();
  if (cached) {
    applyRepos(cached.repos, cached.at, 'cache');
    if (!cached.stale) {
      const privateRepos = await fetchPrivateRepos();
      if (privateRepos !== null) {
        applyRepos(cached.repos, cached.at, 'cache', privateRepos);
      }
      return;
    }
  } else {
    state.loading = true;
    updateSyncLabels();
  }

  await refreshRepos(false);
}

/* --------------------------------------------------------------------------
   Gallery
   -------------------------------------------------------------------------- */

function renderGallery() {
  if (!objectGrid) return;

  const projects = state.projects;
  const grid = objectGrid;
  grid.innerHTML = '';

  if (!projects.length) {
    grid.hidden = true;
    if (objectEmpty) objectEmpty.hidden = false;
    updateSyncLabels();
    return;
  }

  grid.hidden = false;
  if (objectEmpty) objectEmpty.hidden = true;

  const fragment = document.createDocumentFragment();
  projects.forEach((project, index) => {
    const card = document.createElement('button');
    card.type = 'button';
    card.className = `object${project.external ? ' is-shortcut' : ''}`;
    card.dataset.index = String(index);
    card.setAttribute(
      'aria-label',
      [
        project.name,
        project.description,
        project.language,
        project.stars == null
          ? (project.external ? 'external shortcut' : 'private build')
          : `${project.stars} stars`,
        project.pushedAt ? timeAgo(project.pushedAt) : '',
      ].filter(Boolean).join('. ')
    );

    card.innerHTML = `
      ${project.external
        ? '<span class="object-shortcut-icon" aria-hidden="true">↗</span>'
        : `<span class="object-screen">
        <span class="object-logo" aria-hidden="true">${escapeHtml(project.logo)}</span>
      </span>`}
      <span class="object-name">${escapeHtml(project.name)}</span>
      <span class="object-desc">${escapeHtml(project.description)}</span>
      <span class="object-foot">
        <span class="object-lang">${escapeHtml(project.language)}</span>
        <span class="object-badge">${escapeHtml(project.badge)}</span>
        ${project.stars == null ? '' : `<span class="object-stat">★ ${project.stars}</span>`}
        <span class="object-updated">${project.external ? 'OPEN GITHUB ↗' : project.pushedAt ? escapeHtml(timeAgo(project.pushedAt)) : project.private ? 'IN DEV' : '—'}</span>
      </span>
    `;

    fragment.appendChild(card);
  });

  grid.appendChild(fragment);
  updateSyncLabels();

  const selected = Math.min(state.selectedIndex, projects.length - 1);
  state.selectedIndex = Math.max(0, selected);
}

function focusSelected() {
  if (!state.galleryOpen || state.windowOpen) return;
  const card = objectGrid.querySelector(`.object[data-index="${state.selectedIndex}"]`);
  if (card) card.focus({ preventScroll: false });
}

function parseDeepLink() {
  const raw = location.hash.replace(/^#\/?/, '');
  if (!raw) return null;
  const parts = raw.split('/');
  const view = parts.shift();
  if (view !== 'repo' && view !== 'repos') return null;
  const slug = parts.length ? decodeURIComponent(parts.join('/')) : '';
  return { view, slug };
}

function openWindowBySlug(slug) {
  const normalized = String(slug || '').toLowerCase();
  if (!normalized) return;

  const index = state.projects.findIndex((project) => (
    !project.external && (project.slug || '').toLowerCase() === normalized
  ));

  if (index === -1) {
    state.pendingWindowSlug = state.loading ? normalized : null;
    return;
  }

  state.pendingWindowSlug = null;
  openWindow(index);
}

function openGallery() {
  if (state.galleryOpen) return;

  state.galleryOpen = true;
  state.lastFocus = document.activeElement;
  terminal.hidden = true;
  desktop.hidden = false;
  osMode.textContent = 'ARCHIVE.EXE';
  document.title = 'ARCHIVE.EXE — IDEVSLOP/OS';
  try {
    history.replaceState(null, '', '#repos');
  } catch (error) {
    /* file:// or blocked history */
  }

  renderGallery();
  state.selectedIndex = Math.min(state.selectedIndex, state.projects.length - 1);
  requestAnimationFrame(() => focusSelected());
}

function closeGallery() {
  if (!state.galleryOpen) return;
  if (state.windowOpen) closeWindow();

  state.galleryOpen = false;
  desktop.hidden = true;
  terminal.hidden = false;
  osMode.textContent = 'ARCHIVE TERMINAL';
  document.title = BASE_TITLE;
  try {
    history.replaceState(null, '', location.pathname + location.search);
  } catch (error) {
    /* blocked history */
  }

  appendLine('<span class="dim">[ARCHIVE.EXE] terminated.</span>');
  if (finePointer && !state.booting) input.focus({ preventScroll: true });
}

/* --------------------------------------------------------------------------
   Latest release
   -------------------------------------------------------------------------- */

const RELEASE_CACHE_MS = 15 * 60 * 1000;
const releaseCache = new Map();

function parseRepoUrl(url) {
  try {
    const parsed = new URL(url);
    if (parsed.hostname !== 'github.com') return null;
    const parts = parsed.pathname.split('/').filter(Boolean);
    if (parts.length < 2) return null;
    return { owner: parts[0], repo: parts[1].replace(/\.git$/i, '') };
  } catch (error) {
    return null;
  }
}

function chooseReleaseAsset(assets) {
  const available = (assets || []).filter((asset) => asset && asset.browser_download_url);
  if (!available.length) return null;

  const agent = navigator.userAgent.toLowerCase();
  let pattern = null;
  if (agent.includes('windows')) pattern = /windows|win32|win64|\.exe$|\.msi$|\.msix$/i;
  else if (agent.includes('mac')) pattern = /macos|mac|darwin|\.dmg$|\.pkg$/i;
  else if (agent.includes('linux')) pattern = /linux|\.appimage$|\.deb$|\.rpm$/i;

  if (pattern) {
    const match = available.find((asset) => pattern.test(asset.name || ''));
    if (match) return match;
  }
  return available[0];
}

function applyRelease(project, token, result) {
  if (token !== state.releaseToken || state.windowProject !== project) return;

  windowRelease.hidden = false;
  windowRelease.removeAttribute('aria-disabled');
  windowRelease.removeAttribute('title');
  windowReleaseNote.hidden = false;

  if (result.state === 'none') {
    windowRelease.removeAttribute('href');
    windowRelease.setAttribute('aria-disabled', 'true');
    windowRelease.textContent = 'NO RELEASES';
    windowReleaseNote.textContent = 'NO RELEASES YET.';
    return;
  }

  if (result.state === 'error') {
    windowRelease.href = result.fallbackUrl;
    windowRelease.textContent = 'LATEST RELEASE ↗';
    windowReleaseNote.textContent = 'RELEASE LOOKUP UNAVAILABLE. OPEN THE RELEASE PAGE.';
    return;
  }

  const assets = result.assets || [];
  const asset = chooseReleaseAsset(assets);

  if (!asset) {
    windowRelease.href = result.htmlUrl;
    windowRelease.textContent = 'LATEST RELEASE ↗';
    windowReleaseNote.textContent = `LATEST: ${result.tag} · NO BINARY ASSETS`;
    return;
  }

  windowRelease.href = asset.browser_download_url;
  windowRelease.title = asset.name || '';
  windowRelease.textContent = 'DOWNLOAD LATEST ↓';
  const count = assets.length > 1 ? ` · ${assets.length} ASSETS` : '';
  windowReleaseNote.textContent = `LATEST: ${result.tag}${count} · ${asset.name}`;
}

async function loadLatestRelease(project, token) {
  if (token !== state.releaseToken || state.windowProject !== project) return;

  const repo = parseRepoUrl(project.url);
  if (!repo) return;

  const key = `${repo.owner}/${repo.repo}`.toLowerCase();
  const cached = releaseCache.get(key);
  if (cached && Date.now() - cached.at < RELEASE_CACHE_MS) {
    applyRelease(project, token, cached.result);
    return;
  }

  windowRelease.hidden = true;
  windowReleaseNote.hidden = false;
  windowReleaseNote.textContent = 'CHECKING LATEST RELEASE…';

  const fallbackUrl = `https://github.com/${repo.owner}/${repo.repo}/releases/latest`;

  try {
    const response = await fetch(
      `https://api.github.com/repos/${repo.owner}/${repo.repo}/releases?per_page=1`,
      {
        headers: { Accept: 'application/vnd.github+json' },
        cache: 'no-store',
      }
    );

    if (token !== state.releaseToken || state.windowProject !== project) return;
    if (!response.ok) throw new Error(`GitHub API responded ${response.status}`);

    const releases = await response.json();
    if (!Array.isArray(releases) || !releases.length) {
      const result = { state: 'none', fallbackUrl };
      releaseCache.set(key, { at: Date.now(), result });
      applyRelease(project, token, result);
      return;
    }

    const data = releases[0];
    const result = {
      state: 'release',
      tag: data.tag_name || data.name || 'LATEST',
      htmlUrl: data.html_url || fallbackUrl,
      assets: Array.isArray(data.assets) ? data.assets : [],
    };
    releaseCache.set(key, { at: Date.now(), result });
    applyRelease(project, token, result);
  } catch (error) {
    if (token !== state.releaseToken || state.windowProject !== project) return;
    const result = { state: 'error', fallbackUrl };
    releaseCache.set(key, { at: Date.now(), result });
    applyRelease(project, token, result);
  }
}

const README_CACHE_MS = 4 * 60 * 1000;
const readmeCache = new Map();

function rewriteReadmeUrls(root, repoName) {
  const rawBase = `https://raw.githubusercontent.com/${CONFIG.user}/${repoName}/HEAD/`;
  const blobBase = `https://github.com/${CONFIG.user}/${repoName}/blob/HEAD/`;
  const absolutize = (value, base) => {
    if (!value || value.startsWith('#') || value.startsWith('//') || /^[a-z][a-z0-9+.-]*:/i.test(value)) {
      return value;
    }
    try {
      return new URL(value, base).href;
    } catch (error) {
      return value;
    }
  };

  root.querySelectorAll('a[href]').forEach((link) => {
    const href = link.getAttribute('href');
    if (!href || href.startsWith('#')) return;
    link.href = absolutize(href, blobBase);
    link.target = '_blank';
    link.rel = 'noopener noreferrer';
  });

  root.querySelectorAll('img[src]').forEach((image) => {
    image.src = absolutize(image.getAttribute('src'), rawBase);
    const srcset = image.getAttribute('srcset');
    if (srcset) {
      image.srcset = srcset.split(',').map((part) => {
        const [url, descriptor] = part.trim().split(/\s+/, 2);
        return `${absolutize(url, rawBase)}${descriptor ? ` ${descriptor}` : ''}`;
      }).join(', ');
    }
  });

  root.querySelectorAll('video[src], source[src]').forEach((media) => {
    media.src = absolutize(media.getAttribute('src'), rawBase);
  });

  root.querySelectorAll('video[poster]').forEach((media) => {
    media.poster = absolutize(media.getAttribute('poster'), rawBase);
  });

  root.querySelectorAll('a.anchor').forEach((anchor) => anchor.remove());
}

function renderReadme(html, repoName, token) {
  if (token !== state.readmeToken) return;
  windowReadmeBody.innerHTML = html;
  rewriteReadmeUrls(windowReadmeBody, repoName);
  windowReadmeStatus.textContent = 'LOADED';
}

async function loadReadme(project, token) {
  windowReadme.hidden = false;
  windowReadmeBody.innerHTML = '';
  windowReadmeStatus.textContent = 'LOADING…';

  if (project.external) {
    windowReadme.hidden = true;
    return;
  }

  if (project.private || !project.repo) {
    windowReadmeStatus.textContent = 'NOT PUBLIC';
    windowReadmeBody.innerHTML = '<p class="readme-empty">README not available for a private build.</p>';
    return;
  }

  const repoName = project.repo;
  const cached = readmeCache.get(repoName);
  if (cached && Date.now() - cached.at < README_CACHE_MS) {
    renderReadme(cached.html, repoName, token);
    return;
  }

  try {
    const response = await fetch(
      `https://api.github.com/repos/${encodeURIComponent(CONFIG.user)}/${encodeURIComponent(repoName)}/readme`,
      {
        headers: { Accept: 'application/vnd.github.html+json' },
        cache: 'no-store',
      },
    );
    if (token !== state.readmeToken) return;

    if (response.status === 404) {
      windowReadmeStatus.textContent = 'NO README';
      windowReadmeBody.innerHTML = '<p class="readme-empty">No README found in the repository root.</p>';
      return;
    }
    if (!response.ok) throw new Error(`GitHub README responded ${response.status}`);

    const html = await response.text();
    if (token !== state.readmeToken) return;
    readmeCache.set(repoName, { html, at: Date.now() });
    renderReadme(html, repoName, token);
  } catch (error) {
    if (token !== state.readmeToken) return;
    windowReadmeStatus.textContent = 'README UNAVAILABLE';
    windowReadmeBody.innerHTML = '<p class="readme-empty">Could not load the README. Open the repository on GitHub to read it.</p>';
  }
}

function openWindow(index) {
  const project = state.projects[index];
  if (!project) return;

  state.selectedIndex = index;
  state.lastFocus = document.activeElement;
  state.windowOpen = true;
  state.windowProject = project;
  const releaseToken = ++state.releaseToken;
  const readmeToken = ++state.readmeToken;

  if (state.galleryOpen) {
    try {
      history.replaceState(null, '', `#repo/${encodeURIComponent(project.slug || project.name)}`);
    } catch (error) {
      /* history blocked */
    }
  }

  windowTitle.textContent = `${project.name.toUpperCase()}.EXE`;
  windowKicker.textContent = project.private ? 'PRIVATE BUILD / OBJECT' : 'REPOSITORY / OBJECT';
  windowName.textContent = project.name;
  windowDesc.textContent = project.longDescription || project.description;
  windowLogo.textContent = project.logo;
  windowLang.textContent = project.language;
  windowStars.textContent = project.stars == null ? '—' : `${project.stars} ★`;
  windowUpdated.textContent = project.pushedAt
    ? `${timeAgo(project.pushedAt)} (${new Date(project.pushedAt).toLocaleDateString()})`
    : project.private ? 'PRIVATE BUILD' : '—';
  windowTopics.textContent = project.topics.length
    ? project.topics.map((topic) => `#${topic}`).join(' ')
    : '—';
  windowLink.href = project.url;
  windowLink.textContent = project.linkLabel || 'OPEN ON GITHUB ↗';
  windowLink.hidden = !project.url;

  windowFoot.textContent = project.private
    ? 'PRIVATE BUILD · FOLLOW THE BUILD ON GITHUB'
    : 'ESC TO CLOSE';

  windowRelease.hidden = true;
  windowRelease.removeAttribute('href');
  windowRelease.removeAttribute('aria-disabled');
  windowRelease.removeAttribute('title');
  windowRelease.textContent = 'CHECKING RELEASE…';
  windowReleaseNote.hidden = true;
  windowReleaseNote.textContent = '';

  windowBody.scrollTop = 0;
  loadReadme(project, readmeToken);

  if (!project.private && !project.external) {
    loadLatestRelease(project, releaseToken);
  }

  windowScrim.hidden = false;
  objectWindow.hidden = false;
  document.title = `${project.name}.EXE — IDEVSLOP/OS`;
  windowClose.focus({ preventScroll: true });
}

function closeWindow() {
  if (!state.windowOpen) return;

  state.windowOpen = false;
  state.windowProject = null;
  state.releaseToken += 1;
  state.readmeToken += 1;
  windowRelease.hidden = true;
  windowReleaseNote.hidden = true;
  windowReadmeBody.querySelectorAll('video').forEach((video) => video.pause());
  windowReadmeBody.innerHTML = '';
  windowReadme.hidden = true;
  objectWindow.hidden = true;
  windowScrim.hidden = true;
  document.title = state.galleryOpen ? 'ARCHIVE.EXE — IDEVSLOP/OS' : BASE_TITLE;

  if (state.galleryOpen) {
    try {
      history.replaceState(null, '', '#repos');
    } catch (error) {
      /* history blocked */
    }
  }

  if (state.lastFocus && document.contains(state.lastFocus) && state.lastFocus.offsetParent !== null) {
    state.lastFocus.focus({ preventScroll: true });
  } else if (state.galleryOpen) {
    focusSelected();
  }
}

/* --------------------------------------------------------------------------
   Snake
   -------------------------------------------------------------------------- */

function readSnakeBest() {
  try {
    return Math.max(0, Number(localStorage.getItem('idevslop:snake-best')) || 0);
  } catch (error) {
    return 0;
  }
}

function saveSnakeBest(value) {
  try {
    localStorage.setItem('idevslop:snake-best', String(value));
  } catch (error) {
    /* storage blocked */
  }
}

const snakeGame = {
  active: false,
  panel: null,
  canvas: null,
  ctx: null,
  scoreEl: null,
  bestEl: null,
  snake: [],
  direction: { x: 1, y: 0 },
  nextDirection: { x: 1, y: 0 },
  food: { x: 0, y: 0 },
  score: 0,
  best: readSnakeBest(),
  timer: null,
  paused: false,
  gameOver: false,
  cols: 40,
  rows: 20,
  cell: 20,
  width: 800,
  height: 400,
};

function updateSnakeHud() {
  if (snakeGame.scoreEl) snakeGame.scoreEl.textContent = String(snakeGame.score).padStart(3, '0');
  if (snakeGame.bestEl) snakeGame.bestEl.textContent = String(snakeGame.best).padStart(3, '0');
}

function placeSnakeFood() {
  let guard = 0;
  do {
    snakeGame.food = {
      x: Math.floor(Math.random() * snakeGame.cols),
      y: Math.floor(Math.random() * snakeGame.rows),
    };
    guard += 1;
  } while (guard < 1000 && snakeGame.snake.some((segment) => (
    segment.x === snakeGame.food.x && segment.y === snakeGame.food.y
  )));
}

function drawSnake() {
  const { ctx, width, height, cell, cols, rows, snake, food, paused, gameOver, score, best } = snakeGame;
  if (!ctx) return;

  ctx.clearRect(0, 0, width, height);
  ctx.fillStyle = '#000';
  ctx.fillRect(0, 0, width, height);

  ctx.strokeStyle = 'rgba(255, 255, 255, 0.045)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  for (let x = 0; x <= cols; x += 1) {
    ctx.moveTo(x * cell + 0.5, 0);
    ctx.lineTo(x * cell + 0.5, height);
  }
  for (let y = 0; y <= rows; y += 1) {
    ctx.moveTo(0, y * cell + 0.5);
    ctx.lineTo(width, y * cell + 0.5);
  }
  ctx.stroke();

  ctx.strokeStyle = 'rgba(255, 255, 255, 0.16)';
  ctx.strokeRect(0.5, 0.5, width - 1, height - 1);

  snake.forEach((segment, index) => {
    const inset = index === 0 ? 2 : 4;
    ctx.fillStyle = index === 0
      ? '#f4f4f4'
      : `rgba(255, 255, 255, ${Math.max(0.32, 0.82 - index * 0.03)})`;
    if (index === 0) {
      ctx.shadowColor = 'rgba(255, 255, 255, 0.45)';
      ctx.shadowBlur = 8;
    }
    ctx.fillRect(segment.x * cell + inset, segment.y * cell + inset, cell - inset * 2, cell - inset * 2);
    ctx.shadowBlur = 0;
  });

  const centerX = (food.x + 0.5) * cell;
  const centerY = (food.y + 0.5) * cell;
  const radius = cell * 0.34;
  ctx.fillStyle = '#f4f4f4';
  ctx.shadowColor = 'rgba(255, 255, 255, 0.55)';
  ctx.shadowBlur = 8;
  ctx.beginPath();
  ctx.moveTo(centerX, centerY - radius);
  ctx.lineTo(centerX + radius * 0.32, centerY - radius * 0.32);
  ctx.lineTo(centerX + radius, centerY);
  ctx.lineTo(centerX + radius * 0.32, centerY + radius * 0.32);
  ctx.lineTo(centerX, centerY + radius);
  ctx.lineTo(centerX - radius * 0.32, centerY + radius * 0.32);
  ctx.lineTo(centerX - radius, centerY);
  ctx.lineTo(centerX - radius * 0.32, centerY - radius * 0.32);
  ctx.closePath();
  ctx.fill();
  ctx.shadowBlur = 0;

  if (paused || gameOver) {
    ctx.fillStyle = 'rgba(0, 0, 0, 0.76)';
    ctx.fillRect(0, 0, width, height);
    ctx.fillStyle = '#f4f4f4';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = '24px "Cascadia Mono", "Consolas", monospace';
    ctx.fillText(paused ? 'PAUSED' : 'GAME OVER', width / 2, height / 2 - 20);
    ctx.font = '11px "Cascadia Mono", "Consolas", monospace';
    ctx.fillStyle = '#a8a8a8';
    if (gameOver) {
      ctx.fillText(`SCORE ${String(score).padStart(3, '0')} · BEST ${String(best).padStart(3, '0')}`, width / 2, height / 2 + 12);
      ctx.fillText('ENTER TO RESTART · ESC TO EXIT', width / 2, height / 2 + 34);
    } else {
      ctx.fillText('SPACE TO RESUME · ESC TO EXIT', width / 2, height / 2 + 12);
    }
    ctx.textAlign = 'start';
    ctx.textBaseline = 'alphabetic';
  }
}

function setSnakeDirection(x, y) {
  if (!snakeGame.active || snakeGame.gameOver) return;
  const current = snakeGame.direction;
  if (x === -current.x && y === -current.y) return;
  snakeGame.nextDirection = { x, y };
}

function toggleSnakePause() {
  if (!snakeGame.active || snakeGame.gameOver) return;
  snakeGame.paused = !snakeGame.paused;
  drawSnake();
}

function endSnakeGame() {
  snakeGame.gameOver = true;
  clearInterval(snakeGame.timer);
  snakeGame.timer = null;
  drawSnake();
}

function snakeTick() {
  const game = snakeGame;
  if (!game.active || game.paused || game.gameOver) return;

  game.direction = game.nextDirection;
  const head = game.snake[0];
  const next = { x: head.x + game.direction.x, y: head.y + game.direction.y };

  if (next.x < 0 || next.y < 0 || next.x >= game.cols || next.y >= game.rows) {
    endSnakeGame();
    return;
  }

  const eating = next.x === game.food.x && next.y === game.food.y;
  const body = eating ? game.snake : game.snake.slice(0, -1);
  if (body.some((segment) => segment.x === next.x && segment.y === next.y)) {
    endSnakeGame();
    return;
  }

  game.snake.unshift(next);
  if (eating) {
    game.score += 1;
    if (game.score > game.best) {
      game.best = game.score;
      saveSnakeBest(game.best);
    }
    placeSnakeFood();
    updateSnakeHud();
  } else {
    game.snake.pop();
  }
  drawSnake();
}

function handleSnakeKey(event) {
  const key = event.key.toLowerCase();
  const handled = [
    'arrowup', 'w', 'arrowdown', 's', 'arrowleft', 'a', 'arrowright', 'd',
    ' ', 'enter', 'escape',
  ].includes(key);
  if (!handled) return;
  event.preventDefault();

  if (key === 'escape') {
    exitSnake();
    return;
  }
  if (key === 'enter') {
    if (snakeGame.gameOver) resetSnake();
    return;
  }
  if (key === ' ') {
    toggleSnakePause();
    return;
  }
  if (snakeGame.gameOver) return;

  if (key === 'arrowup' || key === 'w') setSnakeDirection(0, -1);
  if (key === 'arrowdown' || key === 's') setSnakeDirection(0, 1);
  if (key === 'arrowleft' || key === 'a') setSnakeDirection(-1, 0);
  if (key === 'arrowright' || key === 'd') setSnakeDirection(1, 0);
}

function resetSnake() {
  if (!snakeGame.active) return;
  clearInterval(snakeGame.timer);

  const centerX = Math.floor(snakeGame.cols / 2);
  const centerY = Math.floor(snakeGame.rows / 2);
  snakeGame.snake = [
    { x: centerX, y: centerY },
    { x: centerX - 1, y: centerY },
    { x: centerX - 2, y: centerY },
  ];
  snakeGame.direction = { x: 1, y: 0 };
  snakeGame.nextDirection = { x: 1, y: 0 };
  snakeGame.score = 0;
  snakeGame.paused = false;
  snakeGame.gameOver = false;
  snakeGame.best = readSnakeBest();
  placeSnakeFood();
  updateSnakeHud();
  drawSnake();
  snakeGame.timer = setInterval(snakeTick, 110);

  if (snakeGame.canvas) snakeGame.canvas.focus({ preventScroll: true });
}

function exitSnake() {
  if (!snakeGame.active) return;
  clearInterval(snakeGame.timer);
  snakeGame.timer = null;
  const score = snakeGame.score;
  const best = snakeGame.best;
  snakeGame.active = false;

  if (snakeGame.panel) snakeGame.panel.remove();
  snakeGame.panel = null;
  snakeGame.canvas = null;
  snakeGame.ctx = null;
  snakeGame.scoreEl = null;
  snakeGame.bestEl = null;

  terminalInput.hidden = false;
  appendLine(`<span class="dim">[SNAKE] session ended · score ${score} · best ${best}</span>`);
  if (finePointer && !state.booting) input.focus({ preventScroll: true });
  scrollOutput();
}

function launchSnake() {
  if (snakeGame.active || state.galleryOpen || state.booting) return;

  const line = appendLine(`
    <div class="snake-panel" role="group" aria-label="Snake minigame">
      <div class="snake-hud">
        <span class="snake-title">SNAKE.EXE</span>
        <span class="snake-stats">SCORE <b data-snake-score>000</b> · BEST <b data-snake-best>000</b></span>
        <span class="snake-hint">[SPACE] PAUSE · [ESC] EXIT</span>
      </div>
      <canvas class="snake-board" width="800" height="400" tabindex="0" aria-label="Snake game board. Use arrow keys or W A S D to steer."></canvas>
      <div class="snake-controls">
        <div class="snake-dpad">
          <button type="button" data-snake-dir="up" aria-label="Move up">↑</button>
          <button type="button" data-snake-dir="left" aria-label="Move left">←</button>
          <button type="button" data-snake-dir="down" aria-label="Move down">↓</button>
          <button type="button" data-snake-dir="right" aria-label="Move right">→</button>
        </div>
        <div class="snake-actions">
          <button type="button" data-snake-pause>PAUSE</button>
          <button type="button" data-snake-exit>EXIT</button>
        </div>
      </div>
    </div>
  `);

  snakeGame.active = true;
  snakeGame.panel = line;
  snakeGame.canvas = line.querySelector('.snake-board');
  snakeGame.ctx = snakeGame.canvas.getContext('2d');
  snakeGame.scoreEl = line.querySelector('[data-snake-score]');
  snakeGame.bestEl = line.querySelector('[data-snake-best]');
  terminalInput.hidden = true;

  const directions = { up: [0, -1], left: [-1, 0], down: [0, 1], right: [1, 0] };
  snakeGame.canvas.addEventListener('click', () => {
    snakeGame.canvas.focus({ preventScroll: true });
  });
  line.querySelectorAll('[data-snake-dir]').forEach((button) => {
    button.addEventListener('click', () => {
      const direction = directions[button.dataset.snakeDir];
      if (direction) setSnakeDirection(direction[0], direction[1]);
      snakeGame.canvas.focus({ preventScroll: true });
    });
  });
  line.querySelector('[data-snake-pause]').addEventListener('click', () => {
    toggleSnakePause();
    snakeGame.canvas.focus({ preventScroll: true });
  });
  line.querySelector('[data-snake-exit]').addEventListener('click', exitSnake);

  const top = line.getBoundingClientRect().top - output.getBoundingClientRect().top + output.scrollTop;
  requestAnimationFrame(() => {
    output.scrollTop = Math.max(0, top - 8);
  });
  resetSnake();
}

/* --------------------------------------------------------------------------
   Commands
   -------------------------------------------------------------------------- */

function printHelp() {
  const rows = [
    ['help', 'show this command index'],
    ['repos', 'open the project archive'],
    ['seshat', 'advertise the Seshat Archive app'],
    ['snake', 'play a light snake minigame'],
    ['refresh', 're-index public and private repositories'],
    ['about', 'read the operator profile'],
    ['donate', 'crypto donation link'],
    ['whoami', 'print the current user'],
    ['github', 'open github.com/idevslop'],
    ['date', 'print system time'],
    ['ls', 'list the archive root'],
    ['clear', 'clear the terminal'],
    ['reboot', 'replay the boot sequence'],
    ['fx', 'toggle CRT overlay effects'],
  ];

  appendLine('<span class="dim">IDEVSLOP/OS // COMMAND INDEX</span>');
  appendLine('<div class="help-rule">──────────────────────────────────────────</div>');
  appendLine(`<dl class="help-list">${rows.map(([command, description]) => (
    `<dt><button type="button" class="inline-cmd" data-cmd="${command}">${command}</button></dt><dd>${description}</dd>`
  )).join('')}</dl>`);
  appendLine('<span class="dim">TYPE A COMMAND OR CLICK ONE. ARROWS RECALL HISTORY.</span>');
}

function printSeshat() {
  const repo = 'https://github.com/idevslop/seshat-archive';
  const showcase = PROJECT_OVERRIDES['seshat-archive'].showcase;
  const line = appendLine(`
    <div class="terminal-ad">
      <p class="ad-eyebrow">IDEVSLOP APP / 001 · PUBLIC REPOSITORY</p>
      <h2>SESHAT ARCHIVE</h2>
      <p>Download, archive, convert, and play Patreon posts in a native Windows app. Rust + egui, local-first, with embedded mpv playback.</p>
      <p>Every channel folder becomes a searchable library — and new creators or posts can be downloaded into it.</p>
      <p class="ad-links">
        <a href="${repo}" target="_blank" rel="noopener">OPEN THE REPO ↗</a>
        <a href="${repo}/releases/latest" target="_blank" rel="noopener">LATEST RELEASE ↗</a>
        <a href="https://zaps.bio/support/xSx1dS" target="_blank" rel="noopener">SUPPORT THE PROJECT</a>
      </p>
      <figure class="ad-figure">
        <figcaption><span>SESHAT ARCHIVE / PREVIEW</span><a href="${showcase.href}" target="_blank" rel="noopener">OPEN MP4 ↗</a></figcaption>
        <video controls playsinline preload="none" poster="${showcase.poster}">
          <source src="${showcase.video}" type="video/mp4">
          <a href="${showcase.video}">Watch the preview</a>.
        </video>
      </figure>
    </div>
  `);

  const top = line.getBoundingClientRect().top - output.getBoundingClientRect().top + output.scrollTop;
  requestAnimationFrame(() => {
    output.scrollTop = Math.max(0, top - 8);
  });
}

function printAbout() {
  appendLine(`
    <div class="about-block about-profile">
      <a class="about-avatar-link" href="${CONFIG.github}" target="_blank" rel="noopener" aria-label="Open idevslop on GitHub">
        <img class="about-avatar" src="${CONFIG.github}.png?size=200" alt="idevslop GitHub profile picture" width="84" height="84" loading="lazy" decoding="async" referrerpolicy="no-referrer">
      </a>
      <div class="about-copy">
        <p><strong>IDEVSLOP</strong> — independent software for niche interests.</p>
        <p>One person. Native tools. No unnecessary layers.</p>
        <p>I build the tools I want to use, then share them in case they are useful to you too.</p>
        <p class="about-handle"><span class="dim">GITHUB</span> <a class="inline-link" href="${CONFIG.github}" target="_blank" rel="noopener">github.com/idevslop ↗</a></p>
        <p class="about-handle"><span class="dim">SUPPORT</span> <a class="inline-link" href="https://zaps.bio/support/xSx1dS" target="_blank" rel="noopener">crypto tips</a></p>
        <p><span class="dim">TYPE</span> <button type="button" class="inline-cmd" data-cmd="repos">repos</button> <span class="dim">TO OPEN THE ARCHIVE.</span></p>
      </div>
    </div>
  `);
}

function printSupport() {
  const url = 'https://zaps.bio/support/xSx1dS';
  appendLine(`
    <div class="about-block">
      <p><strong>SUPPORT.TXT</strong></p>
      <p>If anything here has been useful, crypto tips are welcome. No account, no subscription.</p>
      <p><span class="dim">CRYPTO</span> <a class="inline-link" href="${url}" target="_blank" rel="noopener">zaps.bio/support/xSx1dS</a></p>
      <p class="dim">TYPE SESHAT TO SEE THE APP. TYPE REPOS TO BROWSE THE ARCHIVE.</p>
    </div>
  `);
}

function printReadme() {
  appendLine(`<div class="about-block"><p><strong>README.TXT</strong></p><p>IDEVSLOP/OS is the personal terminal of idevslop.</p><p>Public repositories are indexed live from GitHub. Private builds are marked. Nothing here is tracked.</p><p><a class="inline-link" href="${CONFIG.github}" target="_blank" rel="noopener">${CONFIG.github}</a></p></div>`);
}function execute(raw, options = {}) {
  const command = raw.trim();
  if (!command) return;

  if (options.echo !== false) appendEcho(command);
  if (state.history[state.history.length - 1] !== command) state.history.push(command);
  state.historyIndex = state.history.length;

  const [name, ...args] = command.split(/\s+/);
  const verb = name.toLowerCase();

  switch (verb) {
    case 'help':
      printHelp();
      break;

    case 'repos':
      openGallery();
      break;

    case 'seshat':
      printSeshat();
      break;

    case 'snake':
      launchSnake();
      break;

    case 'refresh':
      refreshRepos(true, true);
      break;

    case 'about':
      printAbout();
      break;

    case 'donate':
      printSupport();
      break;

    case 'whoami':
      appendLine('idevslop');
      break;

    case 'github':
      appendLine(`OPENING <a class="inline-link" href="${CONFIG.github}" target="_blank" rel="noopener">${CONFIG.github}</a> …`);
      window.open(CONFIG.github, '_blank', 'noopener');
      break;

    case 'contact':
      appendLine(`GITHUB <a class="inline-link" href="${CONFIG.github}" target="_blank" rel="noopener">${CONFIG.github}</a>`);
      break;

    case 'date':
      appendLine(escapeHtml(new Date().toString()));
      break;

    case 'ls':
      appendLine('<span class="dim">ARCHIVE/</span>&nbsp;&nbsp;&nbsp;<span class="dim">PROJECTS/</span>&nbsp;&nbsp;&nbsp;README.TXT&nbsp;&nbsp;&nbsp;.SECRETS');
      break;

    case 'cat':
      if ((args[0] || '').toLowerCase() === 'readme.txt') printReadme();
      else appendLine(`cat: ${escapeHtml(args[0] || '')}: NO SUCH FILE`);
      break;

    case 'clear':
      output.innerHTML = '';
      break;

    case 'reboot':
      startBoot();
      break;

    case 'banner':
      appendBannerBlock();
      break;

    case 'fx':
      toggleFx(true);
      break;

    case 'sudo':
      appendLine('idevslop is not in the sudoers file. This incident will be reported.');
      break;

    case 'exit':
      appendLine('There is no exit. Only the archive.');
      break;

    default:
      appendLine(`command not found: ${escapeHtml(verb)}. Type <button type="button" class="inline-cmd" data-cmd="help">help</button>.`);
  }

  scrollOutput();
}

/* --------------------------------------------------------------------------
   Events
   -------------------------------------------------------------------------- */

function initEvents() {
  fxToggle.addEventListener('click', () => toggleFx(false));
  desktopSync.addEventListener('click', () => refreshRepos(true, false));

  const onLiteChange = (event) => {
    liteMode = event.matches;
    applyFx();
  };
  if (liteQuery.addEventListener) liteQuery.addEventListener('change', onLiteChange);
  else if (liteQuery.addListener) liteQuery.addListener(onLiteChange);

  window.addEventListener('keydown', (event) => {
    if (state.booting) {
      if (['Shift', 'Control', 'Alt', 'Meta'].includes(event.key)) return;
      skipBoot();
      return;
    }

    if (snakeGame.active) {
      const onControl = event.target instanceof Element && event.target.closest('.snake-controls button');
      if (onControl && (event.key === ' ' || event.key === 'Enter')) return;
      handleSnakeKey(event);
      return;
    }

    if (event.key === 'Escape') {
      if (state.windowOpen) {
        closeWindow();
        return;
      }
      if (state.galleryOpen) {
        closeGallery();
        return;
      }
      if (document.activeElement === input && input.value) {
        input.value = '';
        event.preventDefault();
      }
    }
  });

  screen.addEventListener('pointerdown', () => {
    if (state.booting) skipBoot();
  });

  screen.addEventListener('click', (event) => {
    if (!finePointer || state.booting || state.galleryOpen || snakeGame.active) return;
    if (event.target.closest('a, button, input, textarea, select')) return;
    if (window.getSelection().toString()) return;
    input.focus({ preventScroll: true });
  });

  output.addEventListener('click', (event) => {
    const command = event.target.closest('[data-cmd]');
    if (!command) return;
    execute(command.dataset.cmd || '');
    if (!state.galleryOpen && !state.booting && !snakeGame.active && finePointer) {
      input.focus({ preventScroll: true });
    }
  });

  promptForm.addEventListener('submit', (event) => {
    event.preventDefault();
    const value = input.value;
    input.value = '';
    execute(value);
    if (!state.galleryOpen && !state.booting && !snakeGame.active) {
      input.focus({ preventScroll: true });
    }
  });

  input.addEventListener('keydown', (event) => {
    if (event.key === 'ArrowUp') {
      if (!state.history.length) return;
      event.preventDefault();
      state.historyIndex = Math.max(0, state.historyIndex - 1);
      input.value = state.history[state.historyIndex] || '';
      return;
    }

    if (event.key === 'ArrowDown') {
      if (!state.history.length) return;
      event.preventDefault();
      state.historyIndex = Math.min(state.history.length, state.historyIndex + 1);
      input.value = state.history[state.historyIndex] || '';
      return;
    }

    if (event.key === 'Tab') {
      event.preventDefault();
      const value = input.value.trim();
      if (!value || value.includes(' ')) return;
      const matches = COMMANDS.filter((command) => command.startsWith(value));
      if (matches.length === 1) {
        input.value = `${matches[0]} `;
      } else if (matches.length > 1) {
        appendLine(`<span class="dim">${matches.join('  ')}</span>`);
      }
      return;
    }

    if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'l') {
      event.preventDefault();
      output.innerHTML = '';
    }
  });

  taskClose.addEventListener('click', closeGallery);
  desktopClose.addEventListener('click', closeGallery);

  objectGrid.addEventListener('click', (event) => {
    const card = event.target.closest('.object');
    if (!card) return;
    const index = Number(card.dataset.index);
    const project = state.projects[index];
    if (!project) return;
    if (project.external) {
      window.open(project.url, '_blank', 'noopener');
      return;
    }
    openWindow(index);
  });

  objectGrid.addEventListener('focusin', (event) => {
    const card = event.target.closest('.object');
    if (card) state.selectedIndex = Number(card.dataset.index);
  });

  objectGrid.addEventListener('keydown', (event) => {
    if (!['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].includes(event.key)) return;
    const cards = $$('.object', objectGrid);
    const current = document.activeElement.closest('.object');
    if (!current || !cards.length) return;
    event.preventDefault();

    const index = cards.indexOf(current);
    const columnCount = Math.max(1, getComputedStyle(objectGrid).gridTemplateColumns.split(' ').filter(Boolean).length);
    let next = index;

    if (event.key === 'ArrowLeft') next = Math.max(0, index - 1);
    if (event.key === 'ArrowRight') next = Math.min(cards.length - 1, index + 1);
    if (event.key === 'ArrowUp') next = Math.max(0, index - columnCount);
    if (event.key === 'ArrowDown') next = Math.min(cards.length - 1, index + columnCount);

    if (cards[next]) cards[next].focus();
  });

  windowClose.addEventListener('click', closeWindow);
  windowScrim.addEventListener('click', closeWindow);

  window.addEventListener('hashchange', () => {
    if (!state.booted) return;

    const deepLink = parseDeepLink();
    if (!deepLink) {
      if (state.galleryOpen) closeGallery();
      return;
    }

    if (!state.galleryOpen) openGallery();
    if (deepLink.slug) openWindowBySlug(deepLink.slug);
    else if (state.windowOpen) closeWindow();
  });

  objectWindow.addEventListener('keydown', (event) => {
    if (event.key !== 'Tab') return;
    const focusable = [windowClose, windowLink, windowRelease].filter((element) => (
      element
      && !element.hidden
      && element.getAttribute('aria-disabled') !== 'true'
      && element.getClientRects().length
    ));
    if (!focusable.length) return;
    const first = focusable[0];
    const last = focusable[focusable.length - 1];
    if (event.shiftKey && document.activeElement === first) {
      event.preventDefault();
      last.focus();
    } else if (!event.shiftKey && document.activeElement === last) {
      event.preventDefault();
      first.focus();
    }
  });
}

/* --------------------------------------------------------------------------
   Init
   -------------------------------------------------------------------------- */

function init() {
  applyFx();
  tickClock();
  setInterval(tickClock, 1000);

  state.projects = buildProjects([]);
  renderGallery();
  initEvents();
  startBoot();
  startFetch();
  setInterval(() => {
    if (!document.hidden) refreshRepos(false);
  }, CONFIG.cacheMs);
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden) refreshRepos(false);
  });
}

init();
