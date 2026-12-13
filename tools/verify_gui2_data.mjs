import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';

const root = resolve(import.meta.dirname, '..', 'gui2', 'data');
const manifest = JSON.parse(await readFile(resolve(root, 'manifest.json'), 'utf8'));
const expected = new Map([['BAL', 12886], ['BKL', 4645]]);
const interfaceFiles = await Promise.all([
  readFile(resolve(root, '..', 'index.html'), 'utf8'),
  readFile(resolve(root, '..', 'gui2.js'), 'utf8'),
  readFile(resolve(root, '..', 'gui2.css'), 'utf8')
]);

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

const interfaceSource = interfaceFiles.join('\n');
if (/(?:https?:)?\/\/[^\s'"`]*(?:supabase\.co|owselector-test|owselector\/)|\bOWZ_CONFIG\b/i.test(interfaceSource)) {
  throw new Error('GUI2 bevat een verboden koppeling met Supabase, test of productie.');
}
if (!/owz_gui2_favorites/.test(interfaceSource) || !/owz_gui2_search_history/.test(interfaceSource)) {
  throw new Error('GUI2 gebruikt geen eigen, gescheiden browseropslag.');
}
console.log('GUI2: geen koppeling met test, productie of Supabase; eigen browseropslag gecontroleerd.');
