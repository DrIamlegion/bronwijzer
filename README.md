# BronWijzer

BronWijzer is een Nederlandstalige webapp die helpt bij bronvermelding volgens APA 7.
Je plakt of uploadt een tekst en ziet per zin waar een bron hoort. De app geeft twee
in-tekstvarianten, een uitleg en een kant-en-klare regel voor je literatuurlijst.

De app is **read-only**: je document wordt nooit aangepast. Je kopieert alleen wat je nodig hebt.

## Wat de app doet

- **Tekst analyseren** — plak tekst of open een `.txt`, `.md`, `.docx` of `.pdf`. Zinnen krijgen
  een kleur: oranje voor actie nodig, blauw voor bron aanbevolen, groen voor compleet.
  Bij elk punt zie je waarom, twee varianten voor in de tekst en de APA-lijstregel. De app let ook
  op een citaat van 40 woorden of meer (blokcitaat), een punt vóór de bronvermelding, ‘&’ en ‘en’
  op de verkeerde plek, voornamen in de verwijzing, een ontbrekend jaartal en een ontbrekend
  paginanummer. Bij een
  webpagina mag je ‘par. 1’ invullen. Een regel met ‘Opgehaald van’ krijgt een APA 6-melding.
- **Oefenen met instinkers** — laad de oefentekst uit een hbo-opdracht en zoek de vijf APA-fouten:
  een titel in plaats van de organisatie met de punt vóór de haakjes, een boekcitaat zonder
  paginanummer en een verwijzing zonder jaar, een alinea met één bron achteraan, voornamen met
  ‘en’ tussen haakjes, en een lijstregel met ‘Opgehaald van’ en zonder punt na de titel.
- **Focusmodus** — bij vier of meer punten toont de app één advieskaart tegelijk, met een
  voortgangsbalk en grote knoppen ‘Vorige’ en ‘Volgende punt’. ‘Afgevinkt / Overslaan’ markeert een
  punt en gaat meteen door. ‘Toon alle kaarten’ zet de lijst terug.
- **Toegankelijk** — alle knoppen, tabbladen en keuzelijsten werken met Tab en Enter. De
  tabbladen wisselen ook met de pijltjestoetsen. Elk element heeft een duidelijk donkergroen
  focuskader. Meldingen zoals ‘Gekopieerd’ en de voortgang in de focusmodus worden door een
  schermlezer voorgelezen. Kleuren hebben altijd een tekstlabel of icoon. Op een telefoon is elk
  tikdoel minstens 44 bij 44 px. De kleuren halen WCAG AA-contrast, ook in de leesmodus.
- **APA-regel per melding** — elke advieskaart heeft een uitklapbaar blok ‘Waarom moet dit?
  (APA 7-regel & voorbeeld)’. Daarin staat de regel in één zin, met een fout voorbeeld (✗) en een
  goed voorbeeld (✓). De voorbeelden gebruiken de bron die je op die kaart hebt gekozen.
- **Link alvast opgehaald** — staat er een losse link of DOI in een zin, dan haalt de app de titel,
  de website en het jaar meteen op en zet die klaar op de kaart.
- **Echte bron zoeken** — zoek per punt in OpenAlex, Crossref en Wikipedia. Gebruik een treffer
  direct als APA-voorbeeld; de bron komt in je literatuurlijst.
- **Snelle voorbeelden** — vijftien brontypes met invulhulp, waaronder lesmateriaal of een
  PowerPoint van je docent, plus een veld voor een DOI, webadres of ISBN dat titel, auteur en jaar
  ophaalt. Een ISBN gaat naar OpenLibrary.
- **Bron importeren** — sleep een RIS-bestand (.ris) of een BibTeX-bestand (.bib) in de app, of
  plak een bestaande APA-regel. De app leest auteur, jaar, titel, tijdschrift of uitgever,
  jaargang, nummer, pagina's en DOI of URL, kiest het juiste APA 7-brontype en zet de regel in je
  literatuurlijst. Dit werkt in je browser, zonder server.
