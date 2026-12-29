# Na bieżąco 2.0

Polska aplikacja PWA na telefon i komputer. Wersja lokalna korzysta z kanałów RSS. Domena docelowa to https://na-biezaco.zetmar.com.pl, a wersja Pages działa pod https://zetmar-collab.github.io/na-biezaco/. Publikacje są niezależne.

## Uruchomienie

Użyj Node.js 22.13+ lub 24+ i npm. W katalogu głównym wykonaj `npm ci`, potem `npm run dev`. Otwórz http://127.0.0.1:4175 (port można zmienić przez PORT). Prosty serwer deweloperski obsługuje RSS. Pełny backend z alertami uruchomisz według [instrukcji Cloudflare](cloudflare/README.md).

- `npm test` sprawdza model danych, RSS, API i Web Push bez wysyłki.
- `npm run lint` sprawdza JavaScript. `npm run check` wykonuje kontrolę typów modelu, danych, serwera i API Workera.
- `npm run build` tworzy dist oraz wersjonuje manifest i pamięć offline.
- `npm run test:ui` po zbudowaniu uruchamia testy w zainstalowanym Edge. Można wskazać Chrome przez BROWSER=chrome i katalog przez UI_DIR. Test używa osobnego profilu, przykładowych wiadomości oraz symulacji mowy.
- GitHub Actions publikuje dist na Pages po zmianie main. Najpierw zaktualizuj Worker, aby nowe działy działały również na Pages. Netlify korzysta ze wspólnego API RSS, bez obsługi alertów.

## Korzystanie

- „Mój przegląd” pozwala wybrać wydawców, działy, ich kolejność i grupowanie. Ustawienia dotyczą widoku „Dla Ciebie”. Na telefonie listę działów przewija się w bok.
- Polska, Świat, Technologia, Sport, Kultura, Biznes, Nauka, Zdrowie i Motoryzacja korzystają łącznie z 15 kanałów RMF24, Polsat News, Antyweb, Spider’s Web i Interii. AI wybiera nagłówki technologiczne według słów kluczowych. Lista kanałów jest w server/news.mjs.
- Wpisywanie filtruje lokalnie. „Szukaj” wysyła zapytanie do serwera i przeszukuje wszystkie dostępne wpisy RSS z ostatnich 7 dni przed wyborem 60 najnowszych dopasowań. Wydawcy mogą udostępniać krótszą historię. Humor, Obserwowane i Zapisane korzystają z lokalnego filtra.
- „Obserwowane” dopasowuje do 15 tematów do pobranych nagłówków i wydawców. Dział pokazuje do 60 aktualnych wiadomości. Kanały są buforowane przez 5 minut. W razie awarii serwer może zwrócić poprzedni odczyt przez dobę, a urządzenie zachowuje ostatni przegląd. „Stan źródeł” umożliwia ponowienie pobrania działu.
- Poranek obejmuje okres od 18 poprzedniego dnia do 9 rano, wieczór od 9 do 18 czasu polskiego. Wydanie zawiera najnowszy dostępny artykuł z każdego wybranego działu. Podczas trwania przedziału zestawienie się uzupełnia. Grupowanie porównuje słowa w tytułach różnych wydawców z ostatnich 24 godzin względem danej publikacji. Dopasowania mogą być niedokładne.
- Otwarcie artykułu oznacza go jako przeczytany. Stan można zmienić ręcznie. „Słuchaj” czyta widoczną listę głosem dostępnym w systemie. Dostawca systemowej syntezy może korzystać z sieci.
- Pełny tekst otwiera się u wydawcy. Kopiowanie obejmuje nagłówek, źródło, datę i link. Humor zawiera 24 żarty i żart dnia.
- Instalacja wymaga HTTPS lub localhost. W Chrome i Edge użyj „Zainstaluj”, w Safari na iPhonie wybierz Udostępnij i Do ekranu początkowego. Po pierwszym udanym pobraniu dostępne są interfejs, ostatni przegląd i zakładki offline.

## Dane i prywatność

Przegląd, zakładki, motyw, preferencje i historia do 1500 linków są lokalne (nb.feeds, nb.saved, nb.theme, nb.preferences, nb.read). Wyczyszczenie danych przeglądarki je usuwa. Domeny mają osobne dane. Kopia JSON zawiera prywatne tematy i historię. Import scala zakładki do limitu 200 oraz historię i zastępuje preferencje oraz motyw po potwierdzeniu. Nie przenosi subskrypcji.

Zapytanie wyszukiwania trafia do API w adresie URL. Aplikacja nie przekazuje go wydawcom. RSS jest pobierany ze stałej listy hostów przez HTTPS, z limitem 2 MB, czasem 14 sekund i kontrolą przekierowań. Strona odświeża przegląd co 10 minut podczas korzystania. Opcjonalne alerty wymagają zgody i zapisują na serwerze dane subskrypcji, tematy, godziny ciszy oraz czas ostatniego dopasowania. Wyłącz je w aplikacji przed usunięciem jej danych. Bez kont i analityki.
