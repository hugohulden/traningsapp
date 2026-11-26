# Prompt: lägg till kaloriräknaren (fliken Mat) i min app

Klistra in allt nedanför linjen i Claude Code, i en session med **din** app-repo kopplad.
Fyll först i de tre raderna under "Mina värden" (eller låt Claude fråga dig).

---

Jag vill lägga till en kaloriräknare som en ny flik **Mat** i min tränings-app. Den ska fungera exakt som kaloriräknaren i **https://github.com/hugohulden/traningsapp** (publikt repo, samma grundkod som min app är byggd på). Kopiera koden därifrån och anpassa den till mitt repo, i stället för att bygga en egen variant.

## Mina värden
- Underhållskalorier (snitt total förbrukning senaste 28 dagarna i Garmin): **[FYLL I, t.ex. 2200] kcal/dag**
- Överskott eller underskott per dag: **[FYLL I, t.ex. +300 eller −300] kcal**
- Makrofördelning: **25 % protein, 50 % kolhydrater, 25 % fett** om jag inte säger annat

## Börja med det här
1. Klona `https://github.com/hugohulden/traningsapp` till en tillfällig mapp (bara för att läsa, pusha inget dit).
2. Jämför med mitt repo: ramverk, Dexie-version, `AppSettings`, `App.tsx` (flikar och skärmstack), `ui/ui.tsx`, `ui/charts.tsx`, `index.css`, `db/backup.ts`. Min app kan vara en äldre version av samma kod, så delar som kaloriräknaren behöver kan saknas eller se annorlunda ut.
3. Visa mig en kort plan med vilka filer du kopierar, vilka du ändrar och var det krockar, **innan** du börjar koda.

## Det här ska kopieras (från hugohulden/traningsapp)
- `src/food/` i sin helhet:
  - `engine.ts` – kalorimål, makron, mängder, rätter, måltid efter klockslag, sökrankning, Open Food Facts-tolkning, styckvikter (`unitFor`/`withUnit`)
  - `store.ts` – loggning (även flera dagar), snabbkalorier, kopiera måltid/dag, favoriter, senast ätna, egna produkter, rätter, matlådor, streckkodsuppslag, Open Food Facts-sök
  - `ui/AddSheet.tsx` (flikarna Sök / Skanna / Snabbval / Kcal + mängdvyn), `ui/ScanPane.tsx`, `ui/Recipes.tsx`, `ui/Batches.tsx`, `ui/parts.tsx`
  - `data/livsmedel.json` – Livsmedelsverkets livsmedelsdatabas (CC BY 4.0), 2 606 livsmedel, fungerar offline
  - testerna `engine.test.ts`, `store.test.ts`, `units.test.ts`
- `src/screens/Food.tsx` – dagsvyn (ring, makrostaplar, måltider, dagbläddring, Garmin-förbrukning, kopiera, 7 dagar) och fliken Matlådor
- `src/ui/toast.tsx` – bekräftelse med "Ångra"
- `scripts/build_livsmedel.py` – för att uppdatera livsmedelsfilen senare
- Beroenden: `@zxing/browser@0.1.5` och `@zxing/library@0.21.3` (laddas bara när kameran öppnas). Inga andra nya beroenden.

