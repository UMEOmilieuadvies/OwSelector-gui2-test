import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('..', import.meta.url));
const css = readFileSync(resolve(root, 'gui2', 'app', 'css', 'app.css'), 'utf8');

function requireRule(fragment, description) {
  if (!css.includes(fragment)) {
    throw new Error(`GUI2-layoutcontrole: ${description}`);
  }
}

function requirePattern(pattern, description) {
  if (!pattern.test(css)) {
    throw new Error(`GUI2-layoutcontrole: ${description}`);
  }
}

// Desktop gebruikt vaste kolommen met eigen paneelscroll. Als browserzoom de
// effectieve hoogte te klein maakt, moet dezelfde responsieve route als bij
// een smal scherm actief worden: gewone paginascroll en gestapelde panelen.
requireRule(
  '@media (max-width: 980px), (max-height: 760px) {',
  'de zoom-/hoogtegrens voor de responsieve scrollweergave ontbreekt.',
);
requirePattern(
  /overflow-x:\s*hidden;\s*overflow-y:\s*auto;/,
  'de responsieve pagina laat verticale scroll niet expliciet toe.',
);
requireRule(
  'body:not(.helpPage){display:block}',
  'de panelen worden bij beperkte ruimte niet onder elkaar gezet.',
);
requireRule(
  'body:not(.helpPage) .workspace{display:grid;grid-template-columns:minmax(0,1fr);',
  'het werkvlak wordt bij beperkte ruimte niet naar één kolom geschakeld.',
);

console.log('GUI2-layoutcontrole: zoom en smalle vensters schakelen naar toegankelijke paginascroll.');