- **Controle** — de app vergelijkt de verwijzingen in je tekst met je literatuurlijst. Je ziet wat
  ontbreekt en wat nergens wordt genoemd. Staat een naam wel in de lijst maar met een ander jaar,
  dan zegt de melding welk jaar er in de lijst staat. Lijkt de naam bijna gelijk, zoals Janssen
  tegenover Jansen of Vries tegenover De Vries? Dan vraagt de app: ‘Bedoel je misschien Jansen
  (2020)?’ met een knop om die naam over te nemen. Onder elke regel in de lijst staat bovendien of
  alle verplichte APA-onderdelen er zijn. Bij elke melding staat de zin uit je tekst,
  met **Bekijk in tekst** om erheen te springen en **Vul deze bron in** om de invulhulp alvast te
  vullen. De app meldt ook een haakje zonder jaar als die naam in je lijst staat, een half paar
  auteursnamen, twee bronnen van dezelfde auteur in hetzelfde jaar zonder letter, en een regel die
  twee keer in de lijst staat. Haakjes die geen bron zijn, zoals (zie bijlage), (EU) of (Ma), geven
  geen melding. Bij een secundaire bron telt alleen de bron die je zelf hebt gelezen. Staat je
  literatuurlijst in het document onder een kop als ‘Literatuurlijst’, dan telt alleen de tekst
  daarboven; de lijstregels zelf worden niet als verwijzing gelezen. Breekt een verwijzing over
  een pagina-einde, dan telt de kop- of voettekst ertussen niet mee als naam.
- **Leesmodus** — de knop rechtsboven zet de tekst groter (18 px, op mobiel 17 px), met meer
  ruimte tussen de regels en duidelijkere voorbeeldblokken. De keuze blijft in je browser bewaard.
- **Word-bestand** — download de literatuurlijst als .docx met de kop ‘Literatuurlijst’, Times New
  Roman 12 pt, regelafstand 1,5, een hanging indent van 1,27 cm en echte cursieve titels.
- **Paginanummer uit je PDF** — voeg een of meer bron-PDF's toe. De app bewaart de tekst per
  pagina alleen in het browsergeheugen. Staat je citaat of frase in de PDF, dan toont de
  advieskaart ‘Gevonden in … op pagina 14’ en zet je met één klik ‘p. 14’ in de verwijzing. Ook
  regelafbrekingen en extra spaties maken niet uit.
- **Controle-samenvatting delen** — in het tabblad Literatuurlijst maak je een rapport met datum,
  woorden en zinnen, het aantal open aandachtspunten per type en de status van elke bron. Je kunt
  de bestandsnaam verbergen. Het rapport bevat geen zin of citaat uit je verslag. Kopieer het of
  download het als tekstbestand.
- **Offline op je telefoon** — installeer BronWijzer als app. De app, de stijlen en de APA-regels
  blijven werken zonder internet. Een klein bandje meldt dat je offline bent; alleen bronnen
  zoeken op internet staat dan stil. Je tekst en lijst blijven op je eigen toestel.
- **Spiekbrief voor beginners** — bovenaan de pagina een uitklapbaar blok met de drie gouden
  regels: wanneer een bron, hoe je plagiaat voorkomt en de twee plekken van een bron.
- **Uitleg** — een korte pagina over de kleuren, letterlijk overnemen of in eigen woorden, de
  moeilijke woorden (DOI, hanging indent), je gegevens en het melden van een fout.
- **Literatuurlijst** — alfabetisch, met cursieve titels en hanging indent. Twee bronnen van
  dezelfde auteur in hetzelfde jaar krijgen automatisch ‘a’ en ‘b’ achter het jaar. Kopieer de hele
  lijst naar Word of Google Docs, inclusief opmaak. De lijst blijft bewaard in je browser.
- **Schrijfhulp zonder sleutel** — ‘Verbeter analyse’ werkt volledig in je browser. De app
  herkent bron-signalen (onderzoek, cijfers, jaartallen, ‘volgens’), waarschuwt als een zin op de
  brontekst lijkt en geeft twee invulbare zinsstarters per advies. Op elke kaart staat ook
  ‘Kopieer prompt voor je eigen AI-chat’; die prompt plak je zelf in ChatGPT, Copilot of Gemini.

## Lokaal draaien

