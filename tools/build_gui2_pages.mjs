import { readFile, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';

const root = resolve(import.meta.dirname, '..', 'gui2');
const appRoot = resolve(root, 'app');
const guiCss = await readFile(resolve(root, 'gui2.css'), 'utf8');
const version = '0.8.0-gui2-test';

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
  user_notes: [
    'Recente zoekopdrachten en favorieten openen nu als uitklaplijsten.',
    'Bij maximaal 50 paragrafen of artikelen opent de lijst direct; daarboven vraagt de toepassing eerst om bevestiging.'
  ]
}, null, 2) + '\n', 'utf8');
console.log('release.json: gebouwd.');
