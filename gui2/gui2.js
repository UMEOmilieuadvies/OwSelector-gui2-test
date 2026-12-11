'use strict';

const CATALOG = {
  BAL: {name:'Besluit activiteiten leefomgeving (BAL)', file:'data/bal_gui2_graph.json', bwb:'BWBR0041330'},
  BKL: {name:'Besluit kwaliteit leefomgeving (BKL)', file:'data/bkl_gui2_graph.json', bwb:'BWBR0041313'}
};
const STRUCTURAL_TYPES = new Set(['chapter', 'section', 'paragraph', 'article', 'appendix']);
const TYPE_LABELS = {
  regulation:'Regeling', chapter:'Hoofdstuk', section:'Afdeling', paragraph:'Paragraaf',
  article:'Artikel', appendix:'Bijlage'
};
const state = {
  regulation:'BAL', selected:null, graphs:new Map(), favorites:[], recents:['gevaarlijke stoffen', 'artikel 5.11', 'grondwater'],
  openIds:new Set(), resultFilter:'', resultLimit:80
};
const homeView = document.getElementById('homeView');
const workspace = document.getElementById('workspace');
const navigationTree = document.getElementById('navigationTree');
const resultList = document.getElementById('resultList');
const resultTools = document.getElementById('resultTools');
const resultFilter = document.getElementById('resultFilter');
const resultMeta = document.getElementById('resultMeta');
const reader = document.getElementById('reader');
const workspaceContext = document.getElementById('workspaceContext');
const toast = document.getElementById('toast');
let toastTimer;

function notify(message) {
  toast.textContent = message;
  toast.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { toast.hidden = true; }, 4200);
}

function kindLabel(type) { return TYPE_LABELS[type] || 'Onderdeel'; }

function officialUrl(graph) {
  return `https://wetten.overheid.nl/${graph.regulation.bwb_id}`;
}

function graphFor(id = state.regulation) { return state.graphs.get(id); }

function indexGraph(graph) {
  graph.byId = new Map(graph.nodes.map(node => [node.id, node]));
  graph.children = new Map();
  graph.nodes.forEach(node => {
    const parent = node.parent || '__root__';
    if (!graph.children.has(parent)) graph.children.set(parent, []);
    graph.children.get(parent).push(node);
  });
  for (const children of graph.children.values()) children.sort(compareNodes);
  return graph;
}

function compareNodes(left, right) {
  return String(left.number_display || left.number || '').localeCompare(String(right.number_display || right.number || ''), 'nl', {numeric:true})
    || String(left.title || '').localeCompare(String(right.title || ''), 'nl');
}

async function loadGraph(id) {
  if (state.graphs.has(id)) return state.graphs.get(id);
  const response = await fetch(CATALOG[id].file, {cache:'no-store'});
  if (!response.ok) throw new Error(`De gegevens voor ${id} konden niet worden geladen.`);
  const graph = indexGraph(await response.json());
  state.graphs.set(id, graph);
  updateTile(id, graph);
  return graph;
}

async function loadAllGraphs() {
  try {
    await Promise.all(Object.keys(CATALOG).map(loadGraph));
  } catch (error) {
    document.querySelectorAll('.data-status').forEach(node => { node.textContent = 'Gegevens konden niet worden geladen.'; });
    notify(error.message);
  }
}

function updateTile(id, graph) {
  const tile = document.querySelector(`[data-regulation="${id}"]`);
  const counts = countByType(graph.nodes);
  tile.querySelectorAll('[data-count]').forEach(node => { node.textContent = new Intl.NumberFormat('nl-NL').format(counts[node.dataset.count] || 0); });
  tile.querySelector('.data-status').textContent = `${new Intl.NumberFormat('nl-NL').format(graph.nodes.length)} juridische onderdelen · actuele bronset`;
}

function countByType(nodes) {
  return nodes.reduce((counts, node) => {
    counts[node.type] = (counts[node.type] || 0) + 1;
    return counts;
  }, {});
}

