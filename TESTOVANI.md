# Testování verze 2.4.1

Datum automatizovaných kontrol: 10. 12. 2026  
Prohlížeč automatizace: Microsoft Edge, headless režim  
Způsob spuštění: přímo přes `file://`

## Výsledek

- **137 ze 137 prohlížečových a funkčních kontrol úspěšných**;
- syntaktická kontrola všech **10 JavaScriptových souborů** úspěšná;
- **166 jedinečných HTML ID**, bez duplicit;
- všechny lokální odkazy na CSS, JavaScript a obrázky jsou platné;
- žádná zachycená chyba JavaScriptu;
- žádný externí síťový požadavek;
- zachované odečtení 1 bodu za chybnou odpověď v Rychlovce.

## Ověřené oblasti

### Kompaktní úvod

- zobrazení pěti herních režimů;
- sbalené **Další nastavení** při startu;
- viditelné tlačítko **Spustit hru** při 1024 × 768 a 1280 × 720;
- přepínání režimových voleb;
- správný stav `aria-pressed` na zvolené kartě;
- nulové externí síťové požadavky při načtení přes `file://`.

### Vyskakovací nápověda režimů

- klepnutí na kartu pouze vybere režim a samo nápovědu neotevře;
- nápověda se otevře až po klepnutí na samostatnou ikonu `ⓘ` u každého z pěti režimů;
- název, ikona a stručná pravidla odpovídají vybranému režimu;
- Turnaj obsahuje vysvětlení běžného i bonusového bodování, žolíků a rozstřelu;
- Aréna vysvětluje současné odpovídání, oba typy bodování, chybu a rozstřel;
- dialog lze zavřít potvrzovacím tlačítkem, křížkem nebo klávesou `Esc`;
- po zavření se fokus vrátí na použitou informační ikonu;
- tlačítko dialogu je celé viditelné při 1024 × 768 i 1280 × 720.

### Zvýraznění aktivního týmu

- právě jeden zvýrazněný tým v Týmové soutěži;
- přepnutí zvýraznění po přechodu na další tým;
- právě jeden zvýrazněný tým ve Slovesném pexesu;
- právě jeden zvýrazněný tým v Rychlovce;
- právě jeden zvýrazněný tým a text „Na tahu“ ve Slovesném turnaji;
- dva zvýraznění hráči na začátku kola Arény;
- po odpovědi jednoho hráče zůstává zvýrazněn pouze druhý;
- přítomnost přístupného atributu `aria-current`.

### Regresní průchod režimů

- Týmová soutěž se spustí a umožní přejít na další tým;
- Pexeso vytvoří nejméně 12 karet pro šest dvojic;
- Rychlovka přijme odpověď a změní skóre o +1 nebo −1;
- Turnaj zobrazí aktivní tým a čtyři možnosti;
- Aréna otevře vlastní nastavení, spustí odpočet a zachová nezávislé odpovídání;
- všechny režimy zůstávají v jednom modulárním offline projektu.

### Regresní test střídání Turnaje

- pro dva týmy ověřeno deset po sobě jdoucích tahů přes pět kol: `1 → 2 → 1 → 2 → 1 → 2 → 1 → 2 → 1 → 2`;
- žádný tým se při dvou týmech nedostane na řadu dvakrát za sebou ani na hranici kol;
- pro tři týmy zůstává zachovaná rotace začínajícího týmu: `1 → 2 → 3 → 2 → 3 → 1`;
- pro čtyři týmy zůstává zachovaná rotace začínajícího týmu: `1 → 2 → 3 → 4 → 2 → 3 → 4 → 1`.

### Vyskakovací vyhodnocení

- Týmová soutěž zobrazí dialog po odpovědi i po odkrytí řešení;
- Pexeso po otočení druhé karty uzamkne všechny karty, nechá obě volby viditelné a zobrazí výsledek až po 650 ms;
- Turnaj ukáže správnou odpověď, vysvětlení a naváže dalším tahem;
- Aréna zobrazí dvě samostatné výsledkové karty a pokračuje do dalšího kola;
- tlačítko dialogu je celé viditelné při 1024 × 768 i 1280 × 720;
- dialog zachová offline provoz a nevytvoří žádný externí síťový požadavek.

## Spuštění automatizace

Test vyžaduje Python, Playwright a nainstalovaný Microsoft Edge:

```bash
python3 tests/smoke_test.py
```

Syntaxe JavaScriptu byla ověřena příkazem:

```bash
for f in js/*.js; do node --check "$f"; done
```

## Ruční kontroly, které ještě zbývají

Automatizace nenahrazuje ověření:

- na skutečném iPadu;
- na konkrétním interaktivním panelu školy;
- dvou skutečně současných dotyků v Aréně;
- v Safari na macOS/iPadOS;
- se čtečkou obrazovky;
- poslechem všech vložených nahrávek výslovnosti;
- pedagogickou a jazykovou kontrolou všech sloves, překladů a vět.

Tyto kontroly nejsou označeny jako provedené.
