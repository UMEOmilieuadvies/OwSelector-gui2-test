# Omgevingswet Zoeker — GUI2-testsite

Dit is een zelfstandige proefomgeving voor de nieuwe tegelgestuurde interface van de Omgevingswet Zoeker.

De site bevat volledig uitgewerkte actuele juridische bronkopieën voor twaalf regelingen:

- Omgevingswet;
- Besluit activiteiten leefomgeving;
- Besluit bouwwerken leefomgeving;
- Besluit kwaliteit leefomgeving;
- Omgevingsbesluit;
- Omgevingsregeling;
- Invoeringswet Omgevingswet;
- Invoeringsbesluit Omgevingswet;
- Invoeringsregeling Omgevingswet;
- Besluit bodemkwaliteit;
- Regeling bodemkwaliteit 2022;
- Regeling beoordeling reinigbaarheid grond.

Daarnaast bevat GUI2 een eigen, vastgelegde officiële NvT-cache. De knop **Nota van toelichting** bij een artikel opent een zelfstandige pagina met de gekoppelde artikelsgewijze toelichting en een link naar de officiële vindplaats.

## Afbakening

Deze repository is gescheiden van zowel de bestaande testomgeving als productie. Er zijn geen Supabase-sleutels, omgevingsinstellingen, favorieten of productiegegevens opgenomen. Favorieten en recente zoekopdrachten bestaan uitsluitend in de lokale browseropslag met eigen GUI2-sleutels.

De site is statisch. De bestanden in `gui2/data/` zijn een geschoonde momentopname van de juridische graaf: bronpaden en technische importmetadata zijn verwijderd. De interface leest uitsluitend die lokale bronkopieën.

De openbare pagina’s krijgen hun opmaak bij de bouw rechtstreeks ingebed. Zo blijft de volledige GUI2-weergave beschikbaar wanneer een browser een los stylesheet-bestand blokkeert of nog een oude versie cachet. De bronbestanden blijven leesbaar in `gui2/*.css`; `tools/build_gui2_pages.mjs` maakt daaruit de publiceerbare pagina’s.

Na de regelingkeuze toont GUI2 dezelfde hoofdindeling als de bestaande zoeker: navigatie in kolom 1, tekst in kolom 2 en context in kolom 3. Alle opgenomen regelingen hebben eigen lokale bronkopieën en een officiële NvT-cache. Terugverwijzingen, tabellen en artikelhistorie worden pas toegevoegd wanneer GUI2 daar een eigen, gecontroleerde index voor heeft; de interface doet niet alsof die gegevens nu al aanwezig zijn.

## Licentie, auteursrecht en bronmateriaal

Copyright © 2026 UMEO Milieuadvies. Het auteursrecht op de eigen programmatuur van UMEO blijft bij UMEO Milieuadvies.

De eigen programmatuur in deze repository, waaronder de JavaScript-code, Python-bouwscripts en Node-bouwscripts, is beschikbaar onder de [GNU Affero General Public License v3.0 or later](LICENSE). Wie een aangepaste versie als online toepassing aanbiedt, moet de bijbehorende broncode onder dezelfde licentie beschikbaar stellen.

De juridische teksten, nota’s van toelichting en publicatiegegevens zijn officiële bronmaterialen. UMEO verleent daarop geen afzonderlijke licentie en vermeldt steeds de officiële vindplaats. Gebruik deze bronmaterialen overeenkomstig de voorwaarden die bij de oorspronkelijke overheidsbron horen.

Bijdragen van derden worden alleen onder AGPL-3.0-or-later geaccepteerd. De bijdrager behoudt het auteursrecht op de eigen bijdrage. Een afzonderlijke overeenkomst is nodig voordat een bijdrage ook onder een afwijkende of commerciële licentie kan worden gebruikt.

## Controle

Voor iedere publicatie draait GitHub Actions:

```text
node --check gui2/gui2.js
node tools/verify_gui2_data.mjs
```

De tweede controle verifieert dat alle twaalf regelingen de verwachte aantallen bevatten, dat de openbare bronkopieën en NvT-cache volledig zijn, en dat de GUI geen koppeling met test, productie of Supabase bevat.
