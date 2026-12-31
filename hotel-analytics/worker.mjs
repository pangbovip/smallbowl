// ChinaVisit: anonymous aggregate hotel-link interactions only.
const origins = new Set(['https://chinavisit.org','https://www.chinavisit.org']);
const providers = new Set(['trip','agoda','whatsapp']);
const langs = new Set(['en','ja','ko']);
const placements = new Set(['top','body']);
export default {async fetch(request, env) {
  const path = new URL(request.url).pathname;
  const origin = request.headers.get('Origin');
  const allowed = origins.has(origin);
  const headers = {'Cache-Control':'no-store','Vary':'Origin'};
  if (allowed) Object.assign(headers, {'Access-Control-Allow-Origin':origin,'Access-Control-Allow-Methods':'POST, OPTIONS','Access-Control-Allow-Headers':'Content-Type','Access-Control-Max-Age':'86400'});
  const reply = (status) => new Response(null,{status,headers});
  if (path === '/health' && request.method === 'GET') return new Response(typeof env.HOTEL_CLICKS?.writeDataPoint === 'function' ? 'ready' : 'not-ready',{status:typeof env.HOTEL_CLICKS?.writeDataPoint === 'function' ? 200 : 503,headers});
  const qa = path === '/api/hotel-click-qa';
  if (path !== '/api/hotel-click' && !qa) return reply(404);
  if (!allowed) return reply(403);
  if (request.method === 'OPTIONS') return reply(204);
  if (request.method !== 'POST') return reply(405);
  if (request.cf?.botManagement?.verifiedBot) return reply(204);
  if (!request.headers.get('Content-Type')?.startsWith('application/json')) return reply(415);
  if (Number(request.headers.get('Content-Length') || '0') > 512) return reply(413);
  let event;
  try {
    const reader = request.body?.getReader(); if (!reader) return reply(400);
    const decoder = new TextDecoder(); let bytes = 0, body = '';
    while (true) { const {value,done}=await reader.read(); if(done) break; bytes+=value.byteLength; if(bytes>512){await reader.cancel();return reply(413);} body+=decoder.decode(value,{stream:true}); }
    event=JSON.parse(body+decoder.decode());
  } catch {return reply(400);}
  if (!event || typeof event !== 'object' || Object.keys(event).sort().join(',') !== 'lang,placement,provider' || !langs.has(event.lang) || !placements.has(event.placement) || !(qa ? event.provider==='qa' : providers.has(event.provider))) return reply(400);
  try {env.HOTEL_CLICKS.writeDataPoint({indexes:[event.provider+':'+event.lang+':'+event.placement],blobs:[event.provider,event.lang,event.placement],doubles:[1]});} catch {return reply(503);}
  return reply(204);
}};
