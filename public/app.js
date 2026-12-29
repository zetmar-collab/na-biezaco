const API_ORIGIN =
  location.hostname === 'zetmar-collab.github.io' ? 'https://na-biezaco.zetmar.com.pl' : '';
import { categories, jokes, filterArticles, copyText } from './data.js';
const $ = (id) => document.getElementById(id);
const paths = {
  poland: 'M5 22V3m0 1c6-4 9 4 15 0v11c-6 4-9-4-15 0',
  business: 'M3 20h18M5 16v-4m6 4V8m6 8V3',
  science: 'M9 3h6m-5 0v7l-6 10h16l-6-10V3M8 14h8',
  health: 'M12 21 3 12C-2 5 7 0 12 7c5-7 14-2 9 5Z',
  auto: 'M3 18V11L6 5h12l3 6v7H3m0-7h18M7 14h1m8 0h1M5 18v2m14-2v2',
  search: 'm21 21-4.3-4.3M19 11a8 8 0 1 1-16 0 8 8 0 0 1 16 0',
  grid: 'M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z',
  globe: 'M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0M3 12h18M12 3c5 5 5 13 0 18-5-5-5-13 0-18',
  cpu: 'M7 7h10v10H7zM9 1v4m6-4v4M9 19v4m6-4v4M1 9h4m-4 6h4m14-6h4m-4 6h4',
  ball: 'M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0M12 7l5 4-2 6H9l-2-6 5-4M12 3v4m9 2-4 2m1 8-3-2m-9 2 3-2M3 9l4 2',
  culture: 'M3 3h7v18H3zM14 3h7v18h-7zM6 7h1m-1 4h1m10-4h1m-1 4h1M1 21h22',
  smile: 'M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0M8 14c2 4 6 4 8 0M8 9h.01M16 9h.01',
  bookmark: 'M6 3h12v18l-6-4-6 4z',
  refresh: 'M20 7a9 9 0 1 0 1 8M20 2v5h-5',
  download: 'M12 3v12m-5-5 5 5 5-5M4 16v5h16v-5',
  moon: 'M20 15A9 9 0 0 1 9 4a9 9 0 1 0 11 11',
  sun: 'M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8M12 1v3m0 16v3M1 12h3m16 0h3M4 4l2 2m12 12 2 2M4 20l2-2M18 6l2-2',
  arrow: 'M7 17 17 7M7 7h10v10',
  copy: 'M9 9h12v12H9zM5 15H3V3h12v2',
  close: 'm6 6 12 12M6 18 18 6',
  check: 'm5 12 4 4L19 6',
};
const icon = (name) =>
  `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${paths[name] || paths.grid}"/></svg>`;
function read(key, fallback) {
  try {
    return JSON.parse(localStorage.getItem('nb.' + key)) ?? fallback;
  } catch {
    return fallback;
  }
}
function write(key, value) {
  try {
    localStorage.setItem('nb.' + key, JSON.stringify(value));
    return true;
  } catch {
    return false;
  }
}
import {
  ids,
  publishers,
  validURL,
  clean,
  preferences,
  backup,
  mergeFeed,
  collect,
  newest,
  groupStories,
  watches,
  warsaw,
  edition,
} from './model.js';
import { setupAlerts } from './alerts.js';
const cached = read('feeds', {});
const feeds = {};
for (const id of ids) {
  try {
    feeds[id] = mergeFeed(null, cached?.[id]);
  } catch {
    feeds[id] = null;
  }
}
let saved = clean(read('saved', []), true),
  prefs = preferences(read('preferences', {}));
const historyList = read('read', []);
let opened = new Set(Array.isArray(historyList) ? historyList.filter(validURL) : []);
let category = 'all',
  onlySaved = false,
  query = '',
  remote = null,
  limit = 15,
  loading = false,
  searching = false,
  searchGeneration = 0,
  searchController = null;
let failures = ids.filter((id) => !feeds[id] || feeds[id].sources.some((s) => !s.ok)),
  installPrompt,
  toastTimer;
let theme = read('theme', 'system'),
  watching = false,
  unread = false,
  reading = false,
  visible = [],
  daily;
const nameOf = (id) => categories.find((c) => c.id === id)?.name || id;

