import {feedURL,fetchNews} from '../server/news.mjs';
export default {async fetch(request,env,ctx){
 const url=new URL(request.url),cors={'Access-Control-Allow-Origin':'https://zetmar-collab.github.io'};
 if(url.pathname==='/api/health')return Response.json({ok:true,hosting:'cloudflare'});
 if(url.pathname==='/.netlify/functions/news'||url.pathname==='/api/news'){
  if(request.method!=='GET')return Response.json({error:'Dozwolona metoda GET.'},{status:405});
  const category=url.searchParams.get('category')||'world',q=(url.searchParams.get('q')||'').trim();
  try{feedURL(category,q);}catch(e){return Response.json({error:e.message},{status:400});}
  const cache=caches.default,old=await cache.match(request);if(old)return old;
  try{const response=Response.json(await fetchNews(category,q),{headers:{...cors,'Cache-Control':'public, max-age=300','X-Content-Type-Options':'nosniff'}});ctx.waitUntil(cache.put(request,response.clone()));return response;}
  catch(e){console.error("upstream",e.message);return Response.json({error:'Nie udało się pobrać wiadomości. Spróbuj ponownie.',detail:String(e.message).slice(0,160)},{status:502,headers:cors});}
 }
 if(url.pathname.startsWith('/api/')||url.pathname.startsWith('/.netlify/'))return Response.json({error:'Not found'},{status:404});
 return env.ASSETS.fetch(request);
}};
