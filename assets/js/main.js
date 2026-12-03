/* ==========================================================================
   idevslop — portfolio behaviour
   Vanilla JS. No dependencies, no build step, no trackers.
   ========================================================================== */

'use strict';

const SITE = {
  user: 'idevslop',
  profileRepo: 'idevslop',   // the profile README repo, not a project
  pinned: [],                // e.g. ['seshat', 'the-yard'] — pinned first, in order
  exclude: [],               // extra repo names to hide from the grid
  cacheKey: 'idevslop:repos:v1',
  cacheMs: 15 * 60 * 1000,   // revalidate live data after 15 minutes
};

const $ = (sel, scope = document) => scope.querySelector(sel);
const $$ = (sel, scope = document) => Array.from(scope.querySelectorAll(sel));
const root = document.documentElement;
const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

const esc = (value) =>
  String(value).replace(/[&<>"']/g, (ch) => (
    { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]
  ));

const ICON_STAR =
  '<svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><path d="m12 3 2.8 5.7 6.2.9-4.5 4.4 1.1 6.2L12 17.3 6.4 20.2l1.1-6.2L3 9.6l6.2-.9Z"/></svg>';
const ICON_FORK =
  '<svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="18" r="3"/><circle cx="6" cy="6" r="3"/><circle cx="18" cy="6" r="3"/><path d="M6 9v2a2 2 0 0 0 2 2h8a2 2 0 0 0 2-2V9"/></svg>';
const ICON_ARROW =
  '<svg class="repo-arrow" viewBox="0 0 24 24" aria-hidden="true"><path d="M7 17 17 7M8 7h9v9" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/></svg>';

const state = {
  all: [],
  repos: [],
  activeLang: 'all',
  query: '',
  loaded: false,
};

/* --------------------------------------------------------------------------
   Theme
   -------------------------------------------------------------------------- */

function syncTheme() {
  const isLight = root.dataset.theme === 'light';
  const toggle = $('#theme-toggle');
  if (toggle) {
    toggle.setAttribute('aria-pressed', String(isLight));
    toggle.setAttribute('aria-label', isLight ? 'Switch to dark theme' : 'Switch to light theme');
  }
  const meta = $('meta[name="theme-color"]');
  if (meta) meta.setAttribute('content', isLight ? '#f4f3ef' : '#080808');
}

function initTheme() {
  const toggle = $('#theme-toggle');
  if (!toggle) return;

  toggle.addEventListener('click', () => {
    const next = root.dataset.theme === 'light' ? 'dark' : 'light';
    root.dataset.theme = next;
    try {
      localStorage.setItem('idevslop-theme', next);
    } catch (error) {
      /* private mode — theme just won't persist */
    }
    syncTheme();
  });

  syncTheme();
}

/* --------------------------------------------------------------------------
   Small helpers
   -------------------------------------------------------------------------- */

function plural(count, singular, pluralForm = `${singular}s`) {
  return count === 1 ? singular : pluralForm;
}

