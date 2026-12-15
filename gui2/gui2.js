'use strict';

const REGS = [
  { id: 'OW', name: 'Omgevingswet', category: 'laws', file: 'app/data/graph/ow_legal_graph.json' },
  { id: 'IWO', name: 'Invoeringswet Omgevingswet', category: 'laws', file: 'app/data/graph/iwo_legal_graph.json' },
  { id: 'BAL', name: 'Besluit activiteiten leefomgeving', category: 'amvbs', file: 'app/data/graph/bal_legal_graph.json' },
  { id: 'BBL', name: 'Besluit bouwwerken leefomgeving', category: 'amvbs', file: 'app/data/graph/bbl_legal_graph.json' },
  { id: 'BKL', name: 'Besluit kwaliteit leefomgeving', category: 'amvbs', file: 'app/data/graph/bkl_legal_graph.json' },
  { id: 'OB', name: 'Omgevingsbesluit', category: 'amvbs', file: 'app/data/graph/ob_legal_graph.json' },
  { id: 'IBO', name: 'Invoeringsbesluit Omgevingswet', category: 'amvbs', file: 'app/data/graph/ibo_legal_graph.json' },
  { id: 'BBK', name: 'Besluit bodemkwaliteit', category: 'amvbs', file: 'app/data/graph/bbk_legal_graph.json' },
  { id: 'OR', name: 'Omgevingsregeling', category: 'regulations', file: 'app/data/graph/or_legal_graph.json' },
  { id: 'IRO', name: 'Invoeringsregeling Omgevingswet', category: 'regulations', file: 'app/data/graph/iro_legal_graph.json' },
  { id: 'RBK', name: 'Regeling bodemkwaliteit 2022', category: 'regulations', file: 'app/data/graph/rbk_legal_graph.json' },
  { id: 'RBRG', name: 'Regeling beoordeling reinigbaarheid grond', category: 'regulations', file: 'app/data/graph/rbrg_legal_graph.json' }
];

