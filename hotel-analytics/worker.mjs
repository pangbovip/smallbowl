// Anonymous, aggregate outbound-click collector. No unique user IDs,
// referrer path, IP storage, cookies, property queries, or booking data.
const origins = new Set(['https://chinavisit.org', 'https://www.chinavisit.org']);
const providers = new Set(['trip', 'agoda', 'whatsapp']);
const languages = new Set(['en', 'ja', 'ko']);
const positions = new Set(['top', 'body']);
const headers = {'Cache-Control':'no-store'};
const reply = (status) => new Response(null, {status, headers});
export default {
  async fetch(request, env) {
    if (new URL(request.url).pathname !== '/api/hotel-click') return reply(404);
    if (request.method !== 'POST') return reply(405);
    if (!origins.has(request.headers.get('Origin'))) return reply(403);
    if (!request.headers.get('Content-Type')?.startsWith('application/json')) return reply(415);
    if (Number(request.headers.get('Content-Length') || '0') > 512) return reply(413);
    let event;
    try {
      const reader = request.body?.getReader();
      if (!reader) return reply(400);
      const decoder = new TextDecoder();
      let bytes = 0, body = '';
      while (true) {
        const {value, done} = await reader.read();
        if (done) break;
        bytes += value.byteLength;
        if (bytes > 512) { await reader.cancel(); return reply(413); }
        body += decoder.decode(value, {stream:true});
      }
      event = JSON.parse(body + decoder.decode());
    } catch { return reply(400); }
    if (!event || typeof event !== 'object' || Object.keys(event).sort().join(',') !== 'lang,placement,provider'
        || !providers.has(event.provider) || !languages.has(event.lang) || !positions.has(event.placement)) return reply(400);
    if (request.cf?.botManagement?.verifiedBot) return reply(204);
    try {
      env.HOTEL_CLICKS.writeDataPoint({
        indexes: [event.provider + ':' + event.lang + ':' + event.placement],
        blobs: [event.provider, event.lang, event.placement],
        doubles: [1],
      });
    } catch { return reply(503); }
    return reply(204);
  },
};
