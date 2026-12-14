import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';

const root = resolve(import.meta.dirname, '..', 'gui2', 'data');
const manifest = JSON.parse(await readFile(resolve(root, 'manifest.json'), 'utf8'));
const expected = new Map([['BAL', 12886], ['BKL', 4645]]);
const interfaceFiles = await Promise.all([
  readFile(resolve(root, '..', 'index.html'), 'utf8'),
  readFile(resolve(root, '..', 'index.template.html'), 'utf8'),
  readFile(resolve(root, '..', 'gui2.js'), 'utf8'),
  readFile(resolve(root, '..', 'gui2.css'), 'utf8'),
  readFile(resolve(root, '..', 'article-notes.html'), 'utf8'),
  readFile(resolve(root, '..', 'article-notes.template.html'), 'utf8'),
  readFile(resolve(root, '..', 'article-notes.js'), 'utf8'),
  readFile(resolve(root, '..', 'article-notes.css'), 'utf8')
]);
const publicPages = [interfaceFiles[0], interfaceFiles[4]];
const notes = JSON.parse(await readFile(resolve(root, 'article_notes.json'), 'utf8'));
const expectedNotes = new Map([['BAL', [2545, 3276]], ['BKL', [785, 385]]]);

for (const regulation of manifest.regulations) {
  const graph = JSON.parse(await readFile(resolve(root, regulation.file), 'utf8'));
  const serialized = JSON.stringify(graph);
  const articleCount = graph.nodes.filter(node => node.type === 'article').length;
  if (graph.regulation.id !== regulation.id) throw new Error(`${regulation.id}: regelingscode is inconsistent.`);
  if (graph.nodes.length !== regulation.node_count || graph.nodes.length !== expected.get(regulation.id)) {
    throw new Error(`${regulation.id}: verwacht ${expected.get(regulation.id)} knopen, vond ${graph.nodes.length}.`);
  }
  if (!articleCount) throw new Error(`${regulation.id}: geen artikelen aanwezig.`);
  if (/source_xml|parser|glossary|[A-Z]:\\/.test(serialized)) {
    throw new Error(`${regulation.id}: GUI2-kopie bevat niet-publiceerbare broninformatie.`);
  }
  console.log(`${regulation.id}: ${graph.nodes.length} juridische knopen, ${articleCount} artikelen, bronkopie schoon.`);
}

const noteRegulations = notes.regulations || {};
if (Object.keys(noteRegulations).sort().join(',') !== 'BAL,BKL') {
  throw new Error('GUI2-NvT-cache bevat andere of ontbrekende regelingen.');
}
for (const [regulation, [articleCount, noteCount]] of expectedNotes) {
  const records = noteRegulations[regulation];
  const foundNotes = Object.values(records).reduce((count, record) => count + (record.notes?.length || 0), 0);
  if (Object.keys(records).length !== articleCount || foundNotes !== noteCount) {
    throw new Error(`${regulation}: NvT-cache is onvolledig (${Object.keys(records).length}/${foundNotes}).`);
  }
  const entry = manifest.regulations.find(item => item.id === regulation);
  const graph = JSON.parse(await readFile(resolve(root, entry.file), 'utf8'));
  const articles = new Set(graph.nodes.filter(node => node.type === 'article').map(node => String(node.number)));
  const missing = [...articles].filter(article => !Object.hasOwn(records, article));
  const unexpected = Object.keys(records).filter(article => article !== 'appendices' && !articles.has(article));
  if (missing.length || unexpected.length) {
    throw new Error(`${regulation}: NvT-cache past niet eenduidig bij de juridische bronkopie (ontbrekend: ${missing.join(', ') || 'geen'}; onverwacht: ${unexpected.join(', ') || 'geen'}).`);
  }
  console.log(`${regulation}: ${articleCount} NvT-artikelen, ${noteCount} officiële passages.`);
}

const interfaceSource = interfaceFiles.join('\n');
if (/(?:https?:)?\/\/[^\s'"`]*(?:supabase\.co|owselector-test|owselector\/)|\bOWZ_CONFIG\b/i.test(interfaceSource)) {
  throw new Error('GUI2 bevat een verboden koppeling met Supabase, test of productie.');
}
if (!/owz_gui2_favorites/.test(interfaceSource) || !/owz_gui2_search_history/.test(interfaceSource)) {
  throw new Error('GUI2 gebruikt geen eigen, gescheiden browseropslag.');
}
if (publicPages.some(page => /<link\s+rel=["']stylesheet["']/i.test(page) || /__(?:GUI2_CSS|ARTICLE_NOTES_CSS)__/.test(page))) {
  throw new Error('GUI2-pagina gebruikt nog een externe of onvolledig ingebedde stylesheet.');
}
if (publicPages.some(page => !/<style>\s*:root\s*\{/i.test(page))) {
  throw new Error('GUI2-pagina bevat geen volledige ingebedde basisopmaak.');
}
console.log('GUI2: geen koppeling met test, productie of Supabase; eigen browseropslag gecontroleerd.');
