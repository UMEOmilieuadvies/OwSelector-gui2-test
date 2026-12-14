# Omgevingswet Zoeker — GUI2-testsite

Dit is een zelfstandige proefomgeving voor de nieuwe tegelgestuurde interface van de Omgevingswet Zoeker.

De site bevat uitsluitend de volledig uitgewerkte actuele juridische bronkopieën voor:

- Besluit activiteiten leefomgeving (BAL): 12.886 juridische onderdelen, 2.544 artikelen;
- Besluit kwaliteit leefomgeving (BKL): 4.645 juridische onderdelen, 784 artikelen.

Daarnaast bevat GUI2 een eigen, vastgelegde officiële NvT-cache voor BAL en BKL. De knop **Nota van toelichting** bij een artikel opent een zelfstandige pagina met de gekoppelde artikelsgewijze toelichting en een link naar de officiële vindplaats.

## Afbakening

Deze repository is gescheiden van zowel de bestaande testomgeving als productie. Er zijn geen Supabase-sleutels, omgevingsinstellingen, favorieten of productiegegevens opgenomen. Favorieten en recente zoekopdrachten bestaan uitsluitend in de lokale browseropslag met eigen GUI2-sleutels.

De site is statisch. De bestanden in `gui2/data/` zijn een geschoonde momentopname van de juridische graaf: bronpaden en technische importmetadata zijn verwijderd. De interface leest uitsluitend die lokale bronkopieën.

De openbare pagina’s krijgen hun opmaak bij de bouw rechtstreeks ingebed. Zo blijft de volledige GUI2-weergave beschikbaar wanneer een browser een los stylesheet-bestand blokkeert of nog een oude versie cachet. De bronbestanden blijven leesbaar in `gui2/*.css`; `tools/build_gui2_pages.mjs` maakt daaruit de publiceerbare pagina’s.

Na de regelingkeuze toont GUI2 dezelfde hoofdindeling als de bestaande zoeker: navigatie in kolom 1, tekst in kolom 2 en context in kolom 3. BAL en BKL zijn inhoudelijk aanwezig, inclusief de eigen officiële NvT-cache. Terugverwijzingen, tabellen en artikelhistorie worden pas toegevoegd wanneer GUI2 daar een eigen, gecontroleerde index voor heeft; de interface doet niet alsof die gegevens nu al aanwezig zijn.

## Controle

Voor iedere publicatie draait GitHub Actions:

```text
node --check gui2/gui2.js
node tools/verify_gui2_data.mjs
```

De tweede controle verifieert dat BAL en BKL de verwachte aantallen bevatten, dat de openbare bronkopieën en NvT-cache volledig zijn, en dat de GUI geen koppeling met test, productie of Supabase bevat.
