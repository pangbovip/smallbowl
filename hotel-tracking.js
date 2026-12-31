/* No cookies, visitor identifiers, booking details or destinations are sent.
   Direct links always work. Register hotel_outbound in Cloudflare Zaraz
   OR activate the first-party collector after its Worker route is deployed. */
(function () {
  'use strict';
  const endpoint = ''; // Set to '/api/hotel-click' only after verifying the collector.
  const providers = new Set(['trip', 'agoda', 'whatsapp']);
  const languages = new Set(['en', 'ja', 'ko']);
  const placements = new Set(['top', 'body']);
  function track(ev) {
    if (!ev.isTrusted || ev.defaultPrevented || (ev.type === 'auxclick' && ev.button !== 1)) return;
    const a = ev.target.closest && ev.target.closest('a[data-hotel-provider]');
    if (!a) return;
    const {hotelProvider: provider, hotelLang: lang, hotelPlacement: placement} = a.dataset;
    if (!providers.has(provider) || !languages.has(lang) || !placements.has(placement)) return;
    const event = {provider, lang, placement};
    // Never delay, interrupt or simulate an affiliate click.
    try {
      if (endpoint) {
        void fetch(endpoint, {method:'POST', headers:{'Content-Type':'application/json'}, body:JSON.stringify(event), keepalive:true, credentials:'omit', referrerPolicy:'no-referrer'}).catch(() => {});
      } else if (window.zaraz && typeof window.zaraz.track === 'function') {
        window.zaraz.track('hotel_outbound', event);
      }
    } catch (_) { /* tracking unavailable, keep the booking path working */ }
  }
  document.addEventListener('click', track);
  document.addEventListener('auxclick', track);
})();