function toast(message) {
  $('toast').textContent = message;
  $('toast').hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => ($('toast').hidden = true), 3500);
}
function node(tag, className, text) {
  const el = document.createElement(tag);
  if (className) el.className = className;
  if (text !== undefined) el.textContent = text;
  return el;
}
function button(name, label, action, className = 'iconbutton') {
  const b = node('button', className);
  b.type = 'button';
  b.innerHTML = icon(name);
  b.setAttribute('aria-label', label);
  b.title = label;
  b.addEventListener('click', action);
  return b;
}
async function copy(item) {
  const value = copyText(item);
  try {
    await navigator.clipboard.writeText(value);
    toast(
      item.category === 'humor'
        ? 'Uśmiech skopiowany. Podaj dalej!'
        : 'Skopiowano nagłówek, źródło i link.',
    );
  } catch {
    $('copytext').value = value;
    $('copydialog').showModal();
    $('copytext').focus();
    $('copytext').select();
  }
}
function relativeDate(value) {
  const delta = Date.now() - Date.parse(value);
  const minutes = Math.max(0, Math.floor(delta / 60000));
  return minutes < 1
    ? 'przed chwilą'
    : minutes < 60
      ? `${minutes} min temu`
      : minutes < 1440
        ? `${Math.floor(minutes / 60)} godz. temu`
        : new Date(value).toLocaleDateString('pl-PL', { day: 'numeric', month: 'short' });
}
function isSaved(item) {
  return saved.some((a) => a.id === item.id);
}
function toggleSaved(item) {
  const had = isSaved(item);
  if (!had && saved.length >= 200) {
    toast('Masz 200 zakładek. Usuń wybraną zakładkę przed zapisaniem kolejnej.');
    return;
  }
  const next = had ? saved.filter((a) => a.id !== item.id) : [item, ...saved];
  if (!write('saved', next)) {
    toast('Nie udało się zmienić zakładek. Sprawdź pamięć urządzenia.');
    return;
  }
  saved = next;
  render();
  toast(had ? 'Usunięto z zapisanych.' : 'Zapisano na tym urządzeniu.');
}
function mark(item, state = true) {
  if (state === opened.has(item.id)) return;
  if (state) opened.add(item.id);
  else opened.delete(item.id);
  if (opened.size > 1500) opened.delete(opened.values().next().value);
  if (!write('read', [...opened])) toast('Nie udało się zapisać historii.');
  render();
}
function articleLink(item) {
  const a = node('a', '', item.title);
  if (validURL(item.url)) {
    a.href = item.url;
    a.target = '_blank';
    a.rel = 'noopener noreferrer';
    a.addEventListener('click', () => setTimeout(() => mark(item), 0));
    a.addEventListener('auxclick', (e) => {
      if (e.button === 1) mark(item);
    });
  }
  return a;
}
function articleCard(item, index, others) {
  const joke = item.category === 'humor',
    meta = categories.find((c) => c.id === item.category) || {
      name: 'Wynik wyszukiwania',
      icon: 'search',
    };
  const card = node(
    'article',
    'card ' +
      item.category +
      (index === 0 && !joke ? ' lead' : '') +
      (opened.has(item.id) ? ' read' : ''),
  );
  const top = node('div', 'cardtop');
  top.append(node('span', 'tag', joke ? item.topic : meta.name));
  if (!joke) {
    const readBtn = node(
      'button',
      'readtoggle',
      opened.has(item.id) ? '✓ Przeczytane' : 'Oznacz jako przeczytane',
    );
    readBtn.setAttribute('aria-pressed', String(opened.has(item.id)));
    readBtn.onclick = () => mark(item, !opened.has(item.id));
    top.append(readBtn);
  }
  const save = button(
    isSaved(item) ? 'check' : 'bookmark',
    isSaved(item) ? 'Usuń z zapisanych' : 'Zapisz na później',
    () => toggleSaved(item),
  );
  save.setAttribute('aria-pressed', String(isSaved(item)));
  top.append(save);
  card.append(top);
  if (index === 0 && !joke) {
    const art = node('div', 'editorial-art');
    art.innerHTML = icon(meta.icon);
    art.setAttribute('aria-hidden', 'true');
    card.append(art);
  }
  const h = node('h3');
  if (joke) h.textContent = item.title;
  else h.append(articleLink(item));
  card.append(h);
  if (others.length) {
    const details = node('details');
    details.append(node('summary', '', 'Porównaj relacje (' + (others.length + 1) + ')'));
    for (const other of others) {
      const link = articleLink(other);
      link.textContent = other.source + ' · ' + other.title;
      details.append(link);
    }
    card.append(details);
  }

  const source = node('div', 'source');
  source.append(
    node('span', 'source-dot', joke ? 'N' : item.source.slice(0, 1).toLocaleUpperCase('pl')),
    node('span', 'source-name', item.source),
  );
  if (!joke) {
    const time = node('time', '', relativeDate(item.publishedAt));
    time.dateTime = item.publishedAt;
    time.title = new Date(item.publishedAt).toLocaleString('pl-PL');
    source.append(time);
  }
  card.append(source);
  const actions = node('div', 'cardactions');
  const copyButton = button(
    'copy',
    joke ? 'Kopiuj żart' : 'Kopiuj nagłówek i link',
    () => copy(item),
    'copybutton',
  );
  copyButton.append(node('span', '', 'Kopiuj'));
  actions.append(copyButton);
  if (!joke) {
    const open = articleLink(item);
    open.className = 'readlink';
    open.textContent = 'Czytaj u źródła ';
    open.target = '_blank';
    open.rel = 'noopener noreferrer';
    open.insertAdjacentHTML('beforeend', icon('arrow'));
    actions.append(open);
  } else actions.append(node('span', 'jokelabel', 'CHWILA ODDECHU'));
  card.append(actions);
  return card;
}
function renderNav() {
  for (const id of ['categories', 'bottomnav']) {
    const nav = $(id);
    if (!nav.children.length)
      for (const c of categories.filter(
        (c) =>
          id === 'categories' || ['world', 'technology', 'sport', 'culture', 'humor'].includes(c.id),
      )) {
        const b = button(c.icon, c.name, () => selectCategory(c.id), 'category');
        b.dataset.id = c.id;
        b.append(node('span', '', id === 'bottomnav' ? c.short : c.name));
        if (id === 'categories' && c.id === 'humor') b.classList.add('humor-tab');
        nav.append(b);
      }
    for (const b of nav.children) {
      const active = !onlySaved && !watching && !remote && b.dataset.id === category;
      b.classList.toggle('active', active);
      b.setAttribute('aria-pressed', String(active));
    }
  }
  $('saved').innerHTML = icon('bookmark');
  $('saved').setAttribute('aria-pressed', String(onlySaved));
  $('saved').setAttribute(
    'aria-label',
    onlySaved ? 'Wróć do przeglądu' : 'Pokaż zapisane (' + saved.length + ')',
  );
  $('watch').setAttribute('aria-pressed', String(watching));
  $('unread').setAttribute('aria-pressed', String(unread));
  $('unread').disabled = category === 'humor' && !onlySaved;
}
function reports() {
  $('reports').replaceChildren();
  for (const id of ids) {
    const row = node('div', 'report'),
      body = node('div');
    body.append(node('strong', '', nameOf(id)));
    const sources = feeds[id]?.sources || [];
    if (!sources.length) body.append(node('small', '', loading ? 'Pobieranie…' : 'Brak danych'));
    for (const s of sources)
      body.append(
        node(
          'small',
          s.ok && !failures.includes(id) ? '' : 'failed',
          s.name +
            ' · ' +
            (!s.ok || failedAll.has(id) ? 'niedostępne' : 'OK') +
            ' · ' +
            (s.at ? new Date(s.at).toLocaleString('pl-PL') : 'brak danych'),
        ),
      );
    const retry = node('button', '', 'Ponów');
    retry.disabled = loading;
    retry.setAttribute('aria-label', 'Ponów pobieranie ' + nameOf(id));
    retry.onclick = () => load([id]);
    row.append(body, retry);
    $('reports').append(row);
  }
}
const failedAll = new Set();
function renderStatus() {
  const times = Object.values(feeds)
    .filter(Boolean)
    .map((f) => Date.parse(f.fetchedAt))
    .filter(Number.isFinite);
  const oldest = times.length ? Math.min(...times) : null,
    stale = oldest && Date.now() - oldest > 15 * 60000;
  $('status').classList.toggle('offline', !navigator.onLine || Boolean(stale));
  $('status').textContent = loading
    ? 'Odświeżam wiadomości…'
    : !navigator.onLine
      ? 'Offline · ostatnio pobrany przegląd'
      : oldest
        ? (stale || failures.length ? 'Zapisany przegląd' : 'Odświeżono') +
          ' · ' +
          new Date(oldest).toLocaleString('pl-PL', {
            day: 'numeric',
            month: 'short',
            hour: '2-digit',
            minute: '2-digit',
          })
        : 'Brak pobranego przeglądu';
  $('refresh').disabled = loading;
  $('refresh').classList.toggle('spinning', loading);
  $('notice').hidden = !failures.length || loading;
  $('notice').textContent =
    'Niepełne dane w działach ' +
    failures.map(nameOf).join(', ') +
    '. Zachowano dostępne wcześniejsze nagłówki. Sprawdź stan źródeł.';
  if ($('sources').open) reports();
}
function cards(groups) {
  const root = $('articles'),
    old = new Map([...root.children].map((c) => [c.dataset.key, c]));
  const focused = document.activeElement,
    within = root.contains(focused),
    position = within ? [...root.children].indexOf(focused.closest('article')) : -1;
  const offset = within
    ? [...focused.closest('article').querySelectorAll('button,a,summary')].indexOf(focused)
    : 0;
  groups.forEach(({ item, others }, index) => {
    let card = old.get(item.id);
    const signature = JSON.stringify([item, others, isSaved(item), opened.has(item.id), index === 0]);
    if (card?.signature !== signature) {
      const next = articleCard(item, index, others);
      next.signature = signature;
      next.dataset.key = item.id;
      if (card) {
        if (card.querySelector('details[open]') && next.querySelector('details'))
          next.querySelector('details').open = true;
        card.replaceWith(next);
      }
      card = next;
    } else if (item.publishedAt) card.querySelector('time').textContent = relativeDate(item.publishedAt);
    if (root.children[index] !== card) root.insertBefore(card, root.children[index] || null);
    old.delete(item.id);
  });
  for (const el of old.values()) el.remove();
  if (within && !focused.isConnected) {
    const next = root.children[Math.min(position, root.children.length - 1)];
    (
      next?.querySelectorAll('button,a,summary')[offset] ||
      next?.querySelector('button') ||
      $('content')
    ).focus({ preventScroll: true });
  }
}
function render() {
  renderNav();
  renderStatus();
  const humor = category === 'humor' && !onlySaved;
  let items = onlySaved
    ? saved
    : (remote ??
      (humor
        ? jokes
        : watching
          ? clean(ids.flatMap((id) => feeds[id]?.articles || [])).filter((a) => watches(a, prefs.topics))
          : collect(feeds, category, prefs)));
  if (!remote) items = filterArticles(items, query);
  if (unread && !humor) items = items.filter((a) => !opened.has(a.id));
  const period = $('edition').value;
  if (period) items = edition(items, period);
  if (!humor && $('sort').value === 'source')
    items.sort((a, b) => a.source.localeCompare(b.source, 'pl'));
  else if (!humor)
    items.sort(
      (a, b) =>
        (prefs.byCategory && !onlySaved && !watching && !remote && category === 'all'
          ? prefs.order.indexOf(a.category) - prefs.order.indexOf(b.category)
          : 0) || newest(a, b),
    );
  const groups =
    prefs.group && !onlySaved && !humor
      ? groupStories(items)
      : items.map((item) => ({ item, others: [] }));
  visible = groups.slice(0, limit).map((g) => g.item);
  $('sectiontitle').textContent = onlySaved
    ? 'Zapisane na później'
    : humor
      ? 'Dawka dobrego humoru'
      : watching
        ? 'Obserwowane tematy'
        : period
          ? period === 'morning'
            ? 'Poranny przegląd'
            : 'Wieczorny przegląd'
          : query
            ? 'Wyniki dla „' + query + '”'
            : category === 'all'
              ? 'Najnowsze wiadomości'
              : nameOf(category);
  $('sort').options[0].textContent =
    prefs.byCategory && !onlySaved && !remote && !watching && category === 'all'
      ? 'Według działów'
      : 'Od najnowszych';
  const n = groups.length,
    word =
      n === 1
        ? 'wynik'
        : n % 10 >= 2 && n % 10 <= 4 && !(n % 100 >= 12 && n % 100 <= 14)
          ? 'wyniki'
          : 'wyników';
  $('sectionkicker').textContent = period
    ? 'Po jednym najnowszym nagłówku z działu · czas polski'
    : n +
      ' ' +
      word +
      (remote
        ? ' ze wszystkich działów RSS'
        : watching
          ? ' · ' + prefs.topics.join(', ')
          : query
            ? ' w pobranym przeglądzie'
            : '');
  $('articles').setAttribute('aria-busy', String(loading || searching));
  cards(groups.slice(0, limit));
  if (!n) {
    const empty = node('div', 'empty');
    empty.append(
      node(
        'h3',
        '',
        searching
          ? 'Szukam wiadomości…'
          : loading
            ? 'Pobieram najnowsze informacje…'
            : watching && !prefs.topics.length
              ? 'Dodaj tematy w „Mój przegląd”'
              : query
                ? 'Brak wyników dla tego zapytania'
                : onlySaved
                  ? 'Brak pasujących zakładek'
                  : period
                    ? 'Brak wiadomości w tym wydaniu'
                    : unread
                      ? 'Wszystko przeczytane'
                      : humor
                        ? 'Brak żartów'
                        : 'Brak wiadomości w tym widoku',
      ),
    );
    empty.append(
      node(
        'p',
        '',
        period
          ? 'Poranek obejmuje czas od wczoraj od 18 do dziś do 9. Wieczór obejmuje dzisiejsze godziny od 9 do 18.'
          : onlySaved
            ? 'Zapisuj wiadomości i żarty przyciskiem zakładki.'
            : 'Sprawdź filtry, tematy i stan źródeł.',
      ),
    );
    $('articles').append(empty);
  }
  $('more').hidden = n <= limit;
  $('more').textContent = 'Pokaż więcej (' + Math.max(0, n - limit) + ')';
  $('sort').disabled = humor;
  $('websearch').textContent = searching ? 'Szukam…' : 'Szukaj';
  $('websearch').disabled = searching;
  $('listen').disabled = !reading && !visible.length;
}
function cancelSearch() {
  searchGeneration++;
  searchController?.abort();
  searchController = null;
  searching = false;
  remote = null;
}
function selectCategory(id) {
  stopSpeech();
  cancelSearch();
  category = id;
  onlySaved = false;
  watching = false;
  limit = 15;
  $('edition').value = '';
  render();
}
async function load(selected = ids) {
  if (loading) return;
  loading = true;
  renderStatus();
  await Promise.all(
    selected.map(async (id) => {
      try {
        const r = await fetch(API_ORIGIN + '/.netlify/functions/news?category=' + id, {
          signal: AbortSignal.timeout(20000),
          cache: 'no-cache',
        });
        if (!r.ok) throw Error();
        feeds[id] = mergeFeed(feeds[id], await r.json());
        failedAll.delete(id);
      } catch {
        failedAll.add(id);
      }
    }),
  );
  failures = ids.filter((id) => failedAll.has(id) || !feeds[id] || feeds[id].sources.some((s) => !s.ok));
  loading = false;
  const stored = write('feeds', feeds);
  render();
  if (!stored) toast('Przegląd działa, ale nie udało się zapisać go offline.');
}
async function searchWeb() {
  query = $('search').value.trim();
  limit = 15;
  cancelSearch();
  if (!query || category === 'humor' || onlySaved || watching) {
    render();
    return;
  }
  $('edition').value = '';
  const generation = searchGeneration;
  searching = true;
  searchController = new AbortController();
  render();
  try {
    const r = await fetch(
      API_ORIGIN +
        '/.netlify/functions/news?category=' +
        encodeURIComponent(category === 'all' ? 'world' : category) +
        '&q=' +
        encodeURIComponent(query),
      { signal: AbortSignal.any([searchController.signal, AbortSignal.timeout(20000)]) },
    );
    const data = await r.json();
    if (!r.ok || !Array.isArray(data.articles)) throw Error();
    if (generation !== searchGeneration) return;
    remote = clean(data.articles);
    if (data.sources?.some((s) => !s.ok)) toast('Wyniki są niepełne. Część źródeł jest niedostępna.');
  } catch {
    if (generation === searchGeneration)
      toast('Nie udało się wyszukać w sieci. Wyświetlam wyniki z pobranego przeglądu.');
  } finally {
    if (generation === searchGeneration) {
      searching = false;
      render();
    }
  }
}
function applyTheme() {
  const dark =
    theme === 'dark' || (theme === 'system' && matchMedia('(prefers-color-scheme: dark)').matches);
  document.documentElement.dataset.theme = dark ? 'dark' : 'light';
  $('theme').innerHTML = icon(dark ? 'sun' : 'moon');
  $('theme').setAttribute('aria-label', dark ? 'Włącz jasny motyw' : 'Włącz ciemny motyw');
}
$('searchicon').innerHTML = icon('search');
$('dailyicon').innerHTML = icon('smile');
$('refresh').innerHTML = icon('refresh') + '<span>Odśwież</span>';
$('install').innerHTML = icon('download') + '<span>Zainstaluj</span>';
$('closeinfo').innerHTML = icon('close');
let speechId = 0;
function stopSpeech() {
  speechId++;
  if (reading) window.speechSynthesis?.cancel();
  reading = false;
  $('listen').textContent = 'Słuchaj';
}
$('listen').onclick = () => {
  if (reading) {
    stopSpeech();
    return;
  }
  if (!window.speechSynthesis) {
    toast('Brak obsługi syntezy mowy.');
    return;
  }
  const run = ++speechId,
    queue = [...visible];
  reading = true;
  $('listen').textContent = 'Zatrzymaj';
  function speak() {
    if (run !== speechId) return;
    const item = queue.shift();
    if (!item) {
      stopSpeech();
      return;
    }
    const u = new SpeechSynthesisUtterance(item.source + '. ' + item.title);
    u.lang = 'pl-PL';
    const voice = speechSynthesis.getVoices().find((v) => v.lang.startsWith('pl'));
    if (voice) u.voice = voice;
    u.onend = speak;
    u.onerror = () => {
      if (run === speechId) {
        stopSpeech();
        toast('Sprawdź dostępność polskiego głosu w systemie.');
      }
    };
    speechSynthesis.speak(u);
  }
  speak();
};
function updateDay() {
  const date = warsaw().slice(0, 10);
  if (date === $('today').dataset.date) return;
  $('today').dataset.date = date;
  $('today').textContent = new Intl.DateTimeFormat('pl-PL', {
    timeZone: 'Europe/Warsaw',
    weekday: 'long',
    day: 'numeric',
    month: 'long',
  }).format(new Date());
  daily = jokes[Math.floor(Date.parse(date) / 86400000) % jokes.length];
  $('dailyjoke').textContent = daily.title;
  if ($('edition').value) render();
}
updateDay();
setInterval(updateDay, 30000);
$('watch').onclick = () => {
  const next = !watching;
  selectCategory('all');
  watching = next;
  render();
  if (next && !prefs.topics.length) $('custom').click();
};
$('unread').onclick = () => {
  unread = !unread;
  limit = 15;
  render();
};
$('edition').onchange = () => {
  const value = $('edition').value;
  selectCategory('all');
  $('edition').value = value;
  render();
};
$('health').onclick = () => {
  reports();
  $('sources').showModal();
};
for (const el of document.querySelectorAll('[data-close]'))
  el.onclick = () => el.closest('dialog').close();
