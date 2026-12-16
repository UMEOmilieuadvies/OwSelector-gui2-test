import { access, readFile } from 'node:fs/promises';
import { resolve } from 'node:path';

const root = resolve(import.meta.dirname, '..', 'gui2');
const app = resolve(root, 'app');
const regulations = [
  ['OW', 'ow_legal_graph.json'], ['BAL', 'bal_legal_graph.json'],
  ['BBL', 'bbl_legal_graph.json'], ['BKL', 'bkl_legal_graph.json'],
  ['OB', 'ob_legal_graph.json'], ['OR', 'or_legal_graph.json'],
  ['IWO', 'iwo_legal_graph.json'], ['IBO', 'ibo_legal_graph.json'],
  ['IRO', 'iro_legal_graph.json'], ['BBK', 'bbk_legal_graph.json'],
  ['RBK', 'rbk_legal_graph.json'], ['RBRG', 'rbrg_legal_graph.json']
];

const paths = {
  home: resolve(root, 'index.html'),
  homeScript: resolve(root, 'gui2.js'),
  homeCss: resolve(root, 'gui2.css'),
  appIndex: resolve(app, 'index.html'),
  appScript: resolve(app, 'js', 'app.js'),
  appConfig: resolve(app, 'js', 'app-config.js'),
  appCss: resolve(app, 'css', 'app.css'),
  license: resolve(root, '..', 'LICENSE'),
  versionFile: resolve(root, '..', 'VERSION'),
  release: resolve(app, 'release.json'),
  notes: resolve(app, 'data', 'article_notes.json'),
  nvtIndex: resolve(app, 'data', 'nvt', 'integrated_index.json')
};
const contents = Object.fromEntries(await Promise.all(Object.entries(paths).map(async ([name, path]) => [name, await readFile(path, 'utf8')])));
const version = contents.appConfig.match(/version:'([^']+)'/)?.[1] || '';

if (!version || !contents.home.includes(`gui2.js?revision=${version}`)) {
  throw new Error('De GUI2-beginpagina gebruikt geen versiespecifieke script-URL; een cache-mix is daardoor mogelijk.');
}
if (contents.versionFile.trim() !== version) {
  throw new Error('VERSION en de werkelijke GUI2-versie lopen uiteen.');
}
if (JSON.parse(contents.release).version !== version) {
  throw new Error('release.json en de werkelijke GUI2-versie lopen uiteen.');
}
if (!contents.license.includes('GNU AFFERO GENERAL PUBLIC LICENSE')) {
  throw new Error('De AGPL-licentie voor de eigen GUI2-programmatuur ontbreekt.');
}

