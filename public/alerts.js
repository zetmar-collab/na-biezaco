export function setupAlerts(origin, values, save) {
  const button = document.getElementById('push'),
    state = document.getElementById('pushState');
  let subscription, publicKey;
  const supported = 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;
  async function api(data = null) {
    const response = await fetch(origin + '/api/alerts', {
      method: data ? 'POST' : 'GET',
      headers: data ? { 'Content-Type': 'application/json' } : {},
      body: data ? JSON.stringify(data) : undefined,
      signal: AbortSignal.timeout(10000),
    });
    if (!response.ok || !response.headers.get('content-type')?.includes('application/json'))
      throw Error('Alerty wymagają konfiguracji Web Push na serwerze Cloudflare.');
    return response.json();
  }
  function label() {
    button.textContent = subscription ? 'Wyłącz alerty' : 'Włącz alerty';
  }
  async function status() {
    button.disabled = true;
    state.textContent = 'Sprawdzam dostępność…';
    try {
      if (!supported)
        throw Error('Ta przeglądarka nie obsługuje alertów. Na iPhonie otwórz zainstalowaną aplikację.');
      const registration = await navigator.serviceWorker.getRegistration();
      subscription = await registration?.pushManager.getSubscription();
      label();
      publicKey = (await api()).key;
      if (!registration?.active || !publicKey)
        throw Error('Alerty nie są jeszcze dostępne. Spróbuj ponownie po odświeżeniu.');
      state.textContent = subscription
        ? 'Alerty aktywne. Zapisz zmiany, aby zaktualizować tematy.'
        : 'Wymagana jest zgoda przeglądarki.';
      button.disabled = false;
    } catch (e) {
      state.textContent = e.message;
    }
  }
  async function send(p, remove = false) {
    await api({
      subscription: subscription.toJSON(),
      topics: p?.topics,
      from: p?.from,
      to: p?.to,
      remove,
    });
  }
  async function disable() {
    await send(null, true);
    await subscription.unsubscribe();
    subscription = null;
  }
  button.onclick = async () => {
    button.disabled = true;
    try {
      if (subscription) {
        await disable();
        state.textContent = 'Wyłączono alerty.';
      } else {
        const p = values();
        if (!p.topics.length) throw Error('Najpierw wpisz obserwowane tematy.');
        if ((await Notification.requestPermission()) !== 'granted')
          throw Error('Brak zgody na powiadomienia.');
        const reg = await navigator.serviceWorker.ready;
        subscription = await reg.pushManager.subscribe({
          userVisibleOnly: true,
          applicationServerKey: publicKey,
        });
        try {
          save(p);
          await send(p);
        } catch (err) {
          await subscription.unsubscribe();
          subscription = null;
          throw err;
        }
        state.textContent = 'Włączono alerty i zapisano ustawienia.';
      }
    } catch (e) {
      state.textContent = e.message;
    } finally {
      label();
      button.disabled = false;
    }
  };
  return {
    status,
    async sync(p) {
      if (!subscription && supported) {
        const reg = await navigator.serviceWorker.getRegistration();
        subscription = await reg?.pushManager.getSubscription();
      }
      if (!subscription) return;
      try {
        if (p.topics.length) await send(p);
        else await disable();
      } catch {
        throw Error(
          'Ustawienia zapisano lokalnie. Nie udało się zaktualizować alertów na serwerze. Ponów zapis.',
        );
      }
    },
  };
}
