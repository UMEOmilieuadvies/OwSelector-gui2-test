'use strict';

/*
 * De drie kolommen volgen de bestaande zoeker:
 * 1 Navigatie, 2 gekozen resultaat, 3 context en gekoppelde informatie.
 * De tegelpagina is alleen een afzonderlijke ingang naar die werkruimte.
 */
const CATALOG = {
  BAL: { name: 'Besluit activiteiten leefomgeving (BAL)', file: 'data/bal_gui2_graph.json' },
  BKL: { name: 'Besluit kwaliteit leefomgeving (BKL)', file: 'data/bkl_gui2_graph.json' }
};
const STRUCTURAL_TYPES = new Set(['chapter', 'section', 'paragraph', 'article', 'appendix']);
const TYPE_LABELS = {
  regulation: 'Regeling', chapter: 'Hoofdstuk', section: 'Afdeling',
  paragraph: 'Paragraaf', article: 'Artikel', appendix: 'Bijlage'
};
const state = {
  regulation: 'BAL',
  selected: null,
  view: { kind: 'regulation' },
  graphs: new Map(),
  favorites: [],
  recents: ['gevaarlijke stoffen', 'artikel 5.11', 'grondwater'],
  openIds: new Set(),
  history: [],
  historyIndex: -1
};

const homeView = document.getElementById('homeView');
const workspace = document.getElementById('workspace');
const navigationTree = document.getElementById('navigationTree');
const navRegulationLabel = document.getElementById('navRegulationLabel');
const viewer = document.getElementById('viewer');
const side = document.getElementById('side');
const workspaceContext = document.getElementById('workspaceContext');
const resultCount = document.getElementById('resultCount');
const historyCount = document.getElementById('viewerHistoryCount');
const viewerBack = document.getElementById('viewerBack');
const viewerForward = document.getElementById('viewerForward');
const toast = document.getElementById('toast');
let toastTimer;

function notify(message) {
  toast.textContent = message;
  toast.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(function () { toast.hidden = true; }, 4200);
}

function escapeHtml(value) {
  return String(value == null ? '' : value).replace(/[&<>"]/g, function (char) {
    return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[char];
  });
}

function kindLabel(type) { return TYPE_LABELS[type] || 'Onderdeel'; }
function graphFor(id) { return state.graphs.get(id || state.regulation); }
function officialUrl(graph) { return 'https://wetten.overheid.nl/' + graph.regulation.bwb_id; }
function formatted(amount) { return new Intl.NumberFormat('nl-NL').format(amount); }

function compareNodes(left, right) {
  return String(left.number_display || left.number || '').localeCompare(
    String(right.number_display || right.number || ''), 'nl', { numeric: true }
  ) || String(left.title || '').localeCompare(String(right.title || ''), 'nl');
}

function indexGraph(graph) {
  graph.byId = new Map(graph.nodes.map(function (node) { return [node.id, node]; }));
  graph.children = new Map();
  graph.nodes.forEach(function (node) {
    const parent = node.parent || '__root__';
    if (!graph.children.has(parent)) graph.children.set(parent, []);
    graph.children.get(parent).push(node);
  });
  graph.children.forEach(function (children) { children.sort(compareNodes); });
  return graph;
}

async function loadGraph(id) {
  if (state.graphs.has(id)) return state.graphs.get(id);
  const response = await fetch(CATALOG[id].file, { cache: 'no-store' });
  if (!response.ok) throw new Error('De gegevens voor ' + id + ' konden niet worden geladen.');
  const graph = indexGraph(await response.json());
  state.graphs.set(id, graph);
  updateTile(id, graph);
  return graph;
}

function countByType(nodes) {
  return nodes.reduce(function (counts, node) {
    counts[node.type] = (counts[node.type] || 0) + 1;
    return counts;
  }, {});
}

