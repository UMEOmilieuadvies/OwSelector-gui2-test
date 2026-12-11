# Omgevingswet Zoeker — GUI2-testsite

Dit is een zelfstandige proefomgeving voor de nieuwe tegelgestuurde interface van de Omgevingswet Zoeker.

De site bevat uitsluitend de volledig uitgewerkte actuele juridische bronkopieën voor:

- Besluit activiteiten leefomgeving (BAL): 12.886 juridische onderdelen, 2.544 artikelen;
- Besluit kwaliteit leefomgeving (BKL): 4.645 juridische onderdelen, 784 artikelen.

## Afbakening

Deze repository is gescheiden van zowel de bestaande testomgeving als productie. Er zijn geen Supabase-sleutels, omgevingsinstellingen, favorieten of productiegegevens opgenomen.

De site is statisch. De bestanden in `gui2/data/` zijn een geschoonde momentopname van de juridische graaf: bronpaden en technische importmetadata zijn verwijderd. De interface leest uitsluitend die lokale bronkopieën. De koppelingen naar de officiële regeling blijven naar wetten.nl verwijzen.

## Controle

Voor iedere publicatie draait GitHub Actions:

```text
node --check gui2/gui2.js
node tools/verify_gui2_data.mjs
```

De tweede controle verifieert dat BAL en BKL de verwachte aantallen bevatten en dat de openbare bronkopieën geen lokale paden of parsermetadata bevatten.
