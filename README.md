# Slovesná výzva 4.5a – verze 2.4.1

Kompletní modulární offline aplikace pro procvičování anglických nepravidelných sloves na Windows, macOS, iPadu a interaktivním panelu.

## Spuštění

1. Rozbalte celý ZIP do jedné složky.
2. Otevřete `index.html` v Microsoft Edge, Safari, Chrome nebo Firefoxu.
3. Internet ani lokální server nejsou potřeba.

> Soubor `index.html` a složky `assets`, `css` a `js` musí zůstat pohromadě.

## Co je nové ve verzi 2.4.1

- klepnutí na kartu herního režimu hru pouze vybere; jednoduchou vyskakovací nápovědu otevře až malá ikona `ⓘ`;
- nápověda vysvětluje princip a bodování všech pěti režimů včetně Turnaje a Arény;
- dialog lze zavřít velkým tlačítkem, křížkem, klávesou `Esc` nebo klepnutím mimo okno;
- dialog vrací fokus na použitou informační ikonu a drží ovládání klávesou `Tab` uvnitř okna;
- společné vyskakovací vyhodnocení uprostřed obrazovky;
- v Pexesu se vyhodnocení otevře s prodlevou 650 ms, aby obě otočené karty zůstaly před zobrazením dialogu viditelné a uzamčené;
- velké dotykové tlačítko samo pokračuje do dalšího tahu nebo kola;
- v Aréně okno současně ukazuje výsledek obou hráčů, bodovou změnu, celkové skóre, správnou odpověď a vysvětlení;
- stejné vyhodnocení používají Týmová soutěž, Pexeso, procvičování chyb, konec tahu Rychlovky, Turnaj i Aréna;
- správná, chybná a neutrální odpověď mají odlišné barvy a ikony;
- dialog drží fokus na tlačítku, podporuje klávesu Enter a přizpůsobuje se nízké obrazovce;
- kompletní společná verze se všemi pěti herními režimy;
- kompaktní úvod rozdělený na dva kroky: **Vyber herní režim** a **Připrav týmy**;
- méně používané volby jsou ve sbalené nabídce **Další nastavení**;
- hlavní tlačítko ke spuštění zůstává viditelné i při 1024 × 768 a 1280 × 720;
- jednotný výrazný štítek **PRÁVĚ ODPOVÍDÁ**;
- aktivní tým je zvětšený, barevně orámovaný a oddělený od ztlumených soupeřů;
- stejné zvýraznění funguje v Týmové soutěži, Pexesu, Rychlovce a Turnaji;
- v Aréně jsou zvýrazněni oba hráči, dokud neodpoví; po odpovědi zůstane zvýrazněný jen hráč, který ještě vybírá;
- stav aktivního týmu se oznamuje také pomocí `aria-live`.

## Herní režimy

- **Týmová soutěž** – rozmanité úlohy, chytré opakování, bonusy, žolíky a offline výslovnost.
- **Slovesné pexeso** – spravedlivá nebo klasická pravidla pro 1–4 týmy.
- **Rychlovka** – časované kolo pro každý tým; správná odpověď +1 bod, chybná −1 bod.
- **Slovesný turnaj** – 2–4 týmy, 5–20 kol, bonusová kola, žolíky a rozstřel.
- **Slovesná aréna** – dva současně odpovídající hráči na jednom zařízení.

## Slovesná aréna

- 5, 10, 15 nebo 20 kol;
- čas 10, 15, 20 nebo 30 sekund;
- lehká, střední, těžká nebo smíšená obtížnost;
- klasické nebo rychlostní bodování;
- stejné zadání a pořadí odpovědí pro oba hráče;
- nezávislé ovládání obou stran;
- skutečné pozastavení času a automatická pauza při přepnutí aplikace na pozadí;
- statistiky a rozstřel při shodném skóre.

Pro současnou hru je doporučené zařízení na šířku. Podporu dvou současných dotyků je nutné prakticky ověřit na konkrétním interaktivním panelu.

## Struktura projektu

```text
Slovesna_vyzva_4_5a_OFFLINE_v2.4.1/
├── index.html
├── README.md
├── TESTOVANI.md
├── assets/
│   └── logo.png
├── css/
│   ├── base.css
│   ├── tournament.css
│   ├── arena.css
│   ├── evaluation-modal.css
│   ├── mode-help.css
│   ├── christmas.css
│   └── v24.css
├── js/
│   ├── data.js
│   ├── audio-data.js
│   ├── active-responder.js
│   ├── evaluation-modal.js
│   ├── christmas-theme.js
│   ├── app.js
│   ├── mode-help.js
│   ├── tournament.js
│   ├── arena-timer.js
│   ├── arena-scoring.js
│   └── arena.js
└── tests/
    └── smoke_test.py
```

- `base.css` a `app.js` – společné rozhraní a původní herní režimy;
- `v24.css` – kompaktní úvod a společný vizuální stav odpovídajícího týmu;
- `active-responder.js` – jednotné zvýraznění a přístupné oznámení aktivního týmu;
- `evaluation-modal.js` a `evaluation-modal.css` – společné přístupné vyskakovací vyhodnocení;
- `mode-help.js` a `mode-help.css` – jednoduchá přístupná nápověda ke všem pěti herním režimům;
- `data.js` – databáze sloves a větných úloh;
- `audio-data.js` – vložená offline zvuková data;
- `tournament.js` a `tournament.css` – Slovesný turnaj;
- `arena.js`, `arena-timer.js`, `arena-scoring.js` a `arena.css` – Slovesná aréna;
- `tests/smoke_test.py` – automatizovaný průchod všech pěti režimů.

## Offline provoz a soukromí

Aplikace nepoužívá CDN, externí API ani online fonty. Nevyžaduje registraci, neposílá jména žáků na server a při testu nevytvořila žádný externí síťový požadavek.

## Vánoční vzhled

Vánoční motiv se od 1. do 26. prosince zapne automaticky podle místního data v prohlížeči.
Náhled je možné otevřít kdykoli přidáním `?theme=christmas` za cestu k `index.html`.
Ruční vypnutí náhledu je možné parametrem `?theme=classic`.

## Další vývoj

Před úpravami vytvořte Git commit. Po změnách spusťte syntaxové a regresní kontroly popsané v `TESTOVANI.md`.