function timeAgo(iso) {
  if (!iso) return '—';
  const then = new Date(iso).getTime();
  if (Number.isNaN(then)) return '—';

  const seconds = Math.max(0, Math.floor((Date.now() - then) / 1000));
  if (seconds < 60) return 'just now';

  const minutes = Math.floor(seconds / 60);
  if (minutes < 60) return `${minutes}m ago`;

  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}h ago`;

  const days = Math.floor(hours / 24);
  if (days < 7) return `${days}d ago`;

  const weeks = Math.floor(days / 7);
  if (weeks < 5) return `${weeks}w ago`;

  const months = Math.floor(days / 30);
  if (months < 12) return `${months}mo ago`;

  return `${Math.floor(days / 365)}y ago`;
}

function clockTime(timestamp) {
  const date = new Date(timestamp);
  return `${String(date.getHours()).padStart(2, '0')}:${String(date.getMinutes()).padStart(2, '0')}`;
}

function hashString(text) {
  let hash = 0;
  for (let i = 0; i < text.length; i += 1) {
    hash = ((hash << 5) - hash + text.charCodeAt(i)) | 0;
  }
  return Math.abs(hash);
}

function countUp(el, target) {
  if (reduceMotion) {
    el.textContent = String(target);
    return;
  }

  const duration = 700;
  const start = performance.now();
  const from = 0;

  function frame(now) {
    const progress = Math.min(1, (now - start) / duration);
    const eased = 1 - Math.pow(1 - progress, 3);
    el.textContent = String(Math.round(from + (target - from) * eased));
    if (progress < 1) requestAnimationFrame(frame);
  }

  requestAnimationFrame(frame);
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
    stargazers_count: repo.stargazers_count,
    forks_count: repo.forks_count,
    pushed_at: repo.pushed_at,
    topics: Array.isArray(repo.topics) ? repo.topics.slice(0, 6) : [],
    fork: Boolean(repo.fork),
    archived: Boolean(repo.archived),
    homepage: repo.homepage || '',
  };
}

function readCache() {
  try {
    const raw = localStorage.getItem(SITE.cacheKey);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (!parsed || !Array.isArray(parsed.repos) || !parsed.repos.length) return null;
    return {
      repos: parsed.repos,
      at: parsed.at || 0,
      stale: Date.now() - (parsed.at || 0) > SITE.cacheMs,
    };
  } catch (error) {
    return null;
  }
}

function writeCache(repos) {
  try {
    localStorage.setItem(SITE.cacheKey, JSON.stringify({ at: Date.now(), repos: repos.map(slimRepo) }));
  } catch (error) {
    /* storage full or blocked — no big deal */
  }
}

async function fetchRepos() {
  const url = `https://api.github.com/users/${encodeURIComponent(SITE.user)}/repos?per_page=100&sort=pushed&direction=desc`;
  const response = await fetch(url, {
    headers: { Accept: 'application/vnd.github+json' },
    cache: 'no-store',
  });

  if (!response.ok) {
    throw new Error(`GitHub API responded ${response.status}`);
  }

  const data = await response.json();
  if (!Array.isArray(data)) throw new Error('Unexpected GitHub response');
  return data.map(slimRepo);
}

function isProject(repo) {
  return !repo.fork && repo.name !== SITE.profileRepo && !SITE.exclude.includes(repo.name);
}

function sortRepos(repos) {
  return [...repos].sort((a, b) => {
    const aPinned = SITE.pinned.indexOf(a.name);
    const bPinned = SITE.pinned.indexOf(b.name);

    if (aPinned !== -1 || bPinned !== -1) {
      if (aPinned === -1) return 1;
      if (bPinned === -1) return -1;
      return aPinned - bPinned;
    }

    return new Date(b.pushed_at) - new Date(a.pushed_at);
  });
}

/* --------------------------------------------------------------------------
   Stats
   -------------------------------------------------------------------------- */

function updateStats(all, at, source) {
  const publicRepos = all.length;
  const stars = all.reduce((sum, repo) => sum + (repo.stargazers_count || 0), 0);
  const languages = [...new Set(all.map((repo) => repo.language).filter(Boolean))];
  const latest = all.reduce((newest, repo) => (
    !newest || new Date(repo.pushed_at) > new Date(newest) ? repo.pushed_at : newest
  ), null);

  const counts = new Map();
  all.forEach((repo) => {
    if (repo.language) counts.set(repo.language, (counts.get(repo.language) || 0) + 1);
  });
  const stack = [...counts.entries()]
    .sort((a, b) => b[1] - a[1])
    .slice(0, 3)
    .map(([name]) => name.toUpperCase())
    .join(' · ');

  const animate = !state.loaded;

  const setNumber = (key, value) => {
    const el = $(`[data-stat="${key}"]`);
    if (!el) return;
    if (animate) countUp(el, value);
    else el.textContent = String(value);
  };

  setNumber('repos', publicRepos);
  setNumber('stars', stars);
  setNumber('languages', languages.length);

  const ship = $('[data-stat="ship"]');
  if (ship) ship.textContent = latest ? timeAgo(latest) : '—';

  const stackEl = $('[data-stat="stack"]');
  if (stackEl) stackEl.textContent = stack || '—';

  const status = $('[data-stat="status"]');
  if (status) {
    status.textContent = source === 'offline'
      ? `OFFLINE · ${clockTime(at)}`
      : `${source === 'cache' ? 'CACHED' : 'SYNCED'} ${clockTime(at)}`;
  }
}