function updateTile(id, graph) {
  const tile = document.querySelector('[data-regulation="' + id + '"]');
  const counts = countByType(graph.nodes);
  tile.querySelectorAll('[data-count]').forEach(function (node) {
    node.textContent = formatted(counts[node.dataset.count] || 0);
  });
  tile.querySelector('.data-status').textContent =
    formatted(graph.nodes.length) + ' juridische onderdelen · actuele bronset';
}

async function loadAllGraphs() {
  try {
    await Promise.all(Object.keys(CATALOG).map(loadGraph));
  } catch (error) {
    document.querySelectorAll('.data-status').forEach(function (node) {
      node.textContent = 'Gegevens konden niet worden geladen.';
    });
    notify(error.message);
  }
}

function nodeTitle(node) {
  const number = node.number_display || node.number || '';
  const title = String(node.title || '').replace(/^\(|\)$/g, '');
  if (node.type === 'article') return 'Artikel ' + number + (title ? ' (' + title + ')' : '');
  if (node.type === 'appendix') return 'Bijlage ' + number + (title ? ' — ' + title : '');
  return (kindLabel(node.type) + ' ' + number + (title ? ' ' + title : '')).trim();
}

function structuralChildren(graph, node) {
  return (graph.children.get(node ? node.id : '__root__') || []).filter(function (child) {
    return STRUCTURAL_TYPES.has(child.type);
  });
}

function rootNodes(graph) {
  return (graph.children.get('__root__') || []).filter(function (node) {
    return node.type === 'chapter' || node.type === 'appendix';
  });
}

function nodeAncestors(graph, node) {
  const ancestors = [];
  let cursor = node;
  while (cursor && cursor.parent) {
    const parent = graph.byId.get(cursor.parent);
    if (!parent) break;
    ancestors.unshift(parent);
    cursor = parent;
  }
  return ancestors;
}

function selectionLabel() {
  if (state.view.kind === 'level') return 'Overzicht ' + kindLabel(state.view.type).toLocaleLowerCase('nl');
  return state.selected ? nodeTitle(state.selected) : graphFor().regulation.name;
}

function saveState() {
  return {
    regulation: state.regulation,
    nodeId: state.selected ? state.selected.id : null,
    view: Object.assign({}, state.view),
    openIds: Array.from(state.openIds)
  };
}

function sameState(left, right) {
  return left.regulation === right.regulation && left.nodeId === right.nodeId
    && left.view.kind === right.view.kind && left.view.type === right.view.type;
}

function recordHistory() {
  const next = saveState();
  const current = state.history[state.historyIndex];
  if (current && sameState(current, next)) return;
  state.history = state.history.slice(0, state.historyIndex + 1);
  state.history.push(next);
  state.historyIndex = state.history.length - 1;
}

function updateHistoryControls() {
  viewerBack.disabled = state.historyIndex <= 0;
  viewerForward.disabled = state.historyIndex < 0 || state.historyIndex >= state.history.length - 1;
  historyCount.textContent = state.history.length ? (state.historyIndex + 1) + ' van ' + state.history.length : '0 van 0';
}

function restoreHistory(offset) {
  const nextIndex = state.historyIndex + offset;
  if (nextIndex < 0 || nextIndex >= state.history.length) return;
  state.historyIndex = nextIndex;
  const item = state.history[nextIndex];
  state.regulation = item.regulation;
  const graph = graphFor();
  state.selected = item.nodeId ? graph.byId.get(item.nodeId) || null : null;
  state.view = Object.assign({}, item.view);
  state.openIds = new Set(item.openIds || []);
  if (state.selected) nodeAncestors(graph, state.selected).forEach(function (node) { state.openIds.add(node.id); });
  renderWorkspace();
}