for (const [id, file] of regulations) {
  if (!contents.appConfig.includes(`id:'${id}'`) || !contents.appConfig.includes(`file:'${file}'`)) {
    throw new Error(`${id}: ontbreekt in de zelfstandige GUI2-regelingcatalogus.`);
  }
  if (!contents.homeScript.includes(`id: '${id}'`) || !contents.homeScript.includes(`file: 'app/data/graph/${file}'`)) {
    throw new Error(`${id}: ontbreekt op de GUI2-beginpagina.`);
  }
}
if ((contents.appConfig.match(/\bid:'/g) || []).length !== regulations.length) {
  throw new Error('De GUI2-regelingcatalogus bevat een dubbele of onvolledige regeling.');
}
if (!contents.appIndex.includes('← Terug naar overzicht') || !contents.appIndex.includes('href="../index.html"')) {
  throw new Error('De terugknop naar het GUI2-overzicht ontbreekt op de tweede pagina.');
}
if (!contents.home.includes('homeSearchInput') || !contents.home.includes('homeRecentList') || !contents.home.includes('homeFavoritesList')) {
  throw new Error('De beginpagina mist zoeken, recente zoekopdrachten of favorieten.');
}
if (!contents.home.includes('maxlength="60"') || !contents.home.includes('homeRecentToggle') || !contents.home.includes('homeFavoritesToggle') || !contents.home.includes('homeCollectionConfirm')) {
  throw new Error('De beginpagina mist de zoeklimiet, beide persoonlijke knoppen of de bevestigingsvraag voor grote resultaten.');
}
for (const id of ['regulationTiles-laws', 'regulationTiles-amvbs', 'regulationTiles-regulations']) {
  if (!contents.home.includes(`id="${id}"`)) throw new Error(`De beginpagina mist de rij ${id}.`);
}
if (!contents.homeScript.includes("category: 'laws'") || !contents.homeScript.includes("category: 'amvbs'") || !contents.homeScript.includes("category: 'regulations'")) {
  throw new Error('De beginpagina deelt de regelingen niet in wetten, AMvB’s en regelingen in.');
}
if (!contents.homeScript.includes("const regulationId = typeof regulation === 'string' ? regulation : regulation?.id;")) {
  throw new Error('De aantalknoppen kunnen een regelingcode niet betrouwbaar naar de bijbehorende brondata vertalen.');
}
if (!contents.homeScript.includes("const COLLECTION_CONFIRM_THRESHOLD = 50;") || !contents.homeScript.includes("count > COLLECTION_CONFIRM_THRESHOLD")) {
  throw new Error('GUI2 vraagt niet uitsluitend boven 50 paragrafen of artikelen om bevestiging.');
}
if (!contents.homeCss.includes('.homeDialogActions .primary:hover:not(:disabled), .homeDialogActions .primary:focus-visible { color: #fff; background: #0b4f91;')) {
  throw new Error('De bevestigingsknop voor grote resultaten behoudt onvoldoende contrast bij hover of focus.');
}
if (!contents.home.includes('class="homeSavedMenu"') || !contents.homeCss.includes('.homeSavedPanel { position: absolute;') || !contents.homeCss.includes('.homeSavedPanel[hidden] { display: none; }')) {
  throw new Error('Recente zoekopdrachten en favorieten zijn geen afzonderlijke uitklaplijsten.');
}
if (/name: '[^']*\([A-Z]{2,5}(?:\s+\d{4})?\)'/.test(contents.homeScript)) {
  throw new Error('De beginpagina toont nog afkortingen van regelingen.');
}
if (!contents.homeScript.includes("const HISTORY_KEY = 'owz_gui2_history'") || !contents.homeScript.includes("const FAVORITES_KEY = 'owz_gui2_favorites'")) {
  throw new Error('De beginpagina gebruikt niet dezelfde eigen GUI2-browseropslag als de toepassing.');
}
if (!contents.appConfig.includes("favoritesKey:'owz_gui2_favorites'") || !contents.appConfig.includes("environment:'gui2'")) {
  throw new Error('De toepassing heeft geen eigen GUI2-opslag of omgeving.');
}
if (!contents.appScript.includes('const HAS_BACKEND=Boolean(SUPABASE_URL&&SUPABASE_KEY)')) {
  throw new Error('De zelfstandige lokale favorietenmodus ontbreekt.');
}
if (!contents.appScript.includes("params.get('niveau')") || !contents.appScript.includes('openGui2Collection') || !contents.appScript.includes('data-gui2-collection-result')) {
  throw new Error('De aantalknoppen van GUI2 openen niet aantoonbaar in de bestaande tweede kolom.');
}
if (!contents.appScript.includes('state.navigation.selected=n;expandPath(n);renderNavigation()')) {
  throw new Error('Een keuze in kolom 2 klapt de bijbehorende regeling niet aantoonbaar open in kolom 1.');
}
if (!contents.appScript.includes('directSource=directSearchText(n)') || !contents.appScript.includes('matchingSearchWords(term,directWords)')) {
  throw new Error('Zoektreffers worden niet aantoonbaar op unieke zichtbare tekstonderdelen geteld.');
}
if (!contents.appScript.includes('searchHighlight:{articleId:nid(n),query:searchQuery}') || !contents.appScript.includes('function renderSearchHighlightedText') || !contents.appCss.includes('.searchTextHighlight')) {
  throw new Error('Zoektekst wordt niet aantoonbaar gemarkeerd nadat een resultaat is geopend.');
}
if (!contents.appCss.includes('#viewer>.regulationOverview,#viewer>.resultList,#viewer>.searchGroupedResults,#viewer>.gui2Collection{flex:1 1 auto;min-height:0;overflow:auto;padding:10px}')) {
  throw new Error('Overzichtslijsten én gegroepeerde zoekresultaten in kolom 2 hebben geen begrensde verticale scrollcontainer.');
}
if (!contents.appCss.includes('.searchGroupedResults{display:flex;flex-direction:column;gap:12px}.searchResultGroup{flex:0 0 auto;')) {
  throw new Error('Gegroepeerde zoekresultaten behouden niet aantoonbaar hun intrinsieke rijhoogte.');
}
if (!contents.appCss.includes('.panel>.scroll{flex:1 1 auto;min-height:0}')) {
  throw new Error('De kolommen hebben geen begrensde flexhoogte voor verticaal scrollen.');
}
if (!contents.appCss.includes('.workspace') || !contents.appCss.includes('.navPanel') || !contents.appCss.includes('.viewerPanel') || !contents.appCss.includes('.sidePanel')) {
  throw new Error('De bewezen drieluikopmaak ontbreekt.');
}

const publicSource = Object.values(contents).join('\n');
if (/(?:https?:)?\/\/[^\s'"`]*(?:supabase\.co|owselector-test|umeomilieuadvies\.github\.io\/OwSelector\/)/i.test(publicSource)) {
  throw new Error('GUI2 bevat een verboden koppeling met Supabase, test of productie.');
}
if (/__OWZ_[A-Z_]+__|__[A-Z_]+__/.test(publicSource)) {
  throw new Error('Een gegenereerde GUI2-pagina bevat nog een niet ingevulde opmaakmarker.');
}

const notes = JSON.parse(contents.notes);
const notesByRegulation = notes.regulations || {};
const nvtIndex = JSON.parse(contents.nvtIndex);
const nvtById = new Map((nvtIndex.regulations || []).map(item => [item.id, item]));
let totalNodes = 0;
let totalArticles = 0;

for (const [id, file] of regulations) {
  const graphPath = resolve(app, 'data', 'graph', file);
  const graph = JSON.parse(await readFile(graphPath, 'utf8'));
  const serialized = JSON.stringify(graph);
  const articles = graph.nodes.filter(node => node.type === 'article');
  totalNodes += graph.nodes.length;
  totalArticles += articles.length;
  if (!graph.nodes.length || !articles.length) throw new Error(`${id}: geen volledige juridische bronkopie.`);
  if (/source_xml|"parser"|[A-Z]:\\\\(?:Users|OwSelector|Dropbox|Codex|test-werkmap)/i.test(serialized)) {
    throw new Error(`${id}: bronkopie bevat lokale bouwmetadata.`);
  }
  const noteRecords = notesByRegulation[id];
  if (!noteRecords) throw new Error(`${id}: artikel-NvT ontbreekt.`);
  const availableArticles = new Set(Object.keys(noteRecords).filter(key => key !== 'appendices'));
  const missingNotes = [...new Set(articles.map(article => String(article.number || article.number_display || '').trim()).filter(Boolean))]
    .filter(number => !availableArticles.has(number));
  if (missingNotes.length) throw new Error(`${id}: artikel-NvT mist ${missingNotes.slice(0, 8).join(', ')}${missingNotes.length > 8 ? '…' : ''}.`);
  const nvt = nvtById.get(id);
  if (!nvt) throw new Error(`${id}: geïntegreerde NvT-index ontbreekt.`);
  await access(resolve(app, 'data', 'nvt', 'integrated', nvt.file));
  console.log(`${id}: ${graph.nodes.length} juridische knopen, ${articles.length} artikelen, NvT en bronkopie gecontroleerd.`);
}

for (const page of ['article-notes.html', 'historie.html', 'nvt.html', 'regelgeving-historie.html', 'help.html', 'qna.html']) {
  await access(resolve(app, page));
}

const balGraph = JSON.parse(await readFile(resolve(app, 'data', 'graph', 'bal_legal_graph.json'), 'utf8'));
const balById = new Map(balGraph.nodes.map(node => [String(node.id), node]));
const balArticle324 = balGraph.nodes.find(node => node.type === 'article' && String(node.number || '') === '3.24');
const directSearchWords = node => new Set(`${node.number || ''} ${node.title || ''} ${node.text || ''}`.toLocaleLowerCase('nl-NL').match(/[\p{L}\p{N}.]+/gu) || []);
const articleOwner = node => {
  let current = node;
  const seen = new Set();
  while (current && !seen.has(current.id)) {
    seen.add(current.id);
    if (current.type === 'article') return current;
    current = balById.get(String(current.parent || ''));
  }
  return null;
};
const bal324Hits = balGraph.nodes.filter(node => articleOwner(node)?.id === balArticle324?.id && ['gevaarlijke', 'stoffen'].every(term => directSearchWords(node).has(term)));
if (!balArticle324 || bal324Hits.length !== 9 || directSearchWords(balArticle324).has('gevaarlijke')) {
  throw new Error('BAL artikel 3.24: de regressieproef voor unieke zichtbare treffers faalt.');
}

console.log(`GUI2: ${regulations.length} regelingen, ${totalNodes} juridische knopen en ${totalArticles} artikelen volledig zelfstandig gecontroleerd.`);