const FAVORITES_KEY = 'owz_gui2_favorites';
const HISTORY_KEY = 'owz_gui2_history';
const ALL_REGULATIONS = 'ALLE';
const COLLECTION_CONFIRM_THRESHOLD = 50;
const LEVELS = [
  { id: 'chapter', singular: 'hoofdstuk', plural: 'hoofdstukken', types: ['chapter'] },
  { id: 'section', singular: 'afdeling', plural: 'afdelingen', types: ['section'] },
  { id: 'paragraph', singular: 'paragraaf', plural: 'paragrafen', types: ['paragraph', 'subparagraph'] },
  { id: 'article', singular: 'artikel', plural: 'artikelen', types: ['article'] }
];
const $ = id => document.getElementById(id);
const esc = value => String(value ?? '').replace(/[&<>"']/g, char => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[char]);
const state = { graphs: new Map(), homeSearch: { query: '', results: [] }, pendingCollection: null };

function read(key) {
  try {
    const value = JSON.parse(localStorage.getItem(key) || '[]');
    return Array.isArray(value) ? value : [];
  } catch (_) {
    return [];
  }
}
function favorites() { return read(FAVORITES_KEY); }
function searches() { return read(HISTORY_KEY); }
function regulationName(id) { return REGS.find(regulation => regulation.id === id)?.name || id; }
function type(item) { return String(item?.type || '').toLowerCase(); }
function number(item) { return String(item?.number_display || item?.number || '').trim(); }
function searchText(item) { return String(item?.search_text_exact || (number(item) + ' ' + (item?.title || '') + ' ' + (item?.text || ''))).toLocaleLowerCase('nl-NL'); }
function appUrl(regulation, node = '', query = '', level = '') {
  const params = new URLSearchParams({ regeling: regulation });
  if (node) params.set('node', node);
  if (query) params.set('zoek', query);
  if (level) params.set('niveau', level);
  return 'app/index.html?' + params.toString();
}
function announce(message) { $('status').textContent = message; }
function levelDefinition(id) { return LEVELS.find(level => level.id === id) || null; }
function hasLevel(node, level) { return level.types.includes(type(node)); }
function matchingNodes(regulation, level, query = '') {
  const regulationId = typeof regulation === 'string' ? regulation : regulation?.id;
  const terms = String(query || '').trim().toLocaleLowerCase('nl-NL').split(/\s+/).filter(Boolean);
  return (state.graphs.get(regulationId)?.nodes || [])
    .filter(node => hasLevel(node, level))
    .filter(node => terms.every(term => searchText(node).includes(term)));
}
function nodeCountLabel(count, level) { return count + ' ' + (count === 1 ? level.singular : level.plural); }
function sortNodes(nodes) {
  return [...nodes].sort((left, right) => number(left).localeCompare(number(right), 'nl', { numeric: true, sensitivity: 'base' }) || String(left.title || '').localeCompare(String(right.title || ''), 'nl'));
}

function levelButtons(regulation) {
  const query = state.homeSearch.query;
  const buttons = LEVELS.map(level => {
    const count = matchingNodes(regulation, level, query).length;
    if (!count) return '';
    return '<button class="regulationLevel" type="button" data-regulation-level="' + esc(regulation.id) + '" data-level="' + esc(level.id) + '" data-count="' + count + '">' + esc(nodeCountLabel(count, level)) + '</button>';
  }).filter(Boolean).join('');
  return buttons || '<p class="regulationLoading">Geen treffers.</p>';
}
function regulationTile(regulation) {
  const loaded = state.graphs.has(regulation.id);
  return '<article class="regulationTile" data-regulation-card="' + esc(regulation.id) + '">' +
    '<button class="regulationTitle" type="button" data-open-regulation="' + esc(regulation.id) + '"' + (loaded ? '' : ' disabled') + '>' + esc(regulation.name) + '</button>' +
    '<div class="regulationLevels">' + (loaded ? levelButtons(regulation) : '<p class="regulationLoading">Regeling laden…</p>') + '</div>' +
    '</article>';
}
function renderTiles() {
  for (const category of ['laws', 'amvbs', 'regulations']) {
    $('regulationTiles-' + category).innerHTML = REGS.filter(regulation => regulation.category === category).map(regulationTile).join('');
  }
}
function renderSaved() {
  const recent = searches().slice(0, 6);
  const saved = favorites().slice(0, 6);
  $('homeRecentList').innerHTML = recent.length
    ? recent.map((item, index) => '<button class="homeSavedItem" type="button" data-recent="' + index + '"><span>' + esc(item.query || '') + '</span><small>' + esc(item.reg === ALL_REGULATIONS ? 'Alle regelingen' : regulationName(item.reg)) + '</small></button>').join('')
    : '<p class="homeSavedEmpty">Nog geen zoekopdrachten.</p>';
  $('homeFavoritesList').innerHTML = saved.length
    ? saved.map((item, index) => '<button class="homeSavedItem" type="button" data-favorite="' + index + '"><span>' + esc(item.label || '') + '</span><small>' + esc(regulationName(item.reg)) + '</small></button>').join('')
    : '<p class="homeSavedEmpty">Nog geen favorieten.</p>';
}
function updateSearchButton() {
  $('homeSearchButton').disabled = state.graphs.size !== REGS.length || $('homeSearchInput').value.trim().length < 2;
}
function renderSearchSummary() {
  const query = state.homeSearch.query;
  const count = state.homeSearch.results.length;
  $('homeSearchSummary').textContent = query
    ? (count ? count + (count === 1 ? ' treffer verdeeld' : ' treffers verdeeld') + ' over de regelingen.' : 'Geen treffers voor “' + query + '”.')
    : '';
}
function runSearch(query, record = true) {
  const clean = String(query || '').trim();
  if (clean.length < 2 || state.graphs.size !== REGS.length) return;
  const terms = clean.toLocaleLowerCase('nl-NL').split(/\s+/).filter(Boolean);
  const results = REGS.flatMap(regulation => (state.graphs.get(regulation.id)?.nodes || [])
    .filter(node => LEVELS.some(level => hasLevel(node, level)))
    .filter(node => terms.every(term => searchText(node).includes(term)))
    .map(node => ({ regulation: regulation.id, node })));
  state.homeSearch = { query: clean, results };
  if (record) {
    const history = searches().filter(item => item.query !== clean || item.reg !== ALL_REGULATIONS);
    history.unshift({ query: clean, reg: ALL_REGULATIONS });
    localStorage.setItem(HISTORY_KEY, JSON.stringify(history.slice(0, 10)));
  }
  renderTiles();
  renderSearchSummary();
  renderSaved();
  announce(results.length + ' treffers gevonden in alle regelingen.');
}
function openCollection(regulation, levelId) {
  const level = levelDefinition(levelId);
  if (!level) return;
  const query = state.homeSearch.query;
  const count = matchingNodes(regulation, level, query).length;
  if (!count) return;
  const route = () => { location.href = appUrl(regulation, '', query, level.id); };
  if ((level.id === 'paragraph' || level.id === 'article') && count > COLLECTION_CONFIRM_THRESHOLD) {
    state.pendingCollection = route;
    $('homeCollectionConfirmText').textContent = 'Alle ' + nodeCountLabel(count, level) + (query ? ' voor “' + query + '”' : '') + ' tonen?';
    $('homeCollectionConfirm').returnValue = '';
    $('homeCollectionConfirm').showModal();
    $('homeCollectionConfirmYes').focus();
    return;
  }
  route();
}
async function loadGraph(regulation) {
  const response = await fetch(regulation.file, { cache: 'no-store' });
  if (!response.ok) throw new Error(regulation.name + ' kon niet worden geladen.');
  const graph = await response.json();
  graph.nodes = sortNodes(graph.nodes || []);
  state.graphs.set(regulation.id, graph);
}
function openSavedSearch(index) {
  const item = searches()[index];
  if (!item) return;
  if (item.reg === ALL_REGULATIONS) {
    $('homeSearchInput').value = item.query || '';
    updateSearchButton();
    runSearch(item.query, false);
    return;
  }
  location.href = appUrl(item.reg, '', item.query || '');
}
function openFavorite(index) {
  const item = favorites()[index];
  if (item?.reg && item?.nodeId) location.href = appUrl(item.reg, item.nodeId);
}
function setupEvents() {
  document.querySelector('.regulationGroups').addEventListener('click', event => {
    const title = event.target.closest('[data-open-regulation]');
    if (title) {
      location.href = appUrl(title.dataset.openRegulation);
      return;
    }
    const button = event.target.closest('[data-regulation-level]');
    if (button) openCollection(button.dataset.regulationLevel, button.dataset.level);
  });
  const toggleSavedPanel = (buttonId, panelId, otherButtonId, otherPanelId) => {
    const button = $(buttonId);
    const panel = $(panelId);
    button.addEventListener('click', () => {
      const open = panel.hidden;
      panel.hidden = !open;
      button.setAttribute('aria-expanded', String(open));
      $(otherPanelId).hidden = true;
      $(otherButtonId).setAttribute('aria-expanded', 'false');
    });
  };
  toggleSavedPanel('homeRecentToggle', 'homeRecentPanel', 'homeFavoritesToggle', 'homeFavoritesPanel');
  toggleSavedPanel('homeFavoritesToggle', 'homeFavoritesPanel', 'homeRecentToggle', 'homeRecentPanel');
  document.addEventListener('click', event => {
    if (event.target.closest('.homeSaved')) return;
    $('homeRecentPanel').hidden = true;
    $('homeFavoritesPanel').hidden = true;
    $('homeRecentToggle').setAttribute('aria-expanded', 'false');
    $('homeFavoritesToggle').setAttribute('aria-expanded', 'false');
  });
  $('homeCollectionConfirm').addEventListener('close', () => {
    const route = state.pendingCollection;
    state.pendingCollection = null;
    if ($('homeCollectionConfirm').returnValue === 'yes' && route) route();
  });
  $('homeSearchInput').addEventListener('input', updateSearchButton);
  $('homeSearchInput').addEventListener('keydown', event => {
    if (event.key === 'Enter') {
      event.preventDefault();
      runSearch($('homeSearchInput').value);
    }
  });
  $('homeSearchButton').addEventListener('click', () => runSearch($('homeSearchInput').value));
  $('homeRecentList').addEventListener('click', event => {
    const item = event.target.closest('[data-recent]');
    if (item) openSavedSearch(Number(item.dataset.recent));
  });
  $('homeFavoritesList').addEventListener('click', event => {
    const item = event.target.closest('[data-favorite]');
    if (item) openFavorite(Number(item.dataset.favorite));
  });
}
async function start() {
  renderTiles();
  renderSaved();
  setupEvents();
  const results = await Promise.allSettled(REGS.map(loadGraph));
  const failed = results.filter(result => result.status === 'rejected').length;
  renderTiles();
  updateSearchButton();
  announce(failed ? (REGS.length - failed) + '/' + REGS.length + ' regelingen geladen.' : REGS.length + ' regelingen geladen.');
}
start();
