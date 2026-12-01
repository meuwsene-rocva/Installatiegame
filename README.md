# MonteurPro — Installatietechniek Simulatie (MBO Niveau 2–4)

Interactieve, stap-voor-stap begeleide monteur-simulatie op pure HTML5/CSS/JS-basis (geen externe afhankelijkheden of CDN's), speciaal ontwikkeld om te hosten via **GitHub Pages** en direct te embedden in **Canvas LMS**.

Elke werkbon speelt zich af in een **interactieve 3D-woning** (met meubels, ruimtes, leidingschacht, tuin en dakdoorvoer, plus een optionele schakelknop naar het 2D-installatieschema). Studenten worden begeleid door **4 vaste stappen** met leermeester-tips en eindigen met **live proefdraaien** in het 3D-huis:
- **Aanleg & Inregelen (`WB-01`, `WB-03`, `WB-05`):** 1. Monteren → 2. Inregelen → 3. Werking testen → 4. Opleveren
- **Storing & Diagnose (`WB-02`, `WB-04`, `WB-06`):** 1. Meten → 2. Diagnose → 3. Herstellen → 4. Werking testen (eindcontrole)
- **Eindgame (`WB-07`):** Complete woning van a tot z inrichten, aansluiten, inregelen en proefdraaien

## Vakgebieden & Praktijkklussen (allemaal in 3D-woning)

| Code | Klus | Vakgebied | Spelvorm | Niveau | Kernnormen / Leerdoelen |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **WB-01** | HR-combiketel aansluiten & veilig opleveren | Verwarming & Klimaat | Aanleg & Test (3D) | MBO 2 | Expansievat in retour, 3 bar overstort, autom. ontluchter, inlaatcombinatie 8 bar, vuldruk 1,5–2,0 bar |
| **WB-02** | CV-druk valt weg & overstort lekt | Verwarming & Klimaat | Storing & Diagnose (3D) | MBO 3 | Kloptest/voordruk expansievat, lekkende overstort, veilige reparatievolgorde (drukloos → vervangen → vullen/ontluchten → testen) |
| **WB-03** | Drinkwater & binnenriolering badkamer | Water, Sanitair & Riolering | Aanleg & Test (3D) | MBO 2–3 | NEN 1006 (keerklep EA, beluchte kraan EB), NEN 3215 (sifon ≥ 50 mm, ontspanningsleiding, 45° stroom-T-stuk, afschot 5–20 mm/m) |
| **WB-04** | Rioollucht in badkamer & koud water wordt lauw | Water, Sanitair & Riolering | Storing & Diagnose (3D) | MBO 3 | Onderdruk door afgedopte ontspanning + ISSO 55.1 / Waterwerkbladen (legionella-hotspot koud water > 25 °C naast CV) |
| **WB-05** | Hybride warmtepomp & vloerverwarming | Verwarming & Klimaat | Aanleg & Inregelen (3D) | MBO 3–4 | Buitenunit in tuin + vuil-/luchtscheider, buffervat, pomploze LTV-verdeler, maximaalthermostaat 50 °C, stooklijn & ΔT (5–7 K) vs. COP |
| **WB-06** | Eindproef Meester-Monteur: Vrijstaande woning met uitbouw | Combi (Verwarming + Water) | Eindproef Storing (3D) | MBO 4 | Vastzittende driewegklep, waterzijdig inregelen (kortsluitstroming richting uitbouw), defecte keerklep in thermostaatkraan |
| **WB-07** | Eindgame: Woning compleet installeren | Combi (Verwarming + Water + Riolering) | Eindgame 3D | MBO 2–4 | Toestellen in een 3D-woning plaatsen (keuken, toilet, badkamer, ketel, radiatoren), alle KW/WW/CV/gas/afvoer + beveiligingen aansluiten, inregelen en proefdraaien |

---

## 1. Hosten op GitHub Pages

1. Maak een nieuwe (publieke) repository aan op GitHub, bijvoorbeeld `installatiegame`.
2. Upload `index.html` (en eventueel deze `README.md`) naar de hoofdmap (`root`) van de `main`-branch.
3. Ga op GitHub naar **Settings → Pages**.
4. Kies bij **Source**: `Deploy from a branch`, selecteer branch **`main`** en map **`/ (root)`**, en klik op **Save**.
5. Na ca. 1 minuut is de game live bereikbaar op:
   `https://meuwsene-rocva.github.io/Installatiegame/`

---

## 2. Embedden in Canvas LMS

Open in Canvas een **Pagina** of **Opdracht**, klik in de Rich Content Editor op het icoon **`</>` (HTML-editor)** en plak de volgende embed-code (vervang de URL door jullie eigen GitHub Pages-adres):

```html
<iframe
  src="https://meuwsene-rocva.github.io/Installatiegame/"
  title="MonteurPro — MBO Installatietechniek Simulatie"
  width="100%"
  height="820"
  style="border: 1px solid #d5dde8; border-radius: 10px; max-width: 100%;"
  loading="lazy"
  allow="clipboard-write">
</iframe>
```

### Tip: Eén specifieke klus embedden op een lespagina
Je kunt via de parameter `?klus=` direct een specifieke werkbon openen per lesmodule in Canvas:

- `?klus=wb01` — HR-combiketel aansluiten
- `?klus=wb02` — Storing CV-druk & expansievat
- `?klus=wb03` — Badkamer drinkwater & binnenriolering
- `?klus=wb04` — Storing rioollucht & legionella-hotspot
- `?klus=wb05` — Hybride warmtepomp & vloerverwarming inregelen
- `?klus=wb06` — Eindproef Sportkantine
- `?klus=wb07` — Eindgame 3D-woning (stuurt door naar `eindgame.html`)

Voorbeeld:
```html
<iframe src="https://meuwsene-rocva.github.io/Installatiegame/?klus=wb03" width="100%" height="820" style="border: 1px solid #d5dde8; border-radius: 10px;"></iframe>
```

---

### Eindgame WB-07 (3D-woning) embedden

```html
<iframe src="https://meuwsene-rocva.github.io/Installatiegame/eindgame.html" width="100%" height="900" style="border: 1px solid #d5dde8; border-radius: 10px;" allowfullscreen></iframe>
```

De 3D-weergave gebruikt three.js, lokaal meegeleverd in de map `vendor/` (geen externe CDN nodig). Het resultaat van WB-07 wordt opgeslagen bij de andere werkbonnen en komt mee op het certificaat.

## 3. Resultaat inleveren door studenten in Canvas

Studenten klikken rechtsboven op **Certificaat / Canvas**, vullen hun naam en klas in en klikken op **Kopieer resultaat voor Canvas**. Ze ontvangen een compact resultaatoverzicht met een unieke verificatiecode (bijv. `MP-7K-700P-7C74EA`) dat ze direct in een Canvas-opdracht (tekstinvoer) kunnen plakken.

## 4. Didactische & Spelverrijkende Functies

- **⚡ Veilig falen in 3D:** studenten kunnen op elk moment hun huidige keuzes testen en zien direct in het 3D-huis wat er misgaat (spuitend overstortventiel boven 3 bar, leeggezogen sifon met rioolstank, verstopte verzamelleiding, terugstroming naar het drinkwaternet of pendelende warmtepomp).
- **🌡 IR-warmtebeeldcamera & 👁 Leidingzicht:** met één klik schakelt het 3D-huis naar infrarood-warmtebeeld (12–70 °C) om hotspots, koude radiatoren en tapwatertemperaturen zichtbaar te maken, of naar röntgen-leidingzicht om leidingen dwars door muren en vloeren te volgen.
- **🔀 Willekeurige storingsvarianten (`Scenario A` & `B`):** alle storingsklussen (`WB-02`, `WB-04`, `WB-06`) hebben meerdere realistische storingsscenario's tegen afkijken in de klas en voor extra oefening.
- **👊 Interactieve kloptest, praktijkgeluiden & onderdeel-dwarsdoorsnedes (`ℹ`):** tik zelf op de boven- en onderkant van het 3D-expansievat en hoor het verschil tussen *dof* (water) en *hol* (stikstof), met een `🔊/🔇`-knop voor in de klas en opengewerkte SVG-doorsnedes van appendages.
- **👷 Leerling-modus vs. 🏆 Vakman-modus:** begeleid oefenen met tips (Niv. 2–3) óf zelfstandig zonder hints voor de **🏅 Vakman-stempel** op het certificaat (Niv. 3–4), plus **⛶ Volledig scherm** en kamer-snelknoppen voor gebruik binnen Canvas.

## Huisstijl

De game volgt de huisstijl van ROC van Amsterdam (zoals op rocva.nl): primaire kleur rood `#e4002b` (hover `#c10d1a`), leisteenblauw `#617993`, tekstkleur `#36404d`, lichte achtergrond `#f4f5f7`, ronde kaarten en pil-knoppen, lettertype **Figtree** (lokaal meegeleverd in `fonts/`, SIL Open Font License). De leidingkleuren (koud/warm water, CV, gas, afvoer) blijven functioneel gekleurd.