function nodeTitle(node) {
  const number = node.number_display || node.number || '';
  const title = String(node.title || '').replace(/^\(|\)$/g, '');
  if (node.type === 'article') return `Artikel ${number}${title ? ` (${title})` : ''}`;
  if (node.type === 'appendix') return `Bijlage ${number}${title ? ` — ${title}` : ''}`;
  return `${kindLabel(node.type)} ${number}${title ? ` ${title}` : ''}`.trim();
}

function structuralChildren(graph, node) {
  return (graph.children.get(node?.id || '__root__') || []).filter(child => STRUCTURAL_TYPES.has(child.type));
}

function rootNodes(graph) {
  return (graph.children.get('__root__') || []).filter(node => node.type === 'chapter' || node.type === 'appendix');
}

function nodeAncestors(graph, node) {
  const ancestors = new Set();
  let cursor = node;
  while (cursor?.parent) {
    ancestors.add(cursor.parent);
    cursor = graph.byId.get(cursor.parent);
  }
  return ancestors;
}

function addTreeNode(graph, node, container, depth, forcedOpen = new Set()) {
  const button = document.createElement('button');
  button.className = `tree-button level-${node.type}${state.selected?.id === node.id ? ' is-selected' : ''}`;
  button.style.paddingLeft = `${.55 + depth * .75}rem`;
  const children = structuralChildren(graph, node);
  const hasChildren = children.length > 0;
  button.innerHTML = `<strong>${nodeTitle(node)}</strong>${hasChildren ? `<span>${children.length} ${children.length === 1 ? 'onderdeel' : 'onderdelen'}</span>` : ''}`;
  button.addEventListener('click', () => {
    if (hasChildren) state.openIds.add(node.id);
    selectNode(node);
  });
  container.append(button);
  if (hasChildren && (state.openIds.has(node.id) || forcedOpen.has(node.id))) {
    children.forEach(child => addTreeNode(graph, child, container, depth + 1, forcedOpen));
  }
}

function renderNavigation() {
  const graph = graphFor();
  navigationTree.innerHTML = '';
  if (!graph) return;
  const ancestors = state.selected ? nodeAncestors(graph, state.selected) : new Set();
  const regulationButton = document.createElement('button');
  regulationButton.className = 'tree-button level-regulation';
  regulationButton.innerHTML = `<strong>${graph.regulation.id}</strong><span>${graph.regulation.name}</span>`;
  regulationButton.addEventListener('click', () => selectRegulation());
  navigationTree.append(regulationButton);
  rootNodes(graph).forEach(node => addTreeNode(graph, node, navigationTree, 0, ancestors));
}

function levelNodes(graph, type) {
  return graph.nodes.filter(node => node.type === type).sort(compareNodes);
}

function resultCandidates(graph, selected) {
  if (!selected || selected.type === 'regulation') return rootNodes(graph);
  const children = structuralChildren(graph, selected);
  if (children.length) return children;
  return [selected];
}

function filterNodes(nodes) {
  const query = state.resultFilter.trim().toLocaleLowerCase('nl');
  if (!query) return nodes;
  return nodes.filter(node => `${node.number || ''} ${node.title || ''} ${node.text || ''}`.toLocaleLowerCase('nl').includes(query));
}

function renderResults(nodes, label) {
  resultList.innerHTML = '';
  resultTools.hidden = false;
  const filtered = filterNodes(nodes);
  const displayed = filtered.slice(0, state.resultLimit);
  resultMeta.textContent = filtered.length > state.resultLimit
    ? `${new Intl.NumberFormat('nl-NL').format(filtered.length)} resultaten; de eerste ${state.resultLimit} zijn zichtbaar. Verfijn uw zoekterm.`
    : `${new Intl.NumberFormat('nl-NL').format(filtered.length)} ${filtered.length === 1 ? 'resultaat' : 'resultaten'} in ${label}.`;
  if (!displayed.length) {
    resultList.innerHTML = '<p>Geen onderdelen passen bij deze filter.</p>';
    return;
  }
  displayed.forEach(node => {
    const button = document.createElement('button');
    button.className = `result-button${state.selected?.id === node.id ? ' is-selected' : ''}`;
    button.innerHTML = `<span class="result-kind">${kindLabel(node.type)}</span><strong>${nodeTitle(node)}</strong>`;
    button.addEventListener('click', () => selectNode(node));
    resultList.append(button);
  });
}

