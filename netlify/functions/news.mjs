import {withPagesAccess} from '../../server/cors.mjs';
import {feedURL,fetchNews} from '../../server/news.mjs';
async function handler(request) {
  const headers={'Content-Type':'application/json; charset=utf-8','X-Content-Type-Options':'nosniff'};
  if(request.method!=='GET')return new Response(JSON.stringify({error:'Dozwolone są wyłącznie żądania GET.'}),{status:405,headers:{...headers,Allow:'GET'}});
  const url=new URL(request.url), category=url.searchParams.get('category') || 'world', query=(url.searchParams.get('q') || '').trim();
  try {feedURL(category,query);} catch(error) {return Response.json({error:error.message},{status:400,headers});}
  try {const result=await fetchNews(category,query); return Response.json(result,{headers:{...headers,'Cache-Control':'public, max-age=60, s-maxage=300'}});}
  catch {return Response.json({error:'Nie udało się pobrać wiadomości. Spróbuj ponownie za chwilę.'},{status:502,headers:{...headers,'Cache-Control':'no-store'}});}
}

export default withPagesAccess(handler);