function makeTreeNode(graph, node, container, depth, forcedOpen) {
  const children = structuralChildren(graph, node);
  const hasChildren = children.length > 0;
  const wrapper = document.createElement('div');
  wrapper.className = 'nav-node';
  const row = document.createElement('div');
  row.className = 'nav-row' + (state.selected && state.selected.id === node.id ? ' selected' : '');
  row.style.paddingLeft = (.25 + depth * .8) + 'rem';

  if (hasChildren) {
    const toggle = document.createElement('button');
    const isOpen = state.openIds.has(node.id) || forcedOpen.has(node.id);
    toggle.className = 'nav-toggle';
    toggle.type = 'button';
    toggle.textContent = isOpen ? '⌄' : '›';
    toggle.setAttribute('aria-label', (isOpen ? 'Sluit ' : 'Open ') + nodeTitle(node));
    toggle.addEventListener('click', function () {
      if (state.openIds.has(node.id)) state.openIds.delete(node.id); else state.openIds.add(node.id);
      renderNavigation();
    });
    row.append(toggle);
  } else {
    const spacer = document.createElement('span');
    spacer.className = 'nav-toggle-spacer';
    spacer.textContent = '·';
    row.append(spacer);
  }

  const title = document.createElement('button');
  title.type = 'button';
  title.className = 'nav-title';
  title.textContent = nodeTitle(node);
  title.addEventListener('click', function () { selectNode(node); });
  row.append(title);
  wrapper.append(row);
  container.append(wrapper);

  if (hasChildren && (state.openIds.has(node.id) || forcedOpen.has(node.id))) {
    const childContainer = document.createElement('div');
    childContainer.className = 'nav-children';
    children.forEach(function (child) {
      makeTreeNode(graph, child, childContainer, depth + 1, forcedOpen);
    });
    wrapper.append(childContainer);
  }
}

function renderNavigation() {
  const graph = graphFor();
  navigationTree.innerHTML = '';
  navRegulationLabel.textContent = graph.regulation.name;
  const forcedOpen = new Set(state.selected ? nodeAncestors(graph, state.selected).map(function (node) { return node.id; }) : []);
  const regulationRow = document.createElement('div');
  regulationRow.className = 'nav-row regulation-row' + (!state.selected && state.view.kind === 'regulation' ? ' selected' : '');
  const regulationButton = document.createElement('button');
  regulationButton.type = 'button';
  regulationButton.className = 'nav-title';
  regulationButton.textContent = graph.regulation.name;
  regulationButton.addEventListener('click', function () { selectRegulation(); });
  regulationRow.append(regulationButton);
  navigationTree.append(regulationRow);
  rootNodes(graph).forEach(function (node) {
    makeTreeNode(graph, node, navigationTree, 0, forcedOpen);
  });
}

function nodeText(graph, node) {
  // Alleen een zelfstandig tekstonderdeel wordt als volledige juridische tekst
  // samengevoegd. Bij een hoofdstuk, afdeling of paragraaf zou het samenvoegen
  // van alle onderliggende leden de artikelkoppen verliezen.
  if (!['article', 'appendix'].includes(node.type)) return node.text || '';
  const descendants = [];
  function visit(parentId) {
    (graph.children.get(parentId) || []).forEach(function (child) {
      if (['member', 'item', 'subparagraph', 'table'].includes(child.type) && child.text) descendants.push(child.text);
      visit(child.id);
    });
  }
  visit(node.id);
  const pieces = [node.text].concat(descendants).filter(Boolean);
  return Array.from(new Set(pieces)).join('\n\n');
}

function createBreadcrumb(graph, node) {
  const trail = node ? nodeAncestors(graph, node).concat(node) : [];
  const container = document.createElement('nav');
  container.className = 'breadcrumb';
  container.setAttribute('aria-label', 'Gekozen plaats in de regeling');
  const regulation = document.createElement('button');
  regulation.type = 'button';
  regulation.textContent = graph.regulation.name;
  regulation.addEventListener('click', function () { selectRegulation(); });
  container.append(regulation);
  trail.forEach(function (item, index) {
    const separator = document.createElement('span');
    separator.textContent = '›';
    separator.className = 'crumb-separator';
    container.append(separator);
    const button = document.createElement('button');
    button.type = 'button';
    button.textContent = nodeTitle(item);
    if (index === trail.length - 1) {
      button.disabled = true;
      button.className = 'current-crumb';
    } else {
      button.addEventListener('click', function () { selectNode(item); });
    }
    container.append(button);
  });
  return container;
}

