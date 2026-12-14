'use strict';

const REGS = [
  { id: 'OW', name: 'Omgevingswet', file: 'app/data/graph/ow_legal_graph.json' },
  { id: 'BAL', name: 'Besluit activiteiten leefomgeving (BAL)', file: 'app/data/graph/bal_legal_graph.json' },
  { id: 'BBL', name: 'Besluit bouwwerken leefomgeving (BBL)', file: 'app/data/graph/bbl_legal_graph.json' },
  { id: 'BKL', name: 'Besluit kwaliteit leefomgeving (BKL)', file: 'app/data/graph/bkl_legal_graph.json' },
  { id: 'OB', name: 'Omgevingsbesluit (OB)', file: 'app/data/graph/ob_legal_graph.json' },
  { id: 'OR', name: 'Omgevingsregeling (OR)', file: 'app/data/graph/or_legal_graph.json' },
  { id: 'IWO', name: 'Invoeringswet Omgevingswet (IWO)', file: 'app/data/graph/iwo_legal_graph.json' },
  { id: 'IBO', name: 'Invoeringsbesluit Omgevingswet', file: 'app/data/graph/ibo_legal_graph.json' },
  { id: 'IRO', name: 'Invoeringsregeling Omgevingswet', file: 'app/data/graph/iro_legal_graph.json' },
  { id: 'BBK', name: 'Besluit bodemkwaliteit (Bbk)', file: 'app/data/graph/bbk_legal_graph.json' },
  { id: 'RBK', name: 'Regeling bodemkwaliteit 2022 (Rbk 2022)', file: 'app/data/graph/rbk_legal_graph.json' },
  { id: 'RBRG', name: 'Regeling beoordeling reinigbaarheid grond (Rbrg)', file: 'app/data/graph/rbrg_legal_graph.json' }
];

