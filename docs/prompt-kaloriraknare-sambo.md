# Prompt: lägg till kaloriräknaren (fliken Mat) i min app

Klistra in allt nedanför linjen i Claude Code, i en session med **din** app-repo kopplad.
Fyll först i raderna under "Mina värden" (eller låt Claude fråga dig).

---

Jag vill lägga till en kaloriräknare som en ny flik **Mat** i min tränings-app. Den ska bygga på kaloriräknaren i **https://github.com/hugohulden/traningsapp** (publikt repo, samma grundkod som min app är byggd på). Kopiera koden därifrån och anpassa den till mitt repo, i stället för att bygga en egen variant.

**Viktig skillnad:** hans app är byggd för att **gå upp** i vikt (kaloriöverskott). Jag vill **gå ner** i vikt (kaloriunderskott). Allt som säger "överskott", färgar "över målet" som bra eller föreslår att äta mer ska vändas, se avsnittet "Anpassa för viktnedgång". **Matlådor ska inte med alls.**

## Mina värden
- Underhållskalorier (snitt total förbrukning senaste 28 dagarna i Garmin): **[FYLL I, t.ex. 2200] kcal/dag**
- Underskott per dag: **[FYLL I, t.ex. 400] kcal** (målet blir underhåll − underskott)
- Makrofördelning: **30 % protein, 40 % kolhydrater, 30 % fett** som förval (mer protein hjälper att behålla muskler vid underskott). Går att ändra under Mer.

## Börja med det här
1. Klona `https://github.com/hugohulden/traningsapp` till en tillfällig mapp (bara för att läsa, pusha inget dit).
2. Jämför med mitt repo: ramverk, Dexie-version, `AppSettings`, `App.tsx` (flikar och skärmstack), `ui/ui.tsx`, `ui/charts.tsx`, `index.css`, `db/backup.ts`. Min app kan vara en äldre version av samma kod, så delar som kaloriräknaren behöver kan saknas eller se annorlunda ut.
3. Visa mig en kort plan med vilka filer du kopierar, vilka du ändrar och var det krockar, **innan** du börjar koda.

## Det här ska kopieras (från hugohulden/traningsapp)
- `src/food/`:
  - `engine.ts` – kalorimål, makron, mängder, rätter, måltid efter klockslag, sökrankning, Open Food Facts-tolkning, styckvikter (`unitFor`/`withUnit`)
  - `store.ts` – loggning (även flera dagar), snabbkalorier, kopiera måltid/dag, favoriter, senast ätna, egna produkter, rätter, streckkodsuppslag, Open Food Facts-sök
  - `ui/AddSheet.tsx` (Sök / Skanna / Snabbval / Kcal + mängdvyn), `ui/ScanPane.tsx`, `ui/Recipes.tsx`, `ui/parts.tsx`
  - `data/livsmedel.json` – Livsmedelsverkets livsmedelsdatabas (CC BY 4.0), 2 606 livsmedel, fungerar offline
  - testerna `engine.test.ts`, `store.test.ts`, `units.test.ts` (utan matlådetestet, se nedan)
- `src/screens/Food.tsx` – dagsvyn (ring, makrostaplar, måltider, dagbläddring, Garmin-förbrukning, kopiera, 7 dagar)
- `src/ui/toast.tsx` – bekräftelse med "Ångra"
- `scripts/build_livsmedel.py` – för att uppdatera livsmedelsfilen senare
- Beroenden: `@zxing/browser@0.1.5` och `@zxing/library@0.21.3` (laddas bara när kameran öppnas). Inga andra nya beroenden.

## Ta bort matlådor helt
Hans version har en matlådefunktion. Den ska **inte** finnas hos mig, och ingen kod för den ska ligga kvar:
- Kopiera inte `src/food/ui/Batches.tsx`.
- `Food.tsx`: ingen flikväxlare Dag/Matlådor, ingen räknare av aktiva lådor – bara dagsvyn.
- `db.ts`: inget `batch`-fält på `RecipeRec`, inget `boxes` i `FoodLogRec.ref`.
- `store.ts`: ta bort `boxesFor`, `adjustBoxes`, `cookAgain` och all lådlogik i `logPick`, `updateLog`, `deleteLogs`, `restoreLogs`/`copyLogs` och `defaultAmount`; `recentAndFavorites` ska inte returnera `batches`; `pickUnit` ska inte ge `'låda'`.
- `AddSheet.tsx`: ingen sektion "Matlådor" i Snabbval, inga taggar "Låda · X kvar", ingen lådtext i mängdvyn, inget `'låda'` i listan över styckenheter. Knappen "Logga på flera dagar (matlåda)" får heta bara **"Logga på flera dagar"**.
- `Recipes.tsx`: inget `batch`-läge i `RecipeEditor` (ingen "Antal matlådor", "Lådor kvar", "Ny matlådesats"), ingen lådtext i rättlistan.
- `App.tsx`: skärmen `recipe` har bara `id?`, inget `batch`.
- `engine.ts`: ta bort `låda: 'lådor'` ur plural-tabellen.
- Testerna: hoppa över `describe('matlådor', …)`.
- Rätter (recept med portioner) ska däremot finnas kvar.

