import { readdir, readFile, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';

const graphDirectory = resolve(import.meta.dirname, '..', 'gui2', 'app', 'data', 'graph');

for (const filename of (await readdir(graphDirectory)).filter(name => name.endsWith('.json')).sort()) {
  const path = resolve(graphDirectory, filename);
  const graph = JSON.parse(await readFile(path, 'utf8'));
  delete graph.source_xml;
  delete graph.parser;
  delete graph.validation_issues;
  await writeFile(path, JSON.stringify(graph), 'utf8');
  console.log(`${filename}: lokale bouwmetadata verwijderd.`);
}