function structuralList(graph, owner) {
  const children = owner ? structuralChildren(graph, owner) : rootNodes(graph);
  if (!children.length) return null;
  const section = document.createElement('section');
  section.className = 'direct-children';
  const heading = document.createElement('h3');
  heading.textContent = owner ? 'Onderdelen binnen deze keuze' : 'Onderdelen in deze regeling';
  section.append(heading);
  const list = document.createElement('div');
  list.className = 'selection-list';
  children.forEach(function (child) {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'selection-row';
    button.innerHTML = '<span>' + escapeHtml(kindLabel(child.type)) + '</span><strong>' + escapeHtml(nodeTitle(child)) + '</strong>';
    button.addEventListener('click', function () { selectNode(child); });
    list.append(button);
  });
  section.append(list);
  return section;
}

function textBlock(text) {
  const parts = String(text || '').split(/\n{2,}/).map(function (part) { return part.trim(); }).filter(Boolean);
  if (!parts.length) return null;
  const element = document.createElement('div');
  element.className = 'legal-text';
  parts.forEach(function (part) {
    const paragraph = document.createElement('p');
    paragraph.textContent = part;
    element.append(paragraph);
  });
  return element;
}

function renderRegulationView(graph) {
  viewer.innerHTML = '';
  const content = document.createElement('div');
  content.className = 'viewer-content regulation-overview';
  content.innerHTML = '<h2>' + escapeHtml(graph.regulation.name) + '</h2><p>De regeling is gekozen. Kies in kolom 1 een hoofdstuk, afdeling, paragraaf, artikel of bijlage. De volledige gekozen tekst verschijnt steeds hier in kolom 2.</p>';
  const list = structuralList(graph, null);
  if (list) content.append(list);
  viewer.append(content);
  resultCount.textContent = formatted(graph.nodes.length) + ' onderdelen';
}

function renderSelectedView(graph, node) {
  viewer.innerHTML = '';
  viewer.append(createBreadcrumb(graph, node));
  const content = document.createElement('div');
  content.className = 'viewer-content';
  const heading = document.createElement('h2');
  heading.textContent = nodeTitle(node);
  content.append(heading);

  if (node.type === 'article') {
    const actions = document.createElement('div');
    actions.className = 'article-actions';
    const favoriteId = graph.regulation.id + ':' + node.number;
    const favorite = document.createElement('button');
    favorite.type = 'button';
    favorite.className = 'favorite-button';
    favorite.textContent = state.favorites.includes(favoriteId) ? '★ Favoriet' : '☆ Favoriet maken';
    favorite.addEventListener('click', function () { toggleFavorite(favoriteId); });
    actions.append(favorite);
    content.append(actions);
  }

  const text = textBlock(nodeText(graph, node));
  if (text) {
    content.append(text);
  } else if (node.type !== 'article') {
    const notice = document.createElement('p');
    notice.className = 'selection-notice';
    notice.textContent = 'Dit onderdeel ordent de onderstaande onderdelen. Kies een onderdeel om de volledige juridische tekst te lezen.';
    content.append(notice);
  }
  const list = structuralList(graph, node);
  if (list) content.append(list);
  viewer.append(content);
  resultCount.textContent = node.type === 'article' ? '1 artikel' : structuralChildren(graph, node).length + ' onderdelen';
}

function renderLevelView(graph, type) {
  viewer.innerHTML = '';
  const nodes = graph.nodes.filter(function (node) { return node.type === type; }).sort(compareNodes);
  const content = document.createElement('div');
  content.className = 'viewer-content';
  content.innerHTML = '<h2>' + kindLabel(type) + 'overzicht</h2><p>Dit overzicht bevat alle ' + kindLabel(type).toLocaleLowerCase('nl') + 'en in ' + graph.regulation.id + '. Kies een regel om de volledige tekst in deze kolom te openen.</p>';
  const list = document.createElement('div');
  list.className = 'selection-list level-overview';
  nodes.forEach(function (node) {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'selection-row';
    button.innerHTML = '<span>' + escapeHtml(kindLabel(node.type)) + '</span><strong>' + escapeHtml(nodeTitle(node)) + '</strong>';
    button.addEventListener('click', function () { selectNode(node); });
    list.append(button);
  });
  content.append(list);
  viewer.append(content);
  resultCount.textContent = formatted(nodes.length) + ' onderdelen';
}

