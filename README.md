# Obrona Rohanu

[Zagraj w przeglądarce](https://bkotrys.github.io/advent-of-slop-18-tower-defense/) · [Advent of AI Slop](https://advent-of-slop.quesma.com) · Dzień 18 · Tower defense

Utrzymaj bramę przez minutę. O świcie nadjedzie jazda i dostaniesz 90 sztuk złota. Potem broń się jak najdłużej. Nowa fala nadciąga co 20 sekund, a co trzecią prowadzi Varg. Rekord zostaje w tej przeglądarce.

## PL / EN

Domyślnie gra jest po polsku. Język możesz zmienić w menu głównym, podczas pauzy i na ekranie wyniku. Przeglądarka zapamiętuje wybór.

Select **EN** in the main menu, pause menu or results screen to play in English. Switching languages keeps your current battle and best time. Select **PL** to switch back.

## Jak grać

- Kliknij **Rozpocznij obronę**, wybierz stanowiska ze znakiem **+** i daj sygnał przyciskiem **Rozpocznij bitwę**. Przed bitwą możesz zmieniać ustawienie za darmo.
- Łucznicy szybko ostrzeliwują piechotę, balisty przebijają pancerze, katapulty trafiają całe grupy. Klikaj wieże, by ulepszać je do III poziomu. Po świcie możesz kupić smołę, która zwiększa obrażenia na 25 sekund.
- Klikaj portrety lub używaj klawiszy **1–5**, żeby wezwać jazdę, wystrzelić salwę, naprawić bramę, zadąć w róg lub wystawić mur tarcz.
- Kółko myszy, dwa palce albo **+ / −** zmieniają zbliżenie. Przeciąganie przesuwa przybliżony widok. **Spacja** wstrzymuje grę, **M** przełącza dźwięk.

## Inspiracje i materiały

To autorska, niekanoniczna bitwa na pograniczu Rohanu. Rola kawalerii, nocny szturm i nadejście odsieczy nawiązują do opisów [Rohanu](https://tolkiengateway.net/wiki/Rohan) oraz [bitwy o Rogaty Gród](https://www.encyclopedia-of-arda.com/b/battleofthehornburg.html). Pomysł na drugą drogę ataku wziął się z opisów [fortyfikacji](https://tolkiengateway.net/wiki/Deeping-stream) i [oblężenia](https://tolkiengateway.net/wiki/Battle_of_the_Hornburg). Układ doliny, dowódcy i przebieg fal powstały na potrzeby gry.

- Wbudowane narzędzie OpenAI ImageGen wygenerowało [okładkę](./src/cover.webp), [teren](./src/field.webp) i [portrety](./src/heroes.webp). [Prompty i nazwy plików](./artwork.txt).
- Modele wojsk, koni, machin i murów powstają w kodzie z użyciem [Three.js](https://threejs.org/). Ruch, zasięgi i obrażenia oblicza symulacja z krokiem 1/60 s. Drogi, skala obiektów i balistyka są uproszczone dla czytelności planszy.
- [Muzyka i efekty](./src/sound.ts) powstają na bieżąco w [Web Audio API](https://developer.mozilla.org/en-US/docs/Web/API/Web_Audio_API). Gra nie zawiera nagrań filmowych.
- Ikony pochodzą z [Lucide](https://lucide.dev/). Kroje [Cinzel](https://fontsource.org/fonts/cinzel), [Lora](https://fontsource.org/fonts/lora) i [Inter](https://fontsource.org/fonts/inter) są dołączone lokalnie.

## Jak powstała gra

Agent OpenAI Codex z modelem `gpt-6.3-astra` pracował na [szablonie Quesma](https://github.com/QuesmaOrg/advent-of-slop-template). Licznik sesji dla 18 grudnia do etapu przygotowania publikacji wskazał około 14,56 mln tokenów, w tym 13,98 mln wejściowych z pamięci podręcznej i 53 tys. wyjściowych. To różnica wskazań sesji tekstowej, bez osobnej wyceny generowania grafik.

Gra wymaga WebGL 2. Do pracy lokalnej użyj wersji Node.js z [pliku .nvmrc](./.nvmrc) oraz pnpm. GitHub Actions publikuje wersję z gałęzi `main`.

```sh
pnpm install --frozen-lockfile
pnpm dev
pnpm test
pnpm build
```