function nodeText(graph, node) {
  const descendants = [];
  const visit = parentId => {
    for (const child of graph.children.get(parentId) || []) {
      if (['member', 'item', 'subparagraph', 'table'].includes(child.type) && child.text) descendants.push(child.text);
      visit(child.id);
    }
  };
  visit(node.id);
  const pieces = [node.text, ...descendants].filter(Boolean);
  return [...new Set(pieces)].join('\n\n') || 'Voor dit onderdeel bevat de juridische bron geen afzonderlijke platte tekst.';
}

function escapeHtml(value) {
  return String(value ?? '').replace(/[&<>"']/g, character => ({'&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;'}[character]));
}

function readerBreadcrumb(graph, node) {
  return [...nodeAncestors(graph, node)].map(id => graph.byId.get(id)).filter(Boolean).reverse().map(nodeTitle).join(' · ');
}

function renderReader(node) {
  const graph = graphFor();
  if (!node) {
    reader.className = 'reader';
    reader.innerHTML = `<h3>${graph.regulation.name}</h3><p>Alle zichtbare aantallen, onderdelen en teksten komen uit de actuele juridische bronset van ${graph.regulation.id}.</p><a class="source-link" href="${officialUrl(graph)}" target="_blank" rel="noreferrer">Open de officiële regeling op wetten.nl</a>`;
    return;
  }
  const isArticle = node.type === 'article';
  const favoriteId = `${graph.regulation.id}:${node.number}`;
  const favoriteLabel = state.favorites.includes(favoriteId) ? '★ Favoriet' : '☆ Favoriet maken';
  reader.className = 'reader';
  reader.innerHTML = `
    <p class="reader-breadcrumb">${escapeHtml(readerBreadcrumb(graph, node) || graph.regulation.name)}</p>
    <h3>${escapeHtml(nodeTitle(node))}</h3>
    ${isArticle ? `<div class="reader-actions"><button id="favoriteAction">${favoriteLabel}</button><button id="noteAction">Nota van toelichting</button><button id="historyAction">Artikelhistorie</button></div>` : ''}
    <div class="legal-text">${nodeText(graph, node).split(/\n{2,}/).map(text => `<p>${escapeHtml(text)}</p>`).join('')}</div>
    <div class="context-card"><h4>Bron en context</h4><p>Dit is de actuele tekst uit de zelfstandige GUI2-kopie van de juridische graaf. De concrete officiële vindplaats blijft wetten.nl.</p><a class="source-link" href="${officialUrl(graph)}" target="_blank" rel="noreferrer">Open de officiële regeling op wetten.nl</a></div>`;
  if (!isArticle) return;
  document.getElementById('favoriteAction').addEventListener('click', () => toggleFavorite(favoriteId));
  document.getElementById('noteAction').addEventListener('click', () => notify(`De echte artikeltekst is geladen. De NvT-koppeling wordt in GUI2 in de volgende integratiestap aangesloten.`));
  document.getElementById('historyAction').addEventListener('click', () => notify(`De echte artikeltekst is geladen. De artikelhistorie wordt in GUI2 in de volgende integratiestap aangesloten.`));
}

function toggleFavorite(id) {
  state.favorites = state.favorites.includes(id) ? state.favorites.filter(item => item !== id) : [...state.favorites, id];
  document.getElementById('favoriteCount').textContent = state.favorites.length ? `${state.favorites.length} bewaard` : 'Nog geen favorieten';
  renderReader(state.selected);
  notify(state.favorites.includes(id) ? 'Artikel toegevoegd aan Favorieten.' : 'Artikel verwijderd uit Favorieten.');
}

function selectRegulation() {
  state.selected = null;
  state.resultFilter = '';
  resultFilter.value = '';
  workspaceContext.textContent = `${state.regulation} · regeling geopend`;
  renderNavigation();
  renderResults(rootNodes(graphFor()), 'de regeling');
  renderReader(null);
}

function selectNode(node) {
  const graph = graphFor();
  state.selected = node;
  state.openIds = new Set([...state.openIds, ...nodeAncestors(graph, node), node.id]);
  state.resultFilter = '';
  resultFilter.value = '';
  workspaceContext.textContent = `${graph.regulation.id} · ${kindLabel(node.type)} geopend`;
  renderNavigation();
  renderResults(resultCandidates(graph, node), nodeTitle(node));
  renderReader(node);
}

async function openRegulation(id, level = 'regulation') {
  try {
    const graph = await loadGraph(id);
    state.regulation = id;
    state.selected = null;
    state.openIds = new Set();
    state.resultFilter = '';
    state.resultLimit = 80;
    homeView.hidden = true;
    workspace.hidden = false;
    if (level === 'regulation') selectRegulation();
    else {
      const first = levelNodes(graph, level)[0];
      if (first) selectNode(first);
      else selectRegulation();
    }
    workspace.scrollIntoView({behavior:'smooth', block:'start'});
  } catch (error) {
    notify(error.message);
  }
}

function globalSearch() {
  const query = document.getElementById('searchInput').value.trim().toLocaleLowerCase('nl');
  const scope = document.getElementById('searchScope').value;
  const resultBox = document.getElementById('searchResults');
  if (!query) { resultBox.innerHTML = ''; return; }
  const graphs = scope === 'ALL' ? [...state.graphs.values()] : [graphFor(scope)].filter(Boolean);
  const results = graphs.flatMap(graph => graph.nodes
    .filter(node => STRUCTURAL_TYPES.has(node.type))
    .filter(node => `${node.number || ''} ${node.title || ''} ${node.text || ''}`.toLocaleLowerCase('nl').includes(query))
    .map(node => ({graph, node})))
    .sort((left, right) => compareNodes(left.node, right.node))
    .slice(0, 20);
  resultBox.innerHTML = '';
  if (!results.length) {
    resultBox.innerHTML = '<p>Geen resultaat in de geladen BAL- en BKL-gegevens. Probeer een woord uit de regeling of een artikelnummer.</p>';
    return;
  }
  results.forEach(({graph, node}) => {
    const button = document.createElement('button');
    button.className = 'search-result';
    button.innerHTML = `<strong>${graph.regulation.id} · ${escapeHtml(nodeTitle(node))}</strong><span>${kindLabel(node.type)} · open volledige context</span>`;
    button.addEventListener('click', () => {
      state.regulation = graph.regulation.id;
      homeView.hidden = true;
      workspace.hidden = false;
      selectNode(node);
      workspace.scrollIntoView({behavior:'smooth', block:'start'});
    });
    resultBox.append(button);
  });
}

document.querySelectorAll('[data-regulation]').forEach(tile => {
  tile.addEventListener('click', event => {
    const level = event.target.closest('[data-open]')?.dataset.open || 'regulation';
    openRegulation(tile.dataset.regulation, level);
  });
});
document.getElementById('globalSearch').addEventListener('submit', event => { event.preventDefault(); globalSearch(); });
document.getElementById('searchInput').addEventListener('input', globalSearch);
resultFilter.addEventListener('input', () => {
  state.resultFilter = resultFilter.value;
  const graph = graphFor();
  renderResults(resultCandidates(graph, state.selected), state.selected ? nodeTitle(state.selected) : 'de regeling');
});
document.querySelectorAll('[data-action]').forEach(button => button.addEventListener('click', () => {
  const action = button.dataset.action;
  if (action === 'home') { workspace.hidden = true; homeView.hidden = false; window.scrollTo({top:0, behavior:'smooth'}); return; }
  if (action === 'favorites') { notify(state.favorites.length ? `Favorieten in GUI2: ${state.favorites.join(', ')}.` : 'Nog geen favorieten. Open een echt artikel en kies “Favoriet maken”.'); return; }
  if (action === 'recent') { document.getElementById('searchInput').value = state.recents[0]; globalSearch(); notify('De meest recente zoekopdracht staat klaar in het zoekveld.'); return; }
  if (action === 'appendices') { openRegulation('BAL', 'appendix'); return; }
  notify(`GUI2: “${button.textContent.trim()}” blijft in deze onafhankelijke proefomgeving zichtbaar; de bestaande functie wordt pas na uw beoordeling aangesloten.`);
}));

loadAllGraphs();