function renderSide(graph) {
  side.innerHTML = '';
  const selection = state.selected;
  const title = document.createElement('div');
  title.className = 'side-title';
  title.textContent = state.view.kind === 'level' ? kindLabel(state.view.type) + 'overzicht' : selection ? nodeTitle(selection) : graph.regulation.name;
  side.append(title);
  const context = document.createElement('p');
  context.className = 'side-context';
  context.textContent = selection
    ? 'Deze informatie hoort bij ' + nodeTitle(selection) + '. De volledige gekozen juridische tekst staat in kolom 2.'
    : 'Deze informatie hoort bij de gekozen regeling. De juridische inhoud staat in kolom 2.';
  side.append(context);

  if (selection && selection.type === 'article') {
    const actions = document.createElement('div');
    actions.className = 'side-actions';
    [
      ['Nota van toelichting', 'De NvT-koppeling wordt in GUI2 pas aangesloten nadat de weergave van de drie kolommen is goedgekeurd.'],
      ['Artikelhistorie', 'De artikelhistorie wordt in GUI2 pas aangesloten nadat de weergave van de drie kolommen is goedgekeurd.']
    ].forEach(function (item) {
      const button = document.createElement('button');
      button.type = 'button';
      button.textContent = item[0];
      button.addEventListener('click', function () { notify(item[1]); });
      actions.append(button);
    });
    side.append(actions);
  }

  const source = document.createElement('a');
  source.className = 'source-link';
  source.href = officialUrl(graph);
  source.target = '_blank';
  source.rel = 'noreferrer';
  source.textContent = 'Open de officiële regeling op wetten.nl';
  side.append(source);
  const status = document.createElement('div');
  status.className = 'source-status';
  status.textContent = formatted(graph.nodes.length) + ' juridische onderdelen uit de geladen bronset.';
  side.append(status);
}

function renderWorkspace() {
  const graph = graphFor();
  if (!graph) return;
  workspaceContext.textContent = graph.regulation.id + ' · ' + selectionLabel();
  renderNavigation();
  if (state.view.kind === 'level') renderLevelView(graph, state.view.type);
  else if (state.selected) renderSelectedView(graph, state.selected);
  else renderRegulationView(graph);
  renderSide(graph);
  updateHistoryControls();
}

function showWorkspace() {
  homeView.hidden = true;
  workspace.hidden = false;
  workspace.scrollIntoView({ behavior: 'smooth', block: 'start' });
}

function selectRegulation(record) {
  state.selected = null;
  state.view = { kind: 'regulation' };
  if (record !== false) recordHistory();
  renderWorkspace();
}

function selectNode(node, record) {
  const graph = graphFor();
  state.selected = node;
  state.view = { kind: 'node' };
  nodeAncestors(graph, node).forEach(function (parent) { state.openIds.add(parent.id); });
  if (structuralChildren(graph, node).length) state.openIds.add(node.id);
  if (record !== false) recordHistory();
  renderWorkspace();
}

function selectLevel(type, record) {
  state.selected = null;
  state.view = { kind: 'level', type: type };
  if (record !== false) recordHistory();
  renderWorkspace();
}

function toggleFavorite(id) {
  state.favorites = state.favorites.includes(id)
    ? state.favorites.filter(function (item) { return item !== id; })
    : state.favorites.concat(id);
  document.getElementById('favoriteCount').textContent = state.favorites.length ? state.favorites.length + ' bewaard' : 'Nog geen favorieten';
  renderWorkspace();
  notify(state.favorites.includes(id) ? 'Artikel toegevoegd aan Favorieten.' : 'Artikel verwijderd uit Favorieten.');
}

