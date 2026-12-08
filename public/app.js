const API_ORIGIN = location.hostname === 'zetmar-collab.github.io' ? 'https://na-biezaco-marek.netlify.app' : '';
import {categories,jokes,filterArticles,copyText} from './data.js';
const $=id=>document.getElementById(id);
const paths={search:'m21 21-4.3-4.3M19 11a8 8 0 1 1-16 0 8 8 0 0 1 16 0',grid:'M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z',globe:'M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0M3 12h18M12 3c5 5 5 13 0 18-5-5-5-13 0-18',cpu:'M7 7h10v10H7zM9 1v4m6-4v4M9 19v4m6-4v4M1 9h4m-4 6h4m14-6h4m-4 6h4',ball:'M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0M12 7l5 4-2 6H9l-2-6 5-4M12 3v4m9 2-4 2m1 8-3-2m-9 2 3-2M3 9l4 2',culture:'M3 3h7v18H3zM14 3h7v18h-7zM6 7h1m-1 4h1m10-4h1m-1 4h1M1 21h22',smile:'M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0M8 14c2 4 6 4 8 0M8 9h.01M16 9h.01',bookmark:'M6 3h12v18l-6-4-6 4z',refresh:'M20 7a9 9 0 1 0 1 8M20 2v5h-5',download:'M12 3v12m-5-5 5 5 5-5M4 16v5h16v-5',moon:'M20 15A9 9 0 0 1 9 4a9 9 0 1 0 11 11',sun:'M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8M12 1v3m0 16v3M1 12h3m16 0h3M4 4l2 2m12 12 2 2M4 20l2-2M18 6l2-2',arrow:'M7 17 17 7M7 7h10v10',copy:'M9 9h12v12H9zM5 15H3V3h12v2',close:'m6 6 12 12M6 18 18 6',check:'m5 12 4 4L19 6'};
const icon=name=>`<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${paths[name]||paths.grid}"/></svg>`;
function read(key,fallback){try{return JSON.parse(localStorage.getItem('nb.'+key))??fallback;}catch{return fallback;}}
function write(key,value){try{localStorage.setItem('nb.'+key,JSON.stringify(value));return true;}catch{return false;}}
const cached=read('feeds',{});
let feeds=Object.fromEntries(categories.filter(c=>c.id!=='all'&&c.id!=='humor').map(c=>[c.id,Array.isArray(cached[c.id]?.articles)?cached[c.id]:null]));
let saved=read('saved',[]);if(!Array.isArray(saved))saved=[];
saved=saved.filter(a=>a&&typeof a.title==='string'&&(a.category==='humor'||validURL(a.url)));
let category='all',onlySaved=false,query='',remote=null,limit=15,loading=false,searching=false,searchGeneration=0,searchController=null;
let failures=[],installPrompt,toastTimer;
let theme=read('theme','system');
function validURL(value){try{const u=new URL(value);return u.protocol==='https:'&&!u.username&&!u.password;}catch{return false;}}
function toast(message){$('toast').textContent=message;$('toast').hidden=false;clearTimeout(toastTimer);toastTimer=setTimeout(()=>$('toast').hidden=true,3500);}
function node(tag,className,text){const el=document.createElement(tag);if(className)el.className=className;if(text!==undefined)el.textContent=text;return el;}
function button(name,label,action,className='iconbutton'){const b=node('button',className);b.type='button';b.innerHTML=icon(name);b.setAttribute('aria-label',label);b.title=label;b.addEventListener('click',action);return b;}
function getArticles(){const seen=new Set();return Object.values(feeds).flatMap(f=>f?.articles||[]).filter(a=>!seen.has(a.id)&&seen.add(a.id)).sort((a,b)=>Date.parse(b.publishedAt)-Date.parse(a.publishedAt));}
function isSaved(item){return saved.some(a=>a.id===item.id);}
function toggleSaved(item){const had=isSaved(item),next=had?saved.filter(a=>a.id!==item.id):[item,...saved].slice(0,200);if(!write('saved',next)){toast('Zakładka nie została zapisana. Pamięć urządzenia jest pełna lub zablokowana.');return;}saved=next;render();toast(had?'Usunięto z zapisanych.':'Zapisano na tym urządzeniu.');}
async function copy(item){const value=copyText(item);try{await navigator.clipboard.writeText(value);toast(item.category==='humor'?'Uśmiech skopiowany. Podaj dalej!':'Skopiowano nagłówek, źródło i link.');}catch{$('copytext').value=value;$('copydialog').showModal();$('copytext').focus();$('copytext').select();}}
function relativeDate(value){const delta=Date.now()-Date.parse(value);const minutes=Math.max(0,Math.floor(delta/60000));return minutes<1?'przed chwilą':minutes<60?`${minutes} min temu`:minutes<1440?`${Math.floor(minutes/60)} godz. temu`:new Date(value).toLocaleDateString('pl-PL',{day:'numeric',month:'short'});}
function articleCard(item,index){
 const joke=item.category==='humor',meta=categories.find(c=>c.id===item.category)||{name:'Wynik wyszukiwania',icon:'search'};
 const card=node('article',`card ${item.category}${index===0&&!joke?' lead':''}`);
 const top=node('div','cardtop');const tag=node('span','tag',joke?item.topic:meta.name);top.append(tag);
 const save=button(isSaved(item)?'check':'bookmark',isSaved(item)?'Usuń z zapisanych':'Zapisz na później',()=>toggleSaved(item));save.setAttribute('aria-pressed',String(isSaved(item)));top.append(save);card.append(top);
 if(index===0&&!joke){const art=node('div','editorial-art');art.innerHTML=icon(meta.icon);art.setAttribute('aria-hidden','true');card.append(art);}
 const h=node('h3');if(joke)h.textContent=item.title;else{const link=node('a','',item.title);link.href=validURL(item.url)?item.url:'#';link.target='_blank';link.rel='noopener noreferrer';h.append(link);}card.append(h);
 const source=node('div','source');source.append(node('span','source-dot',joke?'N':item.source.slice(0,1).toLocaleUpperCase('pl')),node('span','source-name',item.source));
 if(!joke){const time=node('time','',relativeDate(item.publishedAt));time.dateTime=item.publishedAt;time.title=new Date(item.publishedAt).toLocaleString('pl-PL');source.append(time);}card.append(source);
 const actions=node('div','cardactions');const copyButton=button('copy',joke?'Kopiuj żart':'Kopiuj nagłówek i link',()=>copy(item),'copybutton');copyButton.append(node('span','', 'Kopiuj'));actions.append(copyButton);
 if(!joke){const open=node('a','readlink','Czytaj u źródła ');open.href=item.url;open.target='_blank';open.rel='noopener noreferrer';open.insertAdjacentHTML('beforeend',icon('arrow'));actions.append(open);}else actions.append(node('span','jokelabel','CHWILA ODDECHU'));card.append(actions);return card;
}
function renderNav(){for(const id of ['categories','bottomnav']){
 $(''+id).replaceChildren();const options=id==='bottomnav'?categories.filter(c=>c.id!=='all'):categories;
 for(const c of options){const b=button(c.icon,c.name,()=>selectCategory(c.id), 'category'+(!onlySaved&&category===c.id?' active':''));b.append(node('span','',id==='bottomnav'?c.short:c.name));b.setAttribute('aria-pressed',String(!onlySaved&&category===c.id));if(id==='categories'&&c.id==='humor')b.classList.add('humor-tab');$(id).append(b);}
} $('saved').innerHTML=icon('bookmark');$('saved').setAttribute('aria-pressed',String(onlySaved));$('saved').setAttribute('aria-label',onlySaved?'Wróć do przeglądu':`Pokaż zapisane (${saved.length})`);}
function renderStatus(){
 const times=Object.values(feeds).filter(Boolean).map(f=>Date.parse(f.fetchedAt)).filter(Number.isFinite);
 const oldest=times.length?Math.min(...times):null,stale=oldest&&Date.now()-oldest>15*60000;
 $('status').classList.toggle('offline',!navigator.onLine||Boolean(stale));
 $('status').textContent=loading?'Odświeżam wiadomości…':!navigator.onLine?'Offline · ostatnio pobrany przegląd':oldest?`${stale?'Zapisany przegląd':'Odświeżono'} · ${new Date(oldest).toLocaleString('pl-PL',{day:'numeric',month:'short',hour:'2-digit',minute:'2-digit'})}`:'Brak pobranego przeglądu';
 $('refresh').disabled=loading;$('refresh').classList.toggle('spinning',loading);
 $('notice').hidden=!failures.length;
 if(failures.length)$('notice').textContent=`Nie udało się odświeżyć: ${failures.map(id=>categories.find(c=>c.id===id)?.name).join(', ')}. Dostępne wcześniejsze wiadomości pozostają widoczne. Użyj „Odśwież”, by spróbować ponownie.`;
}
function render(){
 renderNav();renderStatus();
 let items=onlySaved?saved:remote?remote:category==='humor'?jokes:getArticles();
 items=remote&&!onlySaved?items:filterArticles(items,query,onlySaved?'all':category);
 if($('sort').value==='source')items.sort((a,b)=>a.source.localeCompare(b.source,'pl'));
 else if(category!=='humor')items.sort((a,b)=>Date.parse(b.publishedAt||0)-Date.parse(a.publishedAt||0));
 const heading=onlySaved?'Zapisane na później':category==='humor'?'Dawka dobrego humoru':query?`Wyniki: „${query}”`:category==='all'?'Najnowsze wiadomości':categories.find(c=>c.id===category).name;
 $('sectiontitle').textContent=heading;$('sectionkicker').textContent=onlySaved?`${items.length} ZAPISANYCH TREŚCI`:category==='humor'?'MAŁY RESET DLA GŁOWY':query?`${items.length} WYNIKÓW ${remote?'Z GOOGLE NEWS':'W POBRANYM PRZEGLĄDZIE'}`:'DOBRZE WIEDZIEĆ';
 $('articles').replaceChildren();$('articles').setAttribute('aria-busy',String(loading||searching));
 if(!items.length){const empty=node('div','empty');empty.innerHTML=icon(searching?'search':category==='humor'?'smile':onlySaved?'bookmark':'search');empty.append(node('h3','',searching?'Szukam wiadomości…':loading?'Pobieram najnowsze informacje…':onlySaved?'Tu jest miejsce na dobre znaleziska':query?'Nic nie wpadło w to wyszukiwanie':'Nie udało się pobrać wiadomości'));
 empty.append(node('p','',onlySaved?'Dotknij zakładki przy wiadomości lub żarcie, aby wrócić do nich później.':query&&category!=='humor'?'Zmień zapytanie lub naciśnij „Szukaj”, aby sprawdzić wiadomości w sieci.':category==='humor'?'Spróbuj innego słowa.':navigator.onLine?'Użyj przycisku „Odśwież”, aby spróbować ponownie.':'Połącz się z internetem i odśwież przegląd.'));$('articles').append(empty);
 }else items.slice(0,limit).forEach((item,i)=>$('articles').append(articleCard(item,i)));
 $('more').hidden=items.length<=limit;$('more').textContent=`Pokaż więcej (${items.length-limit})`;
 $('sort').disabled=category==='humor';
 $('websearch').textContent=searching?'Szukam…':'Szukaj';$('websearch').disabled=searching;
}
function cancelSearch(){searchGeneration++;searchController?.abort();searchController=null;searching=false;remote=null;}
function selectCategory(id){cancelSearch();category=id;onlySaved=false;limit=15;render();}
async function load(){if(loading)return;loading=true;failures=[];render();
 const ids=['world','technology','sport','culture'];
 await Promise.all(ids.map(async id=>{try{const r=await fetch(API_ORIGIN+'/.netlify/functions/news?category='+id,{signal:AbortSignal.timeout(20000),cache:'no-cache'});if(!r.ok)throw Error();const data=await r.json();if(!Array.isArray(data.articles)||!data.fetchedAt)throw Error();feeds[id]=data;}catch{failures.push(id);}}));
 loading=false;const stored=write('feeds',feeds);render();if(!stored)toast('Przegląd działa, ale nie udało się zapisać go offline.');
}
async function searchWeb(){query=$('search').value.trim();limit=15;cancelSearch();if(!query||category==='humor'||onlySaved){render();return;}
 const generation=searchGeneration;searching=true;searchController=new AbortController();render();
 try{const r=await fetch(API_ORIGIN+'/.netlify/functions/news?category='+encodeURIComponent(category==='all'?'world':category)+'&q='+encodeURIComponent(query),{signal:AbortSignal.any([searchController.signal,AbortSignal.timeout(20000)])});const data=await r.json();if(!r.ok||!Array.isArray(data.articles))throw Error();if(generation!==searchGeneration)return;remote=data.articles;}
 catch{if(generation===searchGeneration)toast('Nie udało się wyszukać w sieci. Wyświetlam wyniki z pobranego przeglądu.');}
 finally{if(generation===searchGeneration){searching=false;render();}}
}
function applyTheme(){const dark=theme==='dark'||theme==='system'&&matchMedia('(prefers-color-scheme: dark)').matches;document.documentElement.dataset.theme=dark?'dark':'light';$('theme').innerHTML=icon(dark?'sun':'moon');$('theme').setAttribute('aria-label',dark?'Włącz jasny motyw':'Włącz ciemny motyw');}
$('searchicon').innerHTML=icon('search');$('dailyicon').innerHTML=icon('smile');$('refresh').innerHTML=icon('refresh')+'<span>Odśwież</span>';$('install').innerHTML=icon('download')+'<span>Zainstaluj</span>';$('closeinfo').innerHTML=icon('close');
$('today').textContent=new Intl.DateTimeFormat('pl-PL',{weekday:'long',day:'numeric',month:'long'}).format(new Date());
const day=Math.floor((Date.now()+3600000)/86400000),daily=jokes[day%jokes.length];$('dailyjoke').textContent=daily.title;
$('dailycopy').addEventListener('click',()=>copy(daily));
$('search').addEventListener('input',()=>{cancelSearch();query=$('search').value.trim();limit=15;render();});
$('searchform').addEventListener('submit',e=>{e.preventDefault();searchWeb();});
$('saved').addEventListener('click',()=>{cancelSearch();onlySaved=!onlySaved;limit=15;render();});
$('sort').addEventListener('change',()=>{limit=15;render();});
$('refresh').addEventListener('click',()=>{if(category==='humor'){toast('Kolekcja humoru jest już gotowa. Wybierz inny żart lub wyszukaj ulubiony temat.');return;}if(remote)searchWeb();else load();});
$('more').addEventListener('click',()=>{const count=$('articles').children.length;limit+=15;render();$('articles').children[count]?.querySelector('a,button')?.focus();});
$('theme').addEventListener('click',()=>{theme=document.documentElement.dataset.theme==='dark'?'light':'dark';write('theme',theme);applyTheme();});applyTheme();
matchMedia('(prefers-color-scheme: dark)').addEventListener('change',applyTheme);
$('about').addEventListener('click',()=>$('info').showModal());$('closeinfo').addEventListener('click',()=>$('info').close());$('closecopy').addEventListener('click',()=>$('copydialog').close());
function showInstallHelp(message){
 if(message)$('installstatus').textContent=message;
 $('installnow').hidden=!installPrompt;
 if(!$('installhelp').open)$('installhelp').showModal();
}
async function installApp(){
 if(!installPrompt){showInstallHelp();return;}
 const prompt=installPrompt;installPrompt=null;$('installnow').hidden=true;
 try{
  await prompt.prompt();
  const choice=await prompt.userChoice;
  if(choice.outcome==='accepted')$('installhelp').close();
  else showInstallHelp('Okno instalacji zostało zamknięte. Jeśli chcesz spróbować ponownie, użyj menu przeglądarki opisanego poniżej.');
 }catch{
  showInstallHelp('Nie udało się otworzyć okna instalacji. Użyj menu Chrome lub Edge według instrukcji poniżej.');
 }
}
window.addEventListener('beforeinstallprompt',event=>{event.preventDefault();installPrompt=event;$('installnow').hidden=false;});
$('install').addEventListener('click',installApp);
$('installnow').addEventListener('click',installApp);
$('closeinstall').addEventListener('click',()=>$('installhelp').close());
window.addEventListener('appinstalled',()=>{$('install').hidden=true;$('installhelp').close();toast('Aplikacja zainstalowana. Dobrego przeglądania!');});
if(matchMedia('(display-mode: standalone)').matches||navigator.standalone)$('install').hidden=true;
window.addEventListener('offline',renderStatus);window.addEventListener('online',()=>{renderStatus();load();});
document.addEventListener('visibilitychange',()=>{if(!document.hidden){renderStatus();const times=Object.values(feeds).filter(Boolean).map(f=>Date.parse(f.fetchedAt));if(!times.length||Date.now()-Math.min(...times)>600000)load();}});
setInterval(()=>{if(!document.hidden&&navigator.onLine)load();},600000);
if('serviceWorker'in navigator)navigator.serviceWorker.register('./sw.js').catch(()=>toast('Tryb offline jest niedostępny w tej przeglądarce.'));
render();load();