function updateSync(all, at, source) {
  const el = $('#work-sync');
  if (!el) return;

  const projects = all.filter(isProject).length;
  const label = `${projects} ${plural(projects, 'public project', 'public projects')}`;

  if (source === 'offline') {
    el.textContent = `OFFLINE · CACHED ${timeAgo(at)}`;
  } else {
    el.textContent = `${source === 'cache' ? 'CACHED' : 'SYNCED'} ${clockTime(at)} · ${label}`;
  }
}

/* --------------------------------------------------------------------------
   Repo filtering + rendering
   -------------------------------------------------------------------------- */

function buildFilters() {
  const wrap = $('#lang-filters');
  if (!wrap) return;

  const counts = new Map();
  state.repos.forEach((repo) => {
    const lang = repo.language || 'Other';
    counts.set(lang, (counts.get(lang) || 0) + 1);
  });

  const languages = [...counts.entries()].sort((a, b) => b[1] - a[1]).slice(0, 6);
  const visible = new Set(languages.map(([lang]) => lang));
  if (state.activeLang !== 'all' && !visible.has(state.activeLang)) {
    state.activeLang = 'all';
  }

  const items = [['all', 'All', state.repos.length], ...languages.map(([lang, count]) => [lang, lang, count])];

  wrap.innerHTML = items.map(([value, label, count]) => `
    <button class="filter" type="button" data-lang="${esc(value)}"
      aria-pressed="${value === state.activeLang}">
      ${esc(label)}<span class="count">${count}</span>
    </button>
  `).join('');
}

function updateControls() {
  const controls = $('#controls');
  const results = $('#results-meta');
  if (controls) controls.hidden = state.repos.length === 0;
  if (results && state.repos.length === 0) results.textContent = '';
}

function renderGrid() {
  const grid = $('#repo-grid');
  const empty = $('#empty-state');
  const noResults = $('#no-results');
  const results = $('#results-meta');
  if (!grid) return;

  const query = state.query.trim().toLowerCase();
  const filtered = state.repos.filter((repo) => {
    const language = repo.language || 'Other';
    if (state.activeLang !== 'all' && language !== state.activeLang) return false;
    if (!query) return true;

    const haystack = [repo.name, repo.description || '', ...(repo.topics || [])].join(' ').toLowerCase();
    return haystack.includes(query);
  });

  const hasRepos = state.repos.length > 0;
  const isFiltering = Boolean(query) || state.activeLang !== 'all';

  grid.hidden = filtered.length === 0;
  grid.setAttribute('aria-busy', 'false');
  if (empty) empty.hidden = hasRepos;
  if (noResults) noResults.hidden = !hasRepos || filtered.length > 0 || !isFiltering;

  if (results) {
    if (!hasRepos) {
      results.textContent = '';
    } else if (filtered.length === state.repos.length) {
      results.textContent = `${state.repos.length} ${plural(state.repos.length, 'repository', 'repositories')}`;
    } else {
      results.textContent = `${filtered.length} of ${state.repos.length} repositories`;
    }
  }

  if (!filtered.length) {
    grid.innerHTML = '';
    return;
  }

  const cards = filtered.map(repoCard);
  if (!isFiltering && filtered.length > 0 && filtered.length < 3) {
    cards.push(ghostCard(3 - filtered.length));
  }
  grid.innerHTML = cards.join('');
}