## Anpassa för viktnedgång
- **Mål**: `dayTarget` = (Garmin-förbrukning om den är ifylld, annars underhåll) **minus** underskottet. Byt inställningen till `deficitKcal` (eller behåll `surplusKcal` med negativt värde – välj det som blir tydligast i koden) och alla texter till "underskott". Exempel: underhåll 2200, underskott 400 → mål 1800; med Garmin-förbrukning 2500 den dagen → 2100.
- **Mer → Mat**: fälten "Underhåll (kcal/dag)" och "Underskott (kcal/dag)", och texten "Dagligt mål: X kcal".
- **Garmin-fältet i dagsvyn**: texten ska visa minus, t.ex. "Mål idag: 2 500 − 400".
- **Färger**: att ligga **under** målet är bra. I 7-dagarssammanfattningen ska snittet visas grönt när det är **på eller under** målet och varningsfärgat när det ligger över. Ringen fungerar som hos honom ("kcal kvar"; över målet blir varningsfärgat).
- **Kropp-fliken** (bara om min app har samma vikt- och proteinkort som hans):
  - Kcal-förslaget ska vändas: om veckomedlet legat **över** målkurvan två veckor i rad, föreslå att **öka underskottet** med ca 200 kcal, med en knapp som gör det. Den ska aldrig föreslå att äta mer.
  - Protein: dagar med minst `BODY.proteinMinG` gram loggat protein räknas som nådda. Sätt gränsen efter min vikt (ca 1,6–2 g per kg kroppsvikt) och fråga mig om du inte vet min vikt.
- Ta inte med texter från hans app som pratar om att gå upp i vikt eller "överskott".

## Det här ska kopplas in i min app (titta på hur det är gjort i hans repo)
- **Databasen (`src/db/db.ts`)**: typerna `Meal`, `Nutrients`, `Amount`, `FoodRec`, `RecipeRec`, `RecipeIngredient`, `FoodLogRec` (med `unitLabel`) och `FoodDayRec`. Nya tabeller `foodLog: 'id, date, createdAt'`, `foods: 'id, barcode, lastUsedAt'`, `recipes: 'id, lastUsedAt'`, `foodDays: 'date'` i en **ny Dexie-version efter min nuvarande** (ändra aldrig en befintlig version). Lägg till tabellerna i `TABLES` så att de följer med i backupen.
- **Inställningar (`src/plan/settings.ts` + `config.ts`)**: underhåll, underskott och `macroPct` med förval från ett `FOOD`-objekt i `config.ts` (mina värden ovan), plus `FOOD.units` med styckvikterna (ägg 50 g, banan 120 g, brödskiva 35 g osv., kopiera listan rakt av).
- **Navigering (`App.tsx`)**: fliken `mat` (ikonen `mat` i `ui/icons.tsx`) efter Idag, skärmarna `recipes` och `recipe` i skärmstacken, `<ToastHost />` bredvid `<ConfirmHost />`.
- **UI-delar som behövs** (kopiera om de saknas hos mig): `Sheet` som renderas via portal till `document.body` och har `onBack`, `Field` och `inputCls` med `min-w-0`, `Button`-varianterna, färgvariabeln `--color-swim` i båda temana (används för fett-stapeln), klasserna `ring-grad`, `text-grad`, `glow-accent` i `index.css`, samt CSS-regeln för `input[type="date"]` som gör att datumfält inte sticker ut på iPhone.
- **Import (`db/backup.ts`)**: `mergeHistory` ska kunna lägga till `recipes`, `foodLog` och `foods` (bara de som inte redan finns), så som i hans version.
- **Service worker**: livsmedelsfilen och skannern blir egna JS-filer som ska förcachas (kolla att de syns i `dist/sw.js` efter bygget) så att allt utom Open Food Facts fungerar offline.

## Det här ska INTE med
- Matlådor (se ovan).
- Hans personliga data: inga rätter, matloggar eller historikfiler från honom.
- AI-foto (borttaget, appen ska vara gratis).
- Hans vikter, mål och värden – använd mina värden ovan.

## Hur det ska fungera
- Dagsvy: stor siffra "kcal kvar" (eller "kcal över") i en ring, ätit och mål på sidorna, staplar för protein/kolhydrater/fett, pilar mellan dagar.
- Valfritt fält "Förbrukning från Garmin": då blir dagens mål förbrukningen − underskottet.
- Frukost, lunch, middag, mellanmål med summa och en stor **+**. Tryck på en rad för att ändra mängd, måltid, datum eller ta bort (med Ångra).
- **+** öppnar Sök (egna/senast ätna först, sedan Livsmedelsverket, sedan Open Food Facts när det finns nät), Skanna (streckkod, BarcodeDetector eller zxing, okända varor läggs in själv och kopplas till streckkoden), Snabbval (ett tryck loggar samma mängd som förra gången) och Kcal (bara ett tal).
- Mängdvyn: gram eller portioner/st, förifylld med förra mängden, styckvikter för ägg, frukt, bröd m.m., måltid efter klockslag, favorit-stjärna, "Logga på flera dagar".
- Rätter (knappen uppe till höger): ingredienser + portioner (+ valfri färdig vikt) → kcal och makron per portion, loggas med ett tryck.
- Senaste 7 dagarna mot målet.
- Allt på svenska, mobilen först, stora tryckytor.

## När du är klar
- Sök i koden efter "matlåd", "låda", "batch", "boxes" och "överskott" och kontrollera att inget blivit kvar.
- Kör alla tester (`npm test`) och typkontrollen, bygg, och testa flödena i en mobilstor webbläsare: sök och logga ett ägg i st, snabbkalorier, skanna (skriv in streckkoden 5449000000996 för hand om ingen kamera finns), skapa en rätt och logga en portion, kolla att dagsvyns summor och målet (underhåll − underskott) stämmer.
- Pusha till min `main` så att appen publiceras som vanligt.
- Ge mig en kort lista över vad som är byggt och vad som skiljer sig från hans version.
