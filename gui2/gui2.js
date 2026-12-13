'use strict';

/* Zelfstandige GUI2: alleen eigen lokale BAL/BKL-bronkopieën en browseropslag. */
const REGS = [
  { id: 'BAL', name: 'Besluit activiteiten leefomgeving (BAL)', file: 'data/bal_gui2_graph.json' },
  { id: 'BKL', name: 'Besluit kwaliteit leefomgeving (BKL)', file: 'data/bkl_gui2_graph.json' }
];
const STRUCTURAL = new Set(['chapter', 'section', 'paragraph', 'subparagraph', 'article', 'appendix']);
const TYPE = { chapter: 'Hoofdstuk', section: 'Afdeling', paragraph: 'Paragraaf', subparagraph: 'Paragraaf', article: 'Artikel', appendix: 'Bijlage' };
const FAVORITES_KEY = 'owz_gui2_favorites';
const HISTORY_KEY = 'owz_gui2_search_history';
const $ = id => document.getElementById(id);
const esc = value => String(value ?? '').replace(/[&<>"']/g, char => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[char]);

const state = {
  graphs: new Map(), regulation: null, selected: null, expanded: new Set(),
  viewer: { node: null, trail: [], history: [], index: -1 },
  search: { active: false, query: '', results: [], view: 'grouped' }, historyTab: 'recent'
};

function reg(id = state.regulation) { return REGS.find(item => item.id === id); }
function graph(id = state.regulation) { return state.graphs.get(id); }
function node(id, idReg = state.regulation) { return graph(idReg)?.byId.get(String(id)) || null; }
function type(item) { return item?.type || ''; }
function number(item) { return String(item?.number_display || item?.number || '').trim(); }
function label(item) { return `${TYPE[type(item)] || 'Onderdeel'} ${number(item)}${String(item?.title || '').trim() ? ` ${String(item.title).trim()}` : ''}`.trim(); }
function children(item) { return (item?.children || []).map(id => node(id, item.regId)).filter(Boolean); }
function legalChildren(item) { return children(item).filter(child => STRUCTURAL.has(type(child))).sort(compare); }
function parent(item) { return item?.parent ? node(item.parent, item.regId) : null; }
function ancestors(item) { const out = []; for (let cursor = parent(item); cursor; cursor = parent(cursor)) out.unshift(cursor); return out; }
function compare(left, right) { return number(left).localeCompare(number(right), 'nl', { numeric: true }) || label(left).localeCompare(label(right), 'nl'); }
function roots() { return (graph()?.roots || []).map(id => node(id)).filter(Boolean); }
function announce(message) { $('status').textContent = message; }

function read(key) { try { return JSON.parse(localStorage.getItem(key) || '[]'); } catch (_) { return []; } }
function favorites() { return read(FAVORITES_KEY); }
function searches() { return read(HISTORY_KEY); }
function favoriteId(item) { return `${item.regId}:${item.id}`; }
function isFavorite(item) { return favorites().some(entry => entry.id === favoriteId(item)); }
function toggleFavorite(item) {
  if (!item) return;
  const items = favorites(), found = items.findIndex(entry => entry.id === favoriteId(item));
  if (found < 0) items.unshift({ id: favoriteId(item), reg: item.regId, nodeId: item.id, label: label(item) }); else items.splice(found, 1);
  localStorage.setItem(FAVORITES_KEY, JSON.stringify(items));
  renderNavigation(); renderHistory(); state.search.active ? renderSearchResults() : renderViewer();
  announce(found < 0 ? 'Favoriet bewaard in GUI2.' : 'Favoriet verwijderd.');
}

function indexGraph(raw, id) {
  const byId = new Map(raw.nodes.map(item => [String(item.id), { ...item, regId: id }]));
  const roots = [...byId.values()].filter(item => !item.parent && ['chapter', 'appendix'].includes(type(item))).sort(compare).map(item => item.id);
  return { ...raw, byId, roots };
}
async function loadGraph(id) {
  if (graph(id)) return graph(id);
  const source = reg(id), response = await fetch(source.file, { cache: 'no-store' });
  if (!response.ok) throw new Error(`${source.name} kon niet worden geladen.`);
  const loaded = indexGraph(await response.json(), id);
  state.graphs.set(id, loaded);
  const tile = document.querySelector(`[data-regulation="${id}"]`);
  const count = [...loaded.byId.values()].filter(item => type(item) === 'article').length;
  tile.disabled = false;
  tile.querySelector('.regulationDetail').textContent = `${count.toLocaleString('nl-NL')} artikelen · eigen lokale bronkopie`;
  return loaded;
}

function renderTiles() {
  $('regulationTiles').innerHTML = REGS.map(item => `<button class="regulationTile" type="button" data-regulation="${item.id}" disabled><span class="regulationCode">${item.id}</span><span><span class="regulationName">${esc(item.name)}</span><span class="regulationDetail">Bronkopie laden…</span></span><span class="regulationArrow" aria-hidden="true">→</span></button>`).join('');
}
function navPreview(kids) {
  if (!kids.length || !TYPE[type(kids[0])] || !number(kids[0])) return '';
  const first = number(kids[0]), last = number(kids.at(-1));
  return `<div class="navPreview">${esc(`${TYPE[type(kids[0])]} ${first}${last && last !== first ? ` t/m ${last}` : ''}`)}</div>`;
}
function renderNavNode(item) {
  const kids = legalChildren(item), hasKids = kids.length > 0, expanded = state.expanded.has(item.id), selected = state.selected?.id === item.id;
  return `<div class="navNode"><div class="navRow ${selected ? 'selected' : ''}">${hasKids ? `<button class="navToggle" type="button" data-toggle="${esc(item.id)}" aria-label="${expanded ? 'Inklappen' : 'Uitklappen'}">${expanded ? '⌄' : '›'}</button>` : '<span class="chev">•</span>'}<button class="navTitle" type="button" data-nav="${esc(item.id)}">${esc(label(item))}</button><button class="navFavorite" type="button" data-favorite="${esc(item.id)}" aria-label="${isFavorite(item) ? 'Favoriet verwijderen' : 'Als favoriet bewaren'}">${isFavorite(item) ? '★' : '☆'}</button></div>${expanded && hasKids ? `<div class="navChildren">${kids.map(renderNavNode).join('')}</div>` : !expanded ? navPreview(kids) : ''}</div>`;
}
function renderNavigation() {
  $('navRegulationLabel').textContent = `Zoeken in: ${reg().name}`;
  $('navigation').innerHTML = roots().map(renderNavNode).join('') || '<div class="empty">Geen navigatie beschikbaar.</div>';
}
function expandPath(item) { state.expanded.clear(); ancestors(item).filter(parent => type(parent) !== 'article').forEach(parent => state.expanded.add(parent.id)); }

function currentStep(item, query) { return query ? { kind: 'search', query, reg: state.regulation } : { kind: 'node', id: item.id, reg: state.regulation }; }
function sameStep(a, b) { return a && b && a.kind === b.kind && a.id === b.id && a.query === b.query && a.reg === b.reg; }
function remember(item, query) {
  const step = currentStep(item, query), history = state.viewer.history.slice(0, state.viewer.index + 1);
  if (!sameStep(history.at(-1), step)) history.push(step);
  state.viewer.history = history; state.viewer.index = history.length - 1;
}
function updateHistoryControls() {
  $('viewerBack').disabled = state.viewer.index <= 0;
  $('viewerForward').disabled = state.viewer.index < 0 || state.viewer.index >= state.viewer.history.length - 1;
  $('viewerHistoryCount').textContent = state.viewer.history.length ? `${state.viewer.index + 1} van ${state.viewer.history.length}` : '0 van 0';
}
function restore(offset) {
  const step = state.viewer.history[state.viewer.index + offset]; if (!step) return;
  state.viewer.index += offset; state.regulation = step.reg; $('regulationSelect').value = step.reg;
  if (step.kind === 'search') return runSearch(step.query, false);
  const item = node(step.id, step.reg); if (!item) return;
  clearSearch(); state.selected = item; expandPath(item); state.viewer.node = item; state.viewer.trail = ancestors(item);
  renderNavigation(); renderViewer(); renderSide();
}

function ownText(item) { return String(item?.text || '').trim(); }
function fullText(item) { const parts = []; const visit = current => { if (ownText(current)) parts.push(ownText(current)); children(current).forEach(visit); }; visit(item); return [...new Set(parts)].join('\n\n'); }
function textBlock(text) { const parts = String(text || '').split(/\n{2,}/).map(part => part.trim()).filter(Boolean); return parts.length ? `<div class="legalText">${parts.map(part => `<p>${esc(part)}</p>`).join('')}</div>` : '<div class="empty">Geen tekst beschikbaar.</div>'; }
function breadcrumbs() { return `<div class="breadcrumb"><button class="crumbButton" type="button" data-crumb-reg="true">${esc(reg().name)}</button>${state.viewer.trail.map((item, index) => `<span class="crumbSep">›</span><button class="crumbButton" type="button" data-crumb="${index}">${esc(label(item))}</button>`).join('')}</div>`; }
function articleView(item) { const noteUrl = `article-notes.html?regeling=${encodeURIComponent(item.regId)}&artikel=${encodeURIComponent(number(item))}`; return `<section class="articleView"><div class="articleTop"><div class="legalHead">${esc(label(item))}</div><div class="articleActions"><button class="favorite" type="button" data-article-favorite="${esc(item.id)}">${isFavorite(item) ? '★ Favoriet' : '☆ Favoriet'}</button><a class="articleNote" href="${noteUrl}" target="_blank" rel="noopener">Nota van toelichting</a></div></div>${textBlock(fullText(item))}</section>`; }
function appendixView(item) { return `<section class="appendixView"><h2>Bijlage ${esc(number(item))}</h2><p>${esc(String(item.title || '').replace(/^\(|\)$/g, ''))}</p><pre>${esc(fullText(item))}</pre></section>`; }
function nodeView(item) {
  if (type(item) === 'article') return articleView(item);
  if (type(item) === 'appendix') return appendixView(item);
  const kids = legalChildren(item), articles = kids.filter(child => type(child) === 'article');
  if (articles.length) return `<section class="paragraphReader"><header class="paragraphReaderHeader"><div class="legalHead">${esc(label(item))}</div><p>Artikelen binnen dit onderdeel, in juridische volgorde.</p></header>${articles.map(article => `<section class="paragraphArticle">${articleView(article)}</section>`).join('')}</section>`;
  return `<div class="legalNode"><div class="legalHead">${esc(label(item))}</div>${kids.length ? `<div class="legalChildren">${kids.map(child => `<div class="legalLinkVisual" data-view-node="${esc(child.id)}">${esc(label(child))}</div>`).join('')}</div>` : '<div class="empty">Dit onderdeel bevat geen afzonderlijke artikelen.</div>'}</div>`;
}
function renderViewer() {
  updateHistoryControls();
  if (state.search.active) return renderSearchResults();
  $('resultCount').textContent = '';
  $('viewer').innerHTML = state.viewer.node ? `${breadcrumbs()}<div class="viewerContent">${nodeView(state.viewer.node)}</div>` : '<div class="empty">Selecteer een element in de navigatie of voer een zoekopdracht uit.</div>';
}
function renderSide() {
  if (!state.viewer.node) { $('side').innerHTML = '<div class="empty">Bijlagen, gekoppelde tabellen en terugverwijzingen verschijnen hier.</div>'; return; }
  $('side').innerHTML = `<div class="sideTitle">${esc(label(state.viewer.node))}</div><div class="sideText">De volledige geselecteerde tekst staat in kolom 2.</div><div class="sideNotice">De NvT-knop staat bij ieder artikel in kolom 2. De zelfstandige verwijzingsindex voor tabellen en terugverwijzingen volgt apart.</div>`;
}

function clearSearch() { state.search = { active: false, query: '', results: [], view: 'grouped' }; $('searchInput').value = ''; $('searchButton').disabled = true; }
function searchText(item) { return String(item.search_text_exact || item.text || item.title || '').toLocaleLowerCase('nl-NL'); }
function runSearch(query, record = true) {
  const clean = String(query || '').trim(); if (clean.length < 2) return;
  const words = clean.toLocaleLowerCase('nl-NL').split(/\s+/).filter(Boolean);
  const results = [...graph().byId.values()].filter(item => STRUCTURAL.has(type(item)) && words.every(word => searchText(item).includes(word))).sort(compare).slice(0, 200);
  state.search = { active: true, query: clean, results, view: 'grouped' };
  if (record) { remember(null, clean); const prior = searches().filter(item => item.query !== clean); prior.unshift({ query: clean, reg: state.regulation }); localStorage.setItem(HISTORY_KEY, JSON.stringify(prior.slice(0, 10))); }
  renderSearchResults(); renderHistory(); announce(`${results.length} zoekresultaten voor ${clean}.`);
}
function renderSearchResult(item) { return `<button class="searchResult" type="button" data-result="${esc(item.id)}"><strong>${esc(label(item))}</strong><span>${esc(searchText(item).slice(0, 210))}${searchText(item).length > 210 ? '…' : ''}</span></button>`; }
function renderSearchResults() {
  const all = state.search.results, articles = all.filter(item => type(item) === 'article');
  const controls = `<div class="searchViewControls"><span>Weergave:</span><button type="button" data-search-view="grouped" class="${state.search.view === 'grouped' ? 'active' : ''}">Gegroepeerd</button><button type="button" data-search-view="articles" class="${state.search.view === 'articles' ? 'active' : ''}">Alleen artikelen (${articles.length})</button><button type="button" data-search-view="all" class="${state.search.view === 'all' ? 'active' : ''}">Alle resultaten</button></div>`;
  $('resultCount').textContent = `${all.length} resultaten`;
  if (!all.length) { $('viewer').innerHTML = '<div class="empty">Geen zoekresultaten.</div>'; return; }
  if (state.search.view !== 'grouped') { $('viewer').innerHTML = controls + (state.search.view === 'articles' ? articles : all).map(renderSearchResult).join(''); return; }
  const groups = new Map(); all.forEach(item => { const context = [...ancestors(item)].reverse().find(parent => ['chapter', 'section', 'paragraph', 'subparagraph'].includes(type(parent))); const key = context?.id || 'other'; if (!groups.has(key)) groups.set(key, { context, items: [] }); groups.get(key).items.push(item); });
  $('viewer').innerHTML = controls + [...groups.values()].map(group => `<section class="searchGroup">${group.context ? `<div>${esc(label(group.context))}</div>` : '<div>Overige treffers</div>'}${group.items.map(renderSearchResult).join('')}</section>`).join('');
}

function renderHistory() {
  const items = state.historyTab === 'favorites' ? favorites() : searches();
  $('historyPanel').innerHTML = items.length ? items.map((item, index) => `<button class="historyItem" type="button" data-history="${index}">${esc(state.historyTab === 'favorites' ? item.label : item.query)}</button>`).join('') : `<div class="empty">${state.historyTab === 'favorites' ? 'Nog geen favorieten.' : 'Nog geen recente zoekopdrachten.'}</div>`;
}
function choose(id) {
  loadGraph(id).then(() => {
    state.regulation = id; state.selected = null; state.expanded = new Set(); state.viewer = { node: null, trail: [], history: [], index: -1 }; state.search = { active: false, query: '', results: [], view: 'grouped' };
    $('regulationSelect').value = id; $('searchInput').value = ''; $('searchInput').placeholder = `Zoek in ${reg(id).name}…`; $('searchButton').disabled = true; $('historyPanel').classList.remove('visible'); $('home').hidden = true; $('application').hidden = false;
    renderNavigation(); renderViewer(); renderSide(); renderHistory(); announce(`Startregeling: ${reg(id).name}.`);
  }).catch(error => announce(error.message));
}

function selectNavigation(item) { clearSearch(); state.selected = item; state.viewer.node = item; state.viewer.trail = ancestors(item); remember(item); renderNavigation(); renderViewer(); renderSide(); }
function openSearchResult(id) { const item = node(id); if (!item) return; state.search.active = false; state.selected = item; expandPath(item); state.viewer.node = item; state.viewer.trail = ancestors(item); remember(item); renderNavigation(); renderViewer(); renderSide(); }

function setupResize() {
  let mode = null, start = 0, width = 0;
  document.querySelectorAll('.resizer').forEach(handle => handle.addEventListener('mousedown', event => {
    mode = handle.dataset.resize;
    start = event.clientX;
    width = $(mode === 'nav' ? 'navigationPanel' : 'viewerPanel').getBoundingClientRect().width;
    document.body.classList.add('resizing');
    event.preventDefault();
  }));
  document.addEventListener('mousemove', event => {
    if (!mode) return;
    const panel = $(mode === 'nav' ? 'navigationPanel' : 'viewerPanel');
    panel.style.width = `${Math.max(mode === 'nav' ? 180 : 280, width + event.clientX - start)}px`;
  });
  document.addEventListener('mouseup', () => { mode = null; document.body.classList.remove('resizing'); });
}

function setupEvents() {
  $('homeButton').addEventListener('click', () => { $('application').hidden = true; $('home').hidden = false; window.scrollTo({ top: 0, behavior: 'smooth' }); });
  $('regulationTiles').addEventListener('click', event => { const tile = event.target.closest('[data-regulation]'); if (tile) choose(tile.dataset.regulation); });
  $('regulationSelect').addEventListener('change', event => choose(event.target.value));
  $('searchInput').addEventListener('input', event => { $('searchButton').disabled = event.target.value.trim().length < 2; });
  $('searchInput').addEventListener('keydown', event => { if (event.key === 'Enter') { event.preventDefault(); runSearch($('searchInput').value); } });
  $('searchButton').addEventListener('click', () => runSearch($('searchInput').value));
  $('recentTab').addEventListener('click', () => { state.historyTab = 'recent'; $('recentTab').classList.add('active'); $('favoritesTab').classList.remove('active'); $('historyPanel').classList.add('visible'); renderHistory(); });
  $('favoritesTab').addEventListener('click', () => { state.historyTab = 'favorites'; $('favoritesTab').classList.add('active'); $('recentTab').classList.remove('active'); $('historyPanel').classList.add('visible'); renderHistory(); });
  $('historyPanel').addEventListener('click', event => { const button = event.target.closest('[data-history]'); if (!button) return; const item = (state.historyTab === 'favorites' ? favorites() : searches())[Number(button.dataset.history)]; if (!item) return; $('historyPanel').classList.remove('visible'); if (state.historyTab === 'favorites') { const open = () => { const value = node(item.nodeId, item.reg); if (value) { state.selected = value; expandPath(value); state.viewer.node = value; state.viewer.trail = ancestors(value); remember(value); renderNavigation(); renderViewer(); renderSide(); } }; item.reg === state.regulation ? open() : loadGraph(item.reg).then(() => { choose(item.reg); setTimeout(open, 0); }); } else { item.reg === state.regulation ? runSearch(item.query) : loadGraph(item.reg).then(() => { choose(item.reg); setTimeout(() => runSearch(item.query), 0); }); } });
  $('navigation').addEventListener('click', event => { const favorite = event.target.closest('[data-favorite]'); if (favorite) return toggleFavorite(node(favorite.dataset.favorite)); const toggle = event.target.closest('[data-toggle]'); if (toggle) { const item = node(toggle.dataset.toggle); if (state.expanded.has(item.id)) state.expanded.delete(item.id); else state.expanded.add(item.id); return renderNavigation(); } const title = event.target.closest('[data-nav]'); if (title) selectNavigation(node(title.dataset.nav)); });
  $('viewer').addEventListener('click', event => { const result = event.target.closest('[data-result]'); if (result) return openSearchResult(result.dataset.result); const mode = event.target.closest('[data-search-view]'); if (mode) { state.search.view = mode.dataset.searchView; return renderSearchResults(); } const favorite = event.target.closest('[data-article-favorite]'); if (favorite) return toggleFavorite(node(favorite.dataset.articleFavorite)); const child = event.target.closest('[data-view-node]'); if (child) { const item = node(child.dataset.viewNode); state.viewer.node = item; state.viewer.trail = ancestors(item); remember(item); renderViewer(); return renderSide(); } const crumb = event.target.closest('[data-crumb]'); if (crumb) { const position = Number(crumb.dataset.crumb), item = state.viewer.trail[position]; state.viewer.node = item; state.viewer.trail = state.viewer.trail.slice(0, position + 1); remember(item); renderViewer(); return renderSide(); } });
  $('collapseButton').addEventListener('click', () => { state.expanded.clear(); renderNavigation(); });
  $('viewerBack').addEventListener('click', () => restore(-1)); $('viewerForward').addEventListener('click', () => restore(1)); $('viewerReset').addEventListener('click', () => choose('BAL'));
  document.addEventListener('click', event => { if (!event.target.closest('.searchbar')) $('historyPanel').classList.remove('visible'); });
}

async function start() {
  renderTiles(); $('regulationSelect').innerHTML = REGS.map(item => `<option value="${item.id}">${esc(item.name)}</option>`).join(''); setupEvents(); setupResize();
  await Promise.all(REGS.map(item => loadGraph(item.id).catch(error => { const tile = document.querySelector(`[data-regulation="${item.id}"]`); tile.querySelector('.regulationDetail').textContent = error.message; })));
}
start();