function ghostCard(span) {
  return `
    <a class="repo-ghost" href="https://github.com/idevslop?tab=repositories" target="_blank" rel="noopener"
       style="grid-column: span ${span}">
      <svg class="repo-ghost-star" viewBox="0 0 24 24" aria-hidden="true">
        <path d="M12 2.5 13.9 10.1 21.5 12 13.9 13.9 12 21.5 10.1 13.9 2.5 12 10.1 10.1Z" fill="currentColor"/>
      </svg>
      <span class="repo-ghost-kicker">MORE IN THE WORKSHOP</span>
      <span class="repo-ghost-title">New builds land here as they ship.</span>
      <span class="repo-ghost-link">
        Follow on GitHub
        <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 17 17 7M8 7h9v9" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/></svg>
      </span>
    </a>
  `;
}

function repoCard(repo, index) {
  const language = repo.language || 'Other';
  const dotOpacity = (0.35 + (hashString(language) % 55) / 100).toFixed(2);
  const topics = (repo.topics || []).slice(0, 3)
    .map((topic) => `<span class="topic">#${esc(topic)}</span>`)
    .join('');
  const updated = timeAgo(repo.pushed_at);
  const updatedTitle = repo.pushed_at ? `Last push ${new Date(repo.pushed_at).toDateString()}` : '';

  return `
    <article class="repo-card" style="animation-delay:${Math.min(index, 9) * 35}ms">
      <div class="repo-top">
        <span class="repo-lang"><i style="--dot-opacity:${dotOpacity}"></i>${esc(language)}</span>
        <span class="repo-index">${String(index + 1).padStart(3, '0')}</span>
      </div>
      <h3><a href="${esc(repo.html_url)}" target="_blank" rel="noopener">${esc(repo.name)}</a></h3>
      <p class="repo-desc">${esc(repo.description || 'No description yet.')}</p>
      ${topics ? `<div class="repo-topics">${topics}</div>` : ''}
      <div class="repo-meta">
        <span title="${repo.stargazers_count} stars">${ICON_STAR}${repo.stargazers_count}</span>
        <span title="${repo.forks_count} forks">${ICON_FORK}${repo.forks_count}</span>
        <span title="${esc(updatedTitle)}">${updated}</span>
        ${ICON_ARROW}
      </div>
    </article>
  `;
}

function applyRepos(all, at, source) {
  state.all = all;
  state.repos = sortRepos(all.filter(isProject));

  updateStats(all, at, source);
  updateSync(all, at, source);
  buildFilters();
  updateControls();

  const grid = $('#repo-grid');
  if (grid) grid.removeAttribute('aria-busy');

  const error = $('#error-state');
  if (error) error.hidden = true;

  renderGrid();
  state.loaded = true;
}

/* --------------------------------------------------------------------------
   Loading / errors
   -------------------------------------------------------------------------- */

function showSkeletons() {
  const grid = $('#repo-grid');
  const empty = $('#empty-state');
  const noResults = $('#no-results');
  const error = $('#error-state');
  const results = $('#results-meta');

  if (!grid) return;

  if (empty) empty.hidden = true;
  if (noResults) noResults.hidden = true;
  if (error) error.hidden = true;
  if (results) results.textContent = '';

  grid.hidden = false;
  grid.setAttribute('aria-busy', 'true');
  grid.innerHTML = `
    <article class="repo-card skeleton" aria-hidden="true"><span class="sk sk-a"></span><span class="sk sk-b"></span><span class="sk sk-c"></span><span class="sk sk-d"></span></article>
    <article class="repo-card skeleton" aria-hidden="true"><span class="sk sk-a"></span><span class="sk sk-b"></span><span class="sk sk-c"></span><span class="sk sk-d"></span></article>
    <article class="repo-card skeleton" aria-hidden="true"><span class="sk sk-a"></span><span class="sk sk-b"></span><span class="sk sk-c"></span><span class="sk sk-d"></span></article>
  `;

  const controls = $('#controls');
  if (controls) controls.hidden = true;
}

function showError() {
  const grid = $('#repo-grid');
  const empty = $('#empty-state');
  const noResults = $('#no-results');
  const error = $('#error-state');
  const results = $('#results-meta');
  const sync = $('#work-sync');
  const status = $('[data-stat="status"]');

  if (grid) {
    grid.hidden = true;
    grid.innerHTML = '';
    grid.setAttribute('aria-busy', 'false');
  }
  if (empty) empty.hidden = true;
  if (noResults) noResults.hidden = true;
  if (error) error.hidden = false;
  if (results) results.textContent = '';
  if (sync) sync.textContent = 'OFFLINE · GITHUB UNREACHABLE';
  if (status) status.textContent = 'OFFLINE';
}