async function openRegulation(id, level) {
  try {
    await loadGraph(id);
    state.regulation = id;
    state.openIds = new Set();
    showWorkspace();
    if (!level || level === 'regulation') selectRegulation(); else selectLevel(level);
  } catch (error) {
    notify(error.message);
  }
}

function globalSearch() {
  const query = document.getElementById('searchInput').value.trim().toLocaleLowerCase('nl');
  const scope = document.getElementById('searchScope').value;
  const resultBox = document.getElementById('searchResults');
  if (!query) {
    resultBox.innerHTML = '';
    return;
  }
  const graphs = scope === 'ALL' ? Array.from(state.graphs.values()) : [graphFor(scope)].filter(Boolean);
  const results = graphs.flatMap(function (graph) {
    return graph.nodes
      .filter(function (node) { return STRUCTURAL_TYPES.has(node.type); })
      .filter(function (node) {
        return (String(node.number || '') + ' ' + String(node.title || '') + ' ' + String(node.text || '')).toLocaleLowerCase('nl').includes(query);
      })
      .map(function (node) { return { graph: graph, node: node }; });
  }).sort(function (left, right) {
    return compareNodes(left.node, right.node);
  }).slice(0, 20);

  resultBox.innerHTML = '';
  if (!results.length) {
    resultBox.innerHTML = '<p>Geen resultaat in de geladen BAL- en BKL-gegevens. Probeer een woord uit de regeling of een artikelnummer.</p>';
    return;
  }
  results.forEach(function (item) {
    const button = document.createElement('button');
    button.className = 'search-result';
    button.type = 'button';
    button.innerHTML = '<strong>' + item.graph.regulation.id + ' · ' + escapeHtml(nodeTitle(item.node)) + '</strong><span>' + escapeHtml(kindLabel(item.node.type)) + ' · open volledige tekst</span>';
    button.addEventListener('click', function () {
      state.regulation = item.graph.regulation.id;
      state.openIds = new Set();
      showWorkspace();
      selectNode(item.node);
    });
    resultBox.append(button);
  });
}

document.querySelectorAll('[data-regulation]').forEach(function (tile) {
  tile.addEventListener('click', function (event) {
    const target = event.target.closest('[data-open]');
    openRegulation(tile.dataset.regulation, target ? target.dataset.open : 'regulation');
  });
});
document.getElementById('globalSearch').addEventListener('submit', function (event) {
  event.preventDefault();
  globalSearch();
});
document.getElementById('searchInput').addEventListener('input', globalSearch);
document.getElementById('collapseButton').addEventListener('click', function () {
  state.openIds.clear();
  renderNavigation();
});
viewerBack.addEventListener('click', function () { restoreHistory(-1); });
viewerForward.addEventListener('click', function () { restoreHistory(1); });
document.getElementById('viewerReset').addEventListener('click', function () { selectRegulation(); });
document.querySelectorAll('[data-action]').forEach(function (button) {
  button.addEventListener('click', function () {
    const action = button.dataset.action;
    if (action === 'home') {
      workspace.hidden = true;
      homeView.hidden = false;
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }
    if (action === 'favorites') {
      notify(state.favorites.length ? 'Favorieten in GUI2: ' + state.favorites.join(', ') + '.' : 'Nog geen favorieten. Open een artikel en kies “Favoriet maken”.');
      return;
    }
    if (action === 'recent') {
      document.getElementById('searchInput').value = state.recents[0];
      globalSearch();
      notify('De meest recente zoekopdracht staat klaar in het zoekveld.');
      return;
    }
    if (action === 'appendices') {
      openRegulation('BAL', 'appendix');
      return;
    }
    notify('GUI2: “' + button.textContent.trim() + '” blijft in deze afzonderlijke proefomgeving zichtbaar; de bestaande functie wordt pas na uw beoordeling aangesloten.');
  });
});

loadAllGraphs();