Je hebt [Node.js](https://nodejs.org/) 18 of nieuwer nodig.

```bash
npm install
npm run dev
```

Open daarna <http://127.0.0.1:5173>.

## Productie-build

```bash
npm run build     # maakt de map dist
npm run preview   # bekijk de build lokaal
```

## Online zetten met Vercel

1. Zet dit project op GitHub.
2. Ga in Vercel naar **Add New → Project** en importeer de repository.
3. Vercel herkent Vite zelf. De instellingen staan ook in `vercel.json`:
   - buildcommando: `npm run build`
   - outputmap: `dist`
4. Klik op **Deploy**. Er zijn geen omgevingsvariabelen nodig.

De herschrijfregel in `vercel.json` zorgt dat elke link naar `index.html` gaat.

## Privacy en bronnen

- De app heeft geen account en geen database. Je tekst blijft in je browser.
- De bronzoeker en het ophalen van DOI-gegevens sturen alleen je zoekterm of DOI naar
  OpenAlex, Crossref en Wikipedia.
- De schrijfhulp gebruikt geen AI-dienst en heeft geen sleutel nodig. Er gaat geen tekst weg.
  De knop ‘Kopieer prompt voor je eigen AI-chat’ zet alleen tekst op je klembord.
- Een geüploade `.docx` of `.pdf` wordt alleen in de browser uitgelezen.
- Een PDF die je voor het paginanummer toevoegt, blijft in het geheugen van de browser. De app
  slaat hem niet op en stuurt hem niet weg. Sluit je de pagina, dan is hij weg.

## Projectstructuur

```
src/
  App.tsx                 tabs, literatuurlijst, toast
  components/             Analyzer, SourceExplorer, ReferenceList, AiPanel, SourceFinder
  lib/
    apa.ts                APA-opmaak en hulpjes
    sources.ts            de veertien brontypes
    analyze.ts            zinsplitsing en adviesregels
    apaRules.ts           APA-regel en voorbeelden per melding
    pdfSearch.ts          lokaal zoeken in de pagina-index van bron-PDF's
    summary.ts            controle-samenvatting zonder de tekst van het verslag
    find.ts               OpenAlex, Crossref, Wikipedia en DOI-opzoek
    coverage.ts           controle tussen tekst en literatuurlijst
    ai.ts                 lokale schrijfhulp: inzichten, zinsstarters en de prompt
    readFile.ts           .txt, .md, .docx en .pdf uitlezen
  styles.css              het volledige ontwerp
scripts/
  searchCheck.ts          controle van de zoekterm en de treffers
  coverageCheck.ts        controle van de lijstcontrole (tekst tegenover lijst)
  writeCheck.ts           controle van de schrijfregels (bron-signaal, formele zin)
  apaCheck.ts             controle van de APA-opmaak (sorteren, jaarletters, z.d.)
  thesisSample.ts         proeftekst van een scriptie voor die controle
```

## Controle van de zoeklogica

```bash
npm run check:search              # lijstcontrole, zoekterm en echte treffers
npm run check:search -- --offline # lijstcontrole en zoekterm, zonder internet
npm run check:coverage            # alleen de lijstcontrole
npm run check:writing             # alleen de schrijfregels
npm run check:apa                 # alleen de APA-opmaak
```

De zoekcontrole gebruikt vaste zinnen met een verwachting: wel of geen treffer. Draai hem na elke
wijziging in `src/lib/find.ts`.

De lijstcontrole gebruikt vaste gevallen met een verwachting: twee auteurs, et al., z.d., een
verkeerd jaartal, jaartallen met een letter, een haakje zonder jaar en fouten in de lijst zelf. Een
verkeerd jaartal en een half paar auteursnamen moeten een melding geven; een juiste verwijzing
niet. Draai hem na elke wijziging in `src/lib/coverage.ts`.

De schrijfcontrole test de lokale hulp zonder sleutel. Zij controleert welke zinnen een bron-signaal
geven (onderzoek, cijfer, jaartal, “volgens”) en welke formeel klinken. Ook controleert zij de
lijdende vorm, vage woorden, een te lange zin, een herhaalde zinsstart, de twee zinsstarters en de
prompt voor de AI-chat. Draai hem na elke wijziging in `src/lib/ai.ts`.

De APA-controle test sorteren, jaarletters, et al., z.d., z.d.-a en z.d.-b, blokcitaten, een punt
vóór de bronvermelding, ‘en’ tussen haakjes, voornamen, ‘Opgehaald van’, de raadpleegdatum,
cursieve titels en placeholders. Draai hem na elke
wijziging in `src/lib/apa.ts` of `src/lib/analyze.ts`.

## Let op

BronWijzer is een hulpmiddel en geen officiële APA-publicatie. Volg altijd de richtlijnen van je
opleiding of instelling.

## Automatische controle

Bij elke push naar `main` draait GitHub Actions de workflow in `.github/workflows/ci.yml`.
Die doet vijf dingen: `npm ci`, `npm run check:coverage`, `npm run check:writing`, `npm run check:apa`
en `npm run build`.