function checkbox(text, value, checked) {
  const label = node('label'),
    input = node('input');
  input.type = 'checkbox';
  input.value = value;
  input.checked = checked;
  label.append(input, document.createTextNode(text));
  return label;
}
function formValues() {
  const selected = (id) => [...$(id).querySelectorAll('input:checked')].map((e) => e.value);
  const order = selected('order'),
    sources = selected('publishers');
  if (!order.length || !sources.length)
    throw Error('Zaznacz przynajmniej jeden dział i jednego wydawcę.');
  const topics = $('terms')
    .value.split(/[,\n]/)
    .map((s) => s.trim())
    .filter(Boolean);
  if (topics.length > 15 || topics.some((t) => t.length > 60))
    throw Error('Wpisz do 15 tematów po maksymalnie 60 znaków.');
  return preferences({
    order,
    sources,
    topics,
    group: $('group').checked,
    byCategory: $('byCategory').checked,
    from: $('from').value,
    to: $('to').value,
  });
}
const alerts = setupAlerts(API_ORIGIN, formValues, (p) => {
  if (!write('preferences', p)) throw Error('Brak miejsca na ustawienia.');
  prefs = p;
  render();
});
$('custom').onclick = () => {
  $('formerror').textContent = '';
  $('order').replaceChildren();
  $('publishers').replaceChildren();
  for (const id of new Set([...prefs.order, ...ids])) {
    const row = node('div', 'preference');
    row.append(checkbox(nameOf(id), id, prefs.order.includes(id)));
    for (const up of [true, false]) {
      const b = node('button', '', up ? '↑' : '↓');
      b.type = 'button';
      b.setAttribute('aria-label', nameOf(id) + (up ? ' w górę' : ' w dół'));
      b.onclick = () => {
        if (up) row.previousElementSibling?.before(row);
        else row.nextElementSibling?.after(row);
        b.focus();
      };
      row.append(b);
    }
    $('order').append(row);
  }
  for (const name of publishers)
    $('publishers').append(checkbox(name, name, prefs.sources.includes(name)));
  $('terms').value = prefs.topics.join(', ');
  for (const key of ['group', 'byCategory']) $(key).checked = prefs[key];
  for (const key of ['from', 'to']) $(key).value = prefs[key];
  $('settings').showModal();
  alerts.status();
};
$('prefs').onsubmit = async (e) => {
  e.preventDefault();
  try {
    const value = formValues();
    if (!write('preferences', value)) throw Error('Brak miejsca na ustawienia.');
    prefs = value;
    render();
    await alerts.sync(value);
    $('settings').close();
    if (!watching) selectCategory('all');
    toast('Zapisano ustawienia.');
  } catch (err) {
    $('formerror').textContent = err.message;
  }
};
$('export').onclick = () => {
  const data = JSON.stringify({ version: 2, preferences: prefs, saved, read: [...opened], theme });
  const a = node('a');
  a.href = URL.createObjectURL(new Blob([data], { type: 'application/json' }));
  a.download = 'na-biezaco-' + warsaw().slice(0, 10) + '.json';
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 10000);
};
$('import').onclick = () => $('file').click();
$('file').onchange = async () => {
  const file = $('file').files[0];
  $('file').value = '';
  if (!file) return;
  try {
    if (file.size > 16000000) throw Error('Za duża kopia.');
    const data = backup(JSON.parse(await file.text()));
    const merged = clean([...saved, ...data.saved], true);
    if (merged.length > 200) throw Error('Po scaleniu będzie ponad 200 zakładek. Zwolnij miejsce.');
    if (
      !confirm(
        'Scalić zakładki i historię oraz zastąpić ustawienia i motyw? Aktywne alerty przejmą importowane tematy.',
      )
    )
      return;
    const changes = {
      saved: merged,
      read: [...new Set([...opened, ...data.read])].slice(-1500),
      preferences: data.preferences,
      theme: data.theme,
    };
    const before = Object.keys(changes).map((k) => ['nb.' + k, localStorage.getItem('nb.' + k)]);
    try {
      for (const [k, v] of Object.entries(changes)) localStorage.setItem('nb.' + k, JSON.stringify(v));
    } catch {
      for (const [k, v] of before.reverse())
        if (v === null) localStorage.removeItem(k);
        else localStorage.setItem(k, v);
      throw Error('Brak miejsca na kopię.');
    }
    saved = merged;
    opened = new Set(changes.read);
    prefs = data.preferences;
    theme = data.theme;
    applyTheme();
    selectCategory('all');
    $('settings').close();
    toast('Wczytano kopię.');
    try {
      await alerts.sync(prefs);
    } catch {
      toast('Wczytano kopię. Sprawdź ustawienia alertów.');
    }
  } catch (err) {
    $('formerror').textContent = err instanceof SyntaxError ? 'Nieprawidłowy plik JSON.' : err.message;
  }
};
window.addEventListener('pagehide', stopSpeech);
$('dailycopy').addEventListener('click', () => copy(daily));
$('search').addEventListener('input', () => {
  stopSpeech();
  cancelSearch();
  query = $('search').value.trim();
  limit = 15;
  render();
});
$('searchform').addEventListener('submit', (e) => {
  e.preventDefault();
  searchWeb();
});
$('saved').addEventListener('click', () => {
  stopSpeech();
  cancelSearch();
  onlySaved = !onlySaved;
  watching = false;
  $('edition').value = '';
  limit = 15;
  render();
});
$('sort').addEventListener('change', () => {
  limit = 15;
  render();
});
$('refresh').addEventListener('click', () => {
  if (category === 'humor' && !onlySaved) {
    toast('Kolekcja humoru jest już gotowa. Wybierz inny żart lub wyszukaj ulubiony temat.');
    return;
  }
  if (remote) searchWeb();
  else load();
});
$('more').addEventListener('click', () => {
  const count = $('articles').children.length;
  limit += 15;
  render();
  $('articles').children[count]?.querySelector('a,button')?.focus();
});
$('theme').addEventListener('click', () => {
  theme = document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark';
  write('theme', theme);
  applyTheme();
});
applyTheme();
matchMedia('(prefers-color-scheme: dark)').addEventListener('change', applyTheme);
$('about').addEventListener('click', () => $('info').showModal());
$('closeinfo').addEventListener('click', () => $('info').close());
$('closecopy').addEventListener('click', () => $('copydialog').close());
function showInstallHelp(message) {
  if (message) $('installstatus').textContent = message;
  $('installnow').hidden = !installPrompt;
  if (!$('installhelp').open) $('installhelp').showModal();
}
async function installApp() {
  if (!installPrompt) {
    showInstallHelp();
    return;
  }
  const prompt = installPrompt;
  installPrompt = null;
  $('installnow').hidden = true;
  try {
    await prompt.prompt();
    const choice = await prompt.userChoice;
    if (choice.outcome === 'accepted') $('installhelp').close();
    else
      showInstallHelp(
        'Okno instalacji zostało zamknięte. Jeśli chcesz spróbować ponownie, użyj menu przeglądarki opisanego poniżej.',
      );
  } catch {
    showInstallHelp(
      'Nie udało się otworzyć okna instalacji. Użyj menu Chrome lub Edge według instrukcji poniżej.',
    );
  }
}
window.addEventListener('beforeinstallprompt', (event) => {
  event.preventDefault();
  installPrompt = event;
  $('installnow').hidden = false;
});
$('install').addEventListener('click', installApp);
$('installnow').addEventListener('click', installApp);
$('closeinstall').addEventListener('click', () => $('installhelp').close());
window.addEventListener('appinstalled', () => {
  $('install').hidden = true;
  $('installhelp').close();
  toast('Aplikacja zainstalowana. Dobrego przeglądania!');
});
if (matchMedia('(display-mode: standalone)').matches || navigator.standalone) $('install').hidden = true;
window.addEventListener('offline', renderStatus);
window.addEventListener('online', () => {
  renderStatus();
  load();
});
document.addEventListener('visibilitychange', () => {
  if (!document.hidden) {
    updateDay();
    renderStatus();
    const times = Object.values(feeds)
      .filter(Boolean)
      .map((f) => Date.parse(f.fetchedAt));
    if (failures.length || !times.length || Date.now() - Math.min(...times) > 600000) load();
  }
});
setInterval(() => {
  if (!document.hidden && navigator.onLine) load();
}, 600000);
if ('serviceWorker' in navigator)
  navigator.serviceWorker
    .register('./sw.js')
    .catch(() => toast('Tryb offline jest niedostępny w tej przeglądarce.'));
if (location.hash === '#obserwowane') watching = true;
window.addEventListener('hashchange', () => {
  if (location.hash === '#obserwowane') {
    selectCategory('all');
    watching = true;
    render();
  }
});
render();
load();
navigator.serviceWorker?.addEventListener('message', (e) => {
  if (e.data === 'watch') {
    selectCategory('all');
    query = '';
    $('search').value = '';
    unread = false;
    watching = true;
    render();
    load();
  }
});
