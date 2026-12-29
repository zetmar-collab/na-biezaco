export const categories = [
  { id: 'all', name: 'Dla Ciebie', icon: 'grid', short: 'Przegląd' },
  { id: 'world', name: 'Świat', icon: 'globe', short: 'Świat' },
  { id: 'technology', name: 'Technologia', icon: 'cpu', short: 'Tech' },
  { id: 'sport', name: 'Sport', icon: 'ball', short: 'Sport' },
  { id: 'culture', name: 'Kultura', icon: 'culture', short: 'Kultura' },
  { id: 'poland', name: 'Polska', icon: 'poland', short: 'Polska' },
  { id: 'business', name: 'Biznes', icon: 'business', short: 'Biznes' },
  { id: 'science', name: 'Nauka', icon: 'science', short: 'Nauka' },
  { id: 'health', name: 'Zdrowie', icon: 'health', short: 'Zdrowie' },
  { id: 'auto', name: 'Motoryzacja', icon: 'auto', short: 'Motoryzacja' },
  { id: 'ai', name: 'AI', icon: 'cpu', short: 'AI' },
  { id: 'humor', name: 'Humor', icon: 'smile', short: 'Humor' },
];
export const jokes = [
  ['Codzienność', 'Mój plan na dziś? Zrobić wszystko z listy. Zacznę od dopisania: „zrobić herbatę”.'],
  [
    'Technologia',
    'Telefon pyta, czy chcę zaakceptować wszystkie ciasteczka. Wreszcie ktoś pyta mnie o zdanie w ważnej sprawie.',
  ],
  [
    'Praca',
    'Kupiłem planer, żeby lepiej zarządzać czasem. Teraz mam dodatkowe zadanie: znaleźć planer.',
  ],
  ['Sport', 'Zrobiłem dziś dziesięć tysięcy kroków. Dziewięć tysięcy w poszukiwaniu kluczy.'],
  ['Codzienność', 'Dorosłość to ten moment, kiedy dobra gąbka do naczyń zaczyna poprawiać humor.'],
  [
    'Technologia',
    'Komputer poprosił o chwilę cierpliwości. Ja proszę o to samo od poniedziałku, ale nikt nie pokazuje paska postępu.',
  ],
  ['Kultura', 'Czytam kilka książek jednocześnie. Jedną na stoliku, drugą na półce, trzecią w planach.'],
  [
    'Praca',
    'Spotkanie mogło być mailem. Mail mógł być jednym zdaniem. Zdanie mogło być: „Miłego dnia”.',
  ],
  [
    'Codzienność',
    'Przestawiłem budzik o pięć minut wcześniej. Teraz mam pięć minut więcej na negocjacje z samym sobą.',
  ],
  ['Technologia', 'Chmura miała uporządkować moje pliki. Teraz bałagan ma widok z góry.'],
  [
    'Sport',
    'Mój zegarek zapytał, czy zaczynam trening. Nie. Po prostu zauważyłem, że autobus już jedzie.',
  ],
  [
    'Kultura',
    'Poszedłem na wystawę sztuki współczesnej. Przez pięć minut podziwiałem wyłączony projektor. Miał głębię.',
  ],
  [
    'Codzienność',
    'Znalazłem idealny sposób na mniej czasu przed ekranem: bateria na dwa procent i ładowarka w drugim pokoju.',
  ],
  ['Praca', 'Włączyłem tryb skupienia. Teraz w pełnym skupieniu zastanawiam się, co miałem zrobić.'],
  [
    'Technologia',
    'Sztuczna inteligencja potrafi wiele. Ale nadal to ja muszę powiedzieć drukarce, że papier naprawdę jest w środku.',
  ],
  [
    'Codzienność',
    'Lodówka o 23:00 nie ma nic nowego. Sprawdziłem to już cztery razy, dla rzetelności badań.',
  ],
  ['Sport', 'Lubię biegać. Szczególnie w zdaniu: „Nie muszę dziś biegać”.'],
  ['Kultura', 'Mój stos książek do przeczytania zaczął już pełnić funkcję architektoniczną.'],
  ['Codzienność', 'Dziś postanowiłem żyć chwilą. Chwila akurat chciała drzemki.'],
  ['Praca', 'Najbardziej produktywna część mojego dnia to układanie playlisty do produktywnej pracy.'],
  [
    'Technologia',
    'Zaktualizowałem aplikację. Przycisk, którego szukałem, też postanowił zacząć nowe życie.',
  ],
  ['Codzienność', 'Przepis mówił: „dopraw do smaku”. Bardzo miło, że chociaż ktoś ufa moim decyzjom.'],
  ['Sport', 'Rozciąganie zaliczone. Kabel od ładowarki wreszcie sięgnął kanapy.'],
  [
    'Kultura',
    'Obejrzałem zwiastun, recenzję i analizę zakończenia. Teraz muszę tylko znaleźć czas na film.',
  ],
].map(([topic, title], i) => ({
  id: 'joke-' + i,
  title,
  source: 'Humor autorski · Na bieżąco',
  category: 'humor',
  topic,
}));
export function fold(value) {
  return String(value)
    .toLocaleLowerCase('pl')
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .replace(/ł/g, 'l');
}
export function filterArticles(items, query = '', category = 'all') {
  const words = fold(query).trim().split(/\s+/).filter(Boolean);
  return items.filter(
    (item) =>
      (category === 'all' || category === item.category) &&
      words.every((word) =>
        fold(item.title + ' ' + item.source + ' ' + (item.topic || '')).includes(word),
      ),
  );
}
export function copyText(item) {
  return item.category === 'humor'
    ? `${item.title}\n\n${item.source}`
    : `${item.title}\n${item.source} · ${new Date(item.publishedAt).toLocaleString('pl-PL')}\n${item.url}`;
}