async function load({ force = false } = {}) {
  const cached = readCache();

  if (cached) {
    applyRepos(cached.repos, cached.at, force ? 'live' : 'cache');
    if (!cached.stale && !force) return;
  } else {
    showSkeletons();
  }

  try {
    const repos = await fetchRepos();
    writeCache(repos);
    applyRepos(repos, Date.now(), 'live');
  } catch (error) {
    if (cached) {
      updateStats(cached.repos, cached.at, 'offline');
      updateSync(cached.repos, cached.at, 'offline');
      renderGrid();
    } else {
      showError();
    }
  }
}

/* --------------------------------------------------------------------------
   Controls
   -------------------------------------------------------------------------- */

function initControls() {
  const search = $('#repo-search');
  const filters = $('#lang-filters');
  const clear = $('#clear-filters');
  const retry = $('#retry');

  if (search) {
    search.addEventListener('input', () => {
      state.query = search.value;
      renderGrid();
    });

    search.addEventListener('keydown', (event) => {
      if (event.key === 'Escape') {
        search.value = '';
        state.query = '';
        renderGrid();
        search.blur();
      }
    });

    document.addEventListener('keydown', (event) => {
      const target = event.target;
      const typing = target instanceof HTMLElement && (
        target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.isContentEditable
      );
      if (event.key === '/' && !typing) {
        event.preventDefault();
        search.focus();
      }
    });
  }

  if (filters) {
    filters.addEventListener('click', (event) => {
      const button = event.target.closest('.filter');
      if (!button) return;
      state.activeLang = button.dataset.lang || 'all';
      $$('.filter', filters).forEach((chip) => {
        chip.setAttribute('aria-pressed', String(chip === button));
      });
      renderGrid();
    });
  }

  if (clear) {
    clear.addEventListener('click', () => {
      state.query = '';
      state.activeLang = 'all';
      if (search) search.value = '';
      buildFilters();
      renderGrid();
      if (search) search.focus();
    });
  }

  if (retry) {
    retry.addEventListener('click', () => {
      load({ force: true });
    });
  }
}

/* --------------------------------------------------------------------------
   Lightbox, reveal, chrome
   -------------------------------------------------------------------------- */

function initLightbox() {
  const dialog = $('#lightbox');
  const open = $('#shot-open');
  const close = $('#shot-close');

  if (!dialog || !open || typeof dialog.showModal !== 'function') return;

  open.addEventListener('click', () => dialog.showModal());
  if (close) close.addEventListener('click', () => dialog.close());

  dialog.addEventListener('click', (event) => {
    if (event.target === dialog) dialog.close();
  });
}

function initReveal() {
  root.classList.add('js');
  const elements = $$('.reveal');

  if (!('IntersectionObserver' in window) || reduceMotion) {
    elements.forEach((el) => el.classList.add('is-in'));
    return;
  }

  const observer = new IntersectionObserver((entries) => {
    entries.forEach((entry) => {
      if (!entry.isIntersecting) return;
      entry.target.classList.add('is-in');
      observer.unobserve(entry.target);
    });
  }, { rootMargin: '0px 0px -8% 0px', threshold: 0.08 });

  elements.forEach((el) => observer.observe(el));
}

function initChrome() {
  const year = $('#year');
  if (year) year.textContent = String(new Date().getFullYear());

  const header = $('.site-header');
  if (header) {
    const onScroll = () => header.classList.toggle('is-scrolled', window.scrollY > 8);
    window.addEventListener('scroll', onScroll, { passive: true });
    onScroll();
  }
}

/* --------------------------------------------------------------------------
   Boot
   -------------------------------------------------------------------------- */

initTheme();
initChrome();
initReveal();
initControls();
initLightbox();
load();