## Det här ska kopplas in i min app (titta på hur det är gjort i hans repo)
- **Databasen (`src/db/db.ts`)**: typerna `Meal`, `Nutrients`, `Amount`, `FoodRec`, `RecipeRec` (med `batch` för matlådor), `RecipeIngredient`, `FoodLogRec` (med `ref.boxes` och `unitLabel`) och `FoodDayRec`. Nya tabeller `foodLog: 'id, date, createdAt'`, `foods: 'id, barcode, lastUsedAt'`, `recipes: 'id, lastUsedAt'`, `foodDays: 'date'` i en **ny Dexie-version efter min nuvarande** (ändra aldrig en befintlig version). Lägg till tabellerna i `TABLES` så att de följer med i backupen.
- **Inställningar (`src/plan/settings.ts` + `config.ts`)**: `maintenanceKcal`, `surplusKcal`, `macroPct` med förval från ett `FOOD`-objekt i `config.ts` (mina värden ovan), plus `FOOD.units` med styckvikterna (ägg 50 g, banan 120 g, brödskiva 35 g osv., kopiera listan rakt av).
- **Mer-fliken**: kortet "Mat" (underhåll, överskott, makro-%). Överskottsfältet ska tillåta **negativa tal** om jag vill ligga på underskott (hans `NumInput` släpper bara igenom ≥ 0, så det behöver justeras för just det fältet) och etiketten ska då heta "Överskott/underskott (kcal/dag)".
- **Navigering (`App.tsx`)**: fliken `mat` (ikonen `mat` i `ui/icons.tsx`) efter Idag, skärmarna `recipes` och `recipe` (med `id?` och `batch?`) i skärmstacken, `<ToastHost />` bredvid `<ConfirmHost />`.
- **UI-delar som behövs** (kopiera om de saknas hos mig): `Sheet` som renderas via portal till `document.body` och har `onBack`, `Field` och `inputCls` med `min-w-0`, `Button`-varianterna, färgvariabeln `--color-swim` i båda temana (används för fett-stapeln), klasserna `ring-grad`, `text-grad`, `glow-accent` i `index.css`, samt CSS-regeln för `input[type="date"]` som gör att datumfält inte sticker ut på iPhone.
- **Import (`db/backup.ts`)**: `mergeHistory` ska kunna lägga till `recipes`, `foodLog` och `foods` (bara de som inte redan finns), så som i hans version.
- **Service worker**: livsmedelsfilen och skannern blir egna JS-filer som ska förcachas (kolla att de syns i `dist/sw.js` efter bygget) så att allt utom Open Food Facts fungerar offline.
- **Kropp-fliken**: om min app har proteinkort och kcal-förslag som hans, koppla dem som hos honom (dagar med minst `BODY.proteinMinG` loggat protein räknas som nådda, kcal-förslaget får en knapp som justerar överskottet). Har min app inte det, hoppa över.

## Det här ska INTE med
- Hans personliga data: inga matlådor, rätter, matloggar eller historikfiler från honom.
- AI-foto (borttaget, appen ska vara gratis).
- Hans vikter, mål och värden – använd mina värden ovan.

## Hur det ska fungera (samma som hos honom)
- Dagsvy: stor siffra "kcal kvar" eller "kcal över" i en ring, ätit och mål på sidorna, staplar för protein/kolhydrater/fett, pilar mellan dagar.
- Valfritt fält "Förbrukning från Garmin": då blir dagens mål förbrukningen + överskottet (eller minus underskottet).
- Frukost, lunch, middag, mellanmål med summa och en stor **+**. Tryck på en rad för att ändra mängd, måltid, datum eller ta bort (med Ångra).
- **+** öppnar Sök (egna/senast ätna först, sedan Livsmedelsverket, sedan Open Food Facts när det finns nät), Skanna (streckkod, BarcodeDetector eller zxing, okända varor läggs in själv och kopplas till streckkoden), Snabbval (ett tryck loggar samma mängd som förra gången, matlådor överst) och Kcal (bara ett tal).
- Mängdvyn: gram eller portioner/st, förifylld med förra mängden, styckvikter för ägg, frukt, bröd m.m., måltid efter klockslag, favorit-stjärna, "Logga på flera dagar".
- Rätter: ingredienser + portioner (+ valfri färdig vikt) → kcal och makron per portion.
- Matlådor: en sats delas i X lådor, **Ät en** loggar och räknar ner, **Laga igen** när satsen är slut, lådan kommer tillbaka vid Ångra.
- Senaste 7 dagarna mot målet.
- Allt på svenska, mobilen först, stora tryckytor.

## När du är klar
- Kör alla tester (`npm test`) och typkontrollen, bygg, och testa flödena i en mobilstor webbläsare: sök och logga ett ägg i st, snabbkalorier, skanna (skriv in streckkoden 5449000000996 för hand om ingen kamera finns), skapa en matlådesats och ät en, kolla att dagsvyns summor stämmer.
- Pusha till min `main` så att appen publiceras som vanligt.
- Ge mig en kort lista över vad som är byggt och om något skiljer sig från hans version.
