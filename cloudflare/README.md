# Cloudflare — Na bieżąco

Worker pages-na-biezaco obsługuje stronę, API RSS oraz opcjonalne alerty. Konfiguracja w wrangler.jsonc zawiera domenę, KV ALERTS, harmonogram co 15 minut oraz limit 120 żądań API na minutę na adres IP w danej lokalizacji.

## Testy lokalne

W katalogu głównym wykonaj `npm ci`, następnie w cloudflare wykonaj `npm ci`. Polecenie `npm run keys` generuje lokalną parę VAPID w ignorowanym pliku .dev.vars i odmawia nadpisania istniejącego pliku. Zachowaj go w poufności.

Uruchom `npm run build`, potem `npm run smoke` (wymaga dostępu do wydawców) albo `npm run dev`. Wrangler korzysta z lokalnego magazynu. Nie włączaj alertów na prawdziwym urządzeniu podczas symulowania dostaw. Polecenie `npx wrangler deploy --dry-run` sprawdza pakiet bez publikacji.

## Publikacja i alerty

1. Przed wdrożeniem sprawdź konto, domenę i binding ALERTS. Przy pierwszej publikacji Wrangler może utworzyć przestrzeń KV. Przy istniejącej przestrzeni przypisz jej identyfikator, aby zachować dane.
2. Ustaw na Workerze sekrety VAPID_PUBLIC_KEY i VAPID_PRIVATE_KEY z jednej stałej pary przez panel lub `npx wrangler secret put VAPID_PUBLIC_KEY` i analogicznie dla drugiego klucza. Zachowaj wcześniej używaną parę, jeżeli istnieje. Nie umieszczaj kluczy w repozytorium. Opcjonalny VAPID_SUBJECT domyślnie wskazuje domenę aplikacji.
3. `npm run deploy` wykonuje testy, buduje zasoby i publikuje Worker. Po wdrożeniu sprawdź /api/health, /api/news?category=world oraz /api/alerts. Bez kluczy endpoint alertów zwraca 503. RSS działa niezależnie.
4. Na urządzeniu dodaj temat, włącz alerty i zaakceptuj zgodę. Sprawdź dostarczenie po pojawieniu się nowej wiadomości, godziny ciszy i wypisanie. Przeglądarka musi obsługiwać Web Push.

Harmonogram przetwarza do 20 subskrypcji na przebieg, potem przechodzi do następnej strony KV. Przy większej liczbie subskrypcji alerty mogą przychodzić rzadziej. Wybiera jedno najnowsze dopasowanie z dostępnego przeglądu na urządzenie. W godzinach ciszy nie wysyła powiadomień. Po ciszy może wysłać najnowsze dopasowanie. Odpowiedzi 404 i 410 usuwają wygasłą subskrypcję. Stan KV może propagować się z opóźnieniem. Usunięcie danych przeglądarki bez wyłączenia alertów nie usuwa automatycznie wpisu w KV.
