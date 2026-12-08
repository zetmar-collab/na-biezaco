# Na bieżąco

Mobilna aplikacja PWA po polsku: świat, technologia, sport, kultura i humor. Działa również na komputerze.

Aplikacja: https://na-biezaco-marek.netlify.app

## Funkcje

- Nagłówki z polskiej edycji Google News RSS, z datą i źródłem, sortowane od najnowszych.
- Wyszukiwanie w pobranych wiadomościach podczas pisania; przycisk „Szukaj” wyszukuje w Google News z ostatnich 7 dni. Wyniki wyszukiwania sieciowego dotyczą wszystkich tematów. Humor i zapisane treści są przeszukiwane lokalnie.
- Kopiowanie nagłówka, źródła, daty i linku. Gdy przeglądarka blokuje schowek: okno z zaznaczonym tekstem do ręcznego skopiowania.
- 24 autorskie żarty, żart dnia i kopiowanie humoru.
- Zakładki (do 200), jasny i ciemny motyw, instalacja na telefonie.
- Ostatni przegląd i zakładki offline, bez konta i analityki.
- Odświeżanie przy otwarciu, przyciskiem, po odzyskaniu połączenia i co 10 minut na widocznym ekranie. Brak działania w tle po zamknięciu aplikacji.

## Uruchomienie

Node.js 22 lub nowszy. `npm ci`, następnie `npm run dev`. Otwórz `http://127.0.0.1:4175`.

`npm test` uruchamia testy parsowania RSS, walidacji sieci, wyszukiwania i kopiowania. `npm run build` tworzy `dist`. Netlify wdraża `dist` i funkcję `netlify/functions/news.mjs` według `netlify.toml`.

## Instalacja

Otwórz wdrożony adres HTTPS. Android/Chrome: „Zainstaluj” w aplikacji lub menu → Zainstaluj aplikację. iPhone/Safari: Udostępnij → Do ekranu początkowego. Przycisk instalacji pokazuje instrukcje, jeśli system nie udostępnia okna instalacji.

## Źródła i ograniczenia

Kategorie World, Technology i Sports pochodzą z kanałów tematycznych Google News w polskiej edycji. Kultura jest zapytaniem o kulturę, teatr, literaturę, wystawy, muzykę i kino z ostatnich 3 dni. Wiadomości starsze niż 7 dni są pomijane, maksymalnie 60 na kanał. Google wybiera zestaw artykułów, aplikacja sortuje go według daty. Nie jest to kompletna lista wszystkich publikacji. Nagłówki mogą powielać temat u różnych wydawców.

Pełny artykuł otwiera się w nowej karcie u wydawcy przez link Google News. Nie kopiujemy pełnych artykułów i nie obchodzimy płatnych dostępów. Dostępność, język i poprawność nagłówków zależą od źródeł. Humor to stała kolekcja autorska, bez pozorowania aktualnych zdarzeń.

Przeglądarka → funkcja Netlify → stały host `news.google.com`. Bez dowolnego pobierania adresów użytkownika. Limit XML 2 MB, czas 14 s, DTD i ENTITY są odrzucane, tekst renderowany przez `textContent`, linki tylko HTTPS. Odpowiedzi są buforowane do 5 minut. Brak kluczy API.

## Dane lokalne

`localStorage`: `nb.feeds`, `nb.saved`, `nb.theme`. Pamięć service workera zawiera wyłącznie interfejs. Przegląd i zakładki są osobne na każdym urządzeniu, usuwane przy czyszczeniu danych przeglądarki. Dane nie są synchronizowane. Użytkownik może wyszukiwać prywatne hasła, dlatego aplikacja uprzedza, że zapytania trafiają do Google przez Netlify. Bez skryptów śledzących i zewnętrznych fontów.
