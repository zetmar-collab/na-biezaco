import { Buffer } from 'node:buffer';
import { XMLParser, XMLValidator } from 'fast-xml-parser';
export const TOPICS = {world:'WORLD',technology:'TECHNOLOGY',sport:'SPORTS',culture:'ENTERTAINMENT'};
export function feedURL(category, query = '') {
  if (!Object.hasOwn(TOPICS, category)) throw new Error('Nieznana kategoria.');
  if (typeof query !== 'string' || query.length > 120 || /[\u0000-\u001f]/u.test(query)) throw new Error('Zapytanie musi mieć najwyżej 120 znaków.');
  const url = new URL(query || category === 'culture' ? 'https://news.google.com/rss/search' : `https://news.google.com/rss/headlines/section/topic/${TOPICS[category]}`);
  if (query) url.searchParams.set('q', `${query} when:7d`);
  else if(category === 'culture') url.searchParams.set('q', '(kultura OR teatr OR literatura OR wystawa OR muzyka OR kino) when:3d');
  url.searchParams.set('hl','pl'); url.searchParams.set('gl','PL'); url.searchParams.set('ceid','PL:pl');
  return url;
}
const text = value => String(typeof value === 'object' ? value?.['#text'] ?? '' : value ?? '').replace(/<[^>]*>/g,'').trim();
export function safeURL(value) { try { const u=new URL(String(value)); return u.protocol === 'https:' && !u.username && !u.password ? u.href : ''; } catch { return ''; } }
export function parseFeed(xml, category, now = Date.now()) {
  if(Buffer.byteLength(xml,'utf8') > 2000000 || /<!DOCTYPE|<!ENTITY/i.test(xml) || XMLValidator.validate(xml) !== true) throw new Error('Nieprawidłowy kanał wiadomości.');
  const data = new XMLParser({ignoreAttributes:false,parseTagValue:false,processEntities:true}).parse(xml);
  if(!data?.rss || !Object.hasOwn(data.rss,'channel')) throw new Error('Brak kanału RSS.');
  const items = data.rss.channel.item;
  const seen = new Set();
  return (Array.isArray(items) ? items : items ? [items] : []).flatMap(item => {
    const url=safeURL(text(item.link)), source=text(item.source).slice(0,160) || 'Wydawca';
    let title=text(item.title).slice(0,600);
    if(title.endsWith(' - '+source)) title=title.slice(0,-source.length-3);
    const date=Date.parse(text(item.pubDate));
    if(!url || !title || !Number.isFinite(date) || date > now+300000 || date < now-7*86400000 || seen.has(url)) return [];
    seen.add(url);
    return [{id:url,title,source,url,category,publishedAt:new Date(date).toISOString()}];
  }).sort((a,b)=>Date.parse(b.publishedAt)-Date.parse(a.publishedAt)).slice(0,60);
}
export async function fetchNews(category, query='', fetcher=fetch) {
  let url=feedURL(category,query),response;
  const signal=AbortSignal.timeout(14000);
  for(let redirects=0;redirects<=3;redirects++){
    response=await fetcher(url,{signal,redirect:'manual',headers:{Accept:'application/rss+xml, application/xml, text/xml;q=0.9, */*;q=0.8','Accept-Language':'pl-PL,pl;q=0.9','User-Agent':'Mozilla/5.0 (compatible; NaBiezaco/1.0; +https://na-biezaco.zetmar.com.pl)'}});
    if(![301,302,303,307,308].includes(response.status))break;
    await response.body?.cancel();
    const location=response.headers.get('location');if(!location)throw new Error('Nieprawidłowe przekierowanie.');
    const next=new URL(location,url);
    if(next.origin!=='https://news.google.com'||!next.pathname.startsWith('/rss/')||next.username||next.password||redirects===3)throw new Error('Niedozwolone przekierowanie.');
    url=next;
  }
  if(!response.ok) throw new Error('Źródło jest chwilowo niedostępne (HTTP '+response.status+').');
  const reader=response.body.getReader(), chunks=[]; let size=0;
  try { while(true) { const {done,value}=await reader.read(); if(done)break; size+=value.byteLength; if(size>2000000) throw new Error('Kanał jest zbyt duży.'); chunks.push(value); } }
  finally { await reader.cancel().catch(()=>{}); }
  const xml=Buffer.concat(chunks).toString('utf8');
  return {articles:parseFeed(xml,query?'search':category),fetchedAt:new Date().toISOString(),category};
}
