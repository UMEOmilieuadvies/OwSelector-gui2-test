import { readFile, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';

const root = resolve(import.meta.dirname, '..', 'gui2');
const guiCss = await readFile(resolve(root, 'gui2.css'), 'utf8');
const notesCss = await readFile(resolve(root, 'article-notes.css'), 'utf8');

const pages = [
  ['index.template.html', 'index.html', { '__GUI2_CSS__': guiCss }],
  ['article-notes.template.html', 'article-notes.html', { '__GUI2_CSS__': guiCss, '__ARTICLE_NOTES_CSS__': notesCss }]
];

for (const [templateName, outputName, replacements] of pages) {
  let html = await readFile(resolve(root, templateName), 'utf8');
  for (const [marker, value] of Object.entries(replacements)) html = html.replace(marker, value);
  if (/__[A-Z_]+__/.test(html)) throw new Error(`${templateName}: niet alle opmaakmarkeringen zijn ingevuld.`);
  await writeFile(resolve(root, outputName), html, 'utf8');
  console.log(`${outputName}: zelfstandige opmaak ingebed.`);
}
