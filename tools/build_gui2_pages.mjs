import { readFile, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';

const root = resolve(import.meta.dirname, '..', 'gui2');
const appRoot = resolve(root, 'app');
const guiCss = await readFile(resolve(root, 'gui2.css'), 'utf8');
const version = (await readFile(resolve(root, '..', 'VERSION'), 'utf8')).trim();
if (!/^0\.\d+\.\d+[a-z]*-gui2-test$/.test(version)) {
  throw new Error(`VERSION bevat geen geldige GUI2-testversie: ${version || '(leeg)'}.`);
}
const appConfigPath = resolve(appRoot, 'js', 'app-config.js');
const appConfig = await readFile(appConfigPath, 'utf8');
if ((appConfig.match(/version:'[^']+'/g) || []).length !== 1) {
  throw new Error('app-config.js moet precies één versieveld bevatten.');
}
await writeFile(appConfigPath, appConfig.replace(/version:'[^']+'/, `version:'${version}'`), 'utf8');

async function render(directory, templateName, outputName, replacements) {
  let html = await readFile(resolve(directory, templateName), 'utf8');
  for (const [marker, value] of Object.entries(replacements)) html = html.replaceAll(marker, value);
  if (/__[A-Z_]+__/.test(html)) throw new Error(`${templateName}: niet alle opmaakmarkeringen zijn ingevuld.`);
  await writeFile(resolve(directory, outputName), html, 'utf8');
  console.log(`${outputName}: gebouwd.`);
}

await render(root, 'index.template.html', 'index.html', { '__GUI2_CSS__': guiCss, '__GUI2_VERSION__': version });
await render(root, 'article-notes.template.html', 'article-notes.html', {});

const appReplacements = {
  '__OWZ_VERSION__': version,
  '__OWZ_FAVORITES_STORAGE__': 'in deze GUI2-browser opgeslagen',
  '__OWZ_ENVIRONMENT_LABEL__': 'zelfstandige GUI2-testomgeving'
};
for (const name of ['index', 'article-notes', 'historie', 'nvt', 'regelgeving-historie', 'help', 'qna']) {
  await render(appRoot, `${name}.template.html`, `${name}.html`, appReplacements);
}

await writeFile(resolve(appRoot, 'release.json'), JSON.stringify({
  version,
  user_notes: []
}, null, 2) + '\n', 'utf8');
console.log('release.json: gebouwd.');