const FAVORITES_KEY = 'owz_gui2_favorites';
const HISTORY_KEY = 'owz_gui2_history';
const ALL_REGULATIONS = 'ALLE';
const TYPE = { chapter: 'Hoofdstuk', section: 'Afdeling', paragraph: 'Paragraaf', subparagraph: 'Paragraaf', article: 'Artikel', appendix: 'Bijlage' };
const $ = id => document.getElementById(id);
const esc = value => String(value ?? '').replace(/[&<>"']/g, char => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[char]);
const state = { graphs: new Map(), homeSearch: { query: '', results: [] } };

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
function type(item) { return String(item?.type || ''); }
function number(item) { return String(item?.number_display || item?.number || '').trim(); }
function label(item) { return [TYPE[type(item)] || 'Onderdeel', number(item), String(item?.title || '').trim()].filter(Boolean).join(' '); }
function searchText(item) { return String(item?.search_text_exact || (number(item) + ' ' + (item?.title || '') + ' ' + (item?.text || ''))).toLocaleLowerCase('nl-NL'); }
function articleCount(graph) { return graph.nodes.filter(item => type(item) === 'article').length; }
function appUrl(regulation, node = '', query = '') {
  const params = new URLSearchParams({ regeling: regulation });
  if (node) params.set('node', node);
  if (query) params.set('zoek', query);
  return 'app/index.html?' + params.toString();
}
function announce(message) { $('status').textContent = message; }

function regulationTile(regulation) {
  return '<button class="regulationTile" type="button" data-regulation="' + esc(regulation.id) + '" disabled>' +
    '<span class="regulationCode">' + esc(regulation.id) + '</span>' +
    '<span><span class="regulationName">' + esc(regulation.name) + '</span><span class="regulationDetail">Bronkopie laden…</span></span>' +
    '<span class="regulationArrow" aria-hidden="true">→</span></button>';
}
function renderTiles() { $('regulationTiles').innerHTML = REGS.map(regulationTile).join(''); }
function renderSaved() {
  const recent = searches().slice(0, 6);
  const saved = favorites().slice(0, 6);
  $('homeRecentList').innerHTML = recent.length
    ? recent.map((item, index) => '<button class="homeSavedItem" type="button" data-recent="' + index + '"><span>' + esc(item.query || '') + '</span><small>' + esc(item.reg === ALL_REGULATIONS ? 'Alle regelingen' : item.reg || '') + '</small></button>').join('')
    : '<p class="homeSavedEmpty">Nog geen zoekopdrachten.</p>';
  $('homeFavoritesList').innerHTML = saved.length
    ? saved.map((item, index) => '<button class="homeSavedItem" type="button" data-favorite="' + index + '"><span>' + esc(item.label || '') + '</span><small>' + esc(item.reg || '') + '</small></button>').join('')
    : '<p class="homeSavedEmpty">Nog geen favorieten.</p>';
}
function updateSearchButton() {
  $('homeSearchButton').disabled = state.graphs.size !== REGS.length || $('homeSearchInput').value.trim().length < 2;
}
function renderSearchResults() {
  const query = state.homeSearch.query;
  const results = state.homeSearch.results;
  if (!query) {
    $('homeSearchResults').innerHTML = '';
    return;
  }
  if (!results.length) {
    $('homeSearchResults').innerHTML = '<p class="homeSearchSummary">Geen treffers voor “' + esc(query) + '”.</p>';
    return;
  }
  const cards = results.map(result => {
    const text = searchText(result.node);
    return '<button class="homeSearchResult" type="button" data-result-regulation="' + esc(result.regulation) + '" data-result-node="' + esc(result.node.id) + '">' +
      '<span class="homeResultReg">' + esc(result.regulation) + '</span>' +
      '<span><strong>' + esc(label(result.node)) + '</strong><span>' + esc(text.slice(0, 170)) + (text.length > 170 ? '…' : '') + '</span></span></button>';
  }).join('');
  const count = results.length + (results.length === 1 ? ' treffer' : ' treffers');
  $('homeSearchResults').innerHTML = '<p class="homeSearchSummary">' + count + ' in alle regelingen.</p>' + cards;
}
function runSearch(query, record = true) {
  const clean = String(query || '').trim();
  if (clean.length < 2 || state.graphs.size !== REGS.length) return;
  const terms = clean.toLocaleLowerCase('nl-NL').split(/\s+/).filter(Boolean);
  const results = REGS.flatMap(regulation => state.graphs.get(regulation.id).nodes
    .filter(node => ['chapter', 'section', 'paragraph', 'subparagraph', 'article', 'appendix'].includes(type(node)))
    .filter(node => terms.every(term => searchText(node).includes(term)))
    .map(node => ({ regulation: regulation.id, node })))
    .sort((left, right) => left.regulation.localeCompare(right.regulation, 'nl') || number(left.node).localeCompare(number(right.node), 'nl', { numeric: true }))
    .slice(0, 100);
  state.homeSearch = { query: clean, results };
  if (record) {
    const history = searches().filter(item => item.query !== clean || item.reg !== ALL_REGULATIONS);
    history.unshift({ query: clean, reg: ALL_REGULATIONS });
    localStorage.setItem(HISTORY_KEY, JSON.stringify(history.slice(0, 10)));
  }
  renderSearchResults();
  renderSaved();
  announce(results.length + ' treffers gevonden in alle regelingen.');
}
async function loadGraph(regulation) {
  const response = await fetch(regulation.file, { cache: 'no-store' });
  if (!response.ok) throw new Error(regulation.name + ' kon niet worden geladen.');
  const graph = await response.json();
  state.graphs.set(regulation.id, graph);
  const tile = document.querySelector('[data-regulation="' + regulation.id + '"]');
  tile.disabled = false;
  tile.querySelector('.regulationDetail').textContent = articleCount(graph).toLocaleString('nl-NL') + ' artikelen';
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
  $('regulationTiles').addEventListener('click', event => {
    const tile = event.target.closest('[data-regulation]');
    if (tile) location.href = appUrl(tile.dataset.regulation);
  });
  $('homeSearchInput').addEventListener('input', updateSearchButton);
  $('homeSearchInput').addEventListener('keydown', event => {
    if (event.key === 'Enter') {
      event.preventDefault();
      runSearch($('homeSearchInput').value);
    }
  });
  $('homeSearchButton').addEventListener('click', () => runSearch($('homeSearchInput').value));
  $('homeSearchResults').addEventListener('click', event => {
    const result = event.target.closest('[data-result-node]');
    if (result) location.href = appUrl(result.dataset.resultRegulation, result.dataset.resultNode);
  });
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
  await Promise.all(REGS.map(async regulation => {
    try {
      await loadGraph(regulation);
    } catch (error) {
      const tile = document.querySelector('[data-regulation="' + regulation.id + '"]');
      tile.querySelector('.regulationDetail').textContent = error.message;
    }
  }));
  updateSearchButton();
  announce(state.graphs.size + '/' + REGS.length + ' regelingen geladen.');
}
start();
