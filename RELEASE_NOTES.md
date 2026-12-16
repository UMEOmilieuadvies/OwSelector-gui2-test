# Releasenotities

## 0.8.2-gui2-test — 16 december 2026

GUI2 blijft nu ook bruikbaar wanneer browserzoom de effectieve schermhoogte klein maakt. De toepassing schakelt dan automatisch over naar een gewone, verticale paginascroll met navigatie, resultaat en context onder elkaar. De drieluikweergave blijft actief zodra daarvoor voldoende ruimte is.

## Beheerupdate bij 0.8.1-gui2-test — 16 december 2026

De broncode is voorzien van de GNU Affero General Public License v3.0 of later (AGPL-3.0-or-later), met een expliciete auteursrechtvermelding voor UMEO Milieuadvies. Dit is een licentie- en beheerwijziging; de functionaliteit en het gebruikersversienummer van de applicatie veranderen niet.

## 0.8.1-gui2-test — 16 december 2026

Zoekresultaten tellen nu uitsluitend unieke, zichtbare tekstonderdelen. Daardoor wordt bijvoorbeeld bij BAL artikel 3.24 de juiste telling van 9 treffers getoond, zonder de technische zoekindex dubbel mee te tellen. Na het openen van een zoekresultaat worden de gezochte woorden in de artikeltekst gemarkeerd.

## 0.5.0a-gui2-test — 14 december 2026

Herstelpublicatie. De opmaak van GUI2 is nu rechtstreeks in de hoofd- en NvT-pagina ingebed. Daarmee is de weergave niet meer afhankelijk van een los stylesheet-bestand dat door een browser kan worden geblokkeerd of verkeerd gecachet.

## 0.5.0-gui2-test — 13 december 2026

De vertrouwde applicatieschil is hersteld. Na de tegelkeuze heeft GUI2 weer dezelfde topbalk, zoekbalk, vaste drieluikweergave, paneelkoppen en versleepbare kolommen als de bestaande zoeker. De tegelstart en de zelfstandige lokale bronkopieën blijven bestaan.

## 0.4.0-gui2-test — 13 december 2026

De nota van toelichting is nu ook zelfstandig beschikbaar in GUI2. Ieder artikel in BAL en BKL heeft in kolom 2 een knop **Nota van toelichting**. Die opent een eigen GUI2-pagina met de officieel gekoppelde artikelsgewijze toelichting, inclusief een directe link naar de officiële vindplaats. De NvT-cache is een vaste lokale bronkopie: GUI2 blijft volledig los van test, productie en Supabase.

## 0.3.0-gui2-test — 13 december 2026

GUI2 is nu volledig zelfstandig. De start bestaat uitsluitend uit een eenvoudige keuze tussen BAL en BKL. Daarna opent binnen dezelfde GUI2-site de vertrouwde drieluikweergave: navigatie, volledige juridische tekst en context. GUI2 gebruikt eigen lokale bronkopieën en eigen browseropslag; er is geen koppeling met de bestaande testsite, productie of Supabase. De publicatiecontrole laat een dergelijke koppeling voortaan falen.

## 0.2.0-gui2-test — 11 december 2026

De tegelingang sluit na de keuze van BAL of BKL aan op de vertrouwde driekolomsweergave: navigatie, volledige gekozen tekst en context. De gekozen plek blijft zichtbaar in de navigatie en met een kruimelpad. De extra selectiekolom en de overbodige introductieteksten zijn verwijderd.

## 0.1.0-gui2-test — 11 december 2026

Eerste zelfstandige publicatie van GUI2. De tegelgestuurde proefinterface bevat de actuele juridische bronkopieën van het BAL en BKL, inclusief navigatie, bijlagen, artikelteksten en zoeken binnen beide regelingen.
