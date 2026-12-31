# Hotel outbound click measurement

The three hotel guides retain their existing platform links and affiliate IDs. A compact, localized booking CTA is available immediately after the title; the existing in-article buttons remain. Each click is tagged by provider (trip, agoda, whatsapp), language (en, ja, ko), and placement (top, body).

## Production activation (choose one)

**Current status:** the JavaScript is instrumented, but ordinary Cloudflare Web Analytics cannot collect custom events. No historical data is backfilled. Do not claim reporting is active until an event collector has been configured and verified.

1. Preferred if using the existing Cloudflare account: deploy this isolated Worker using an authorized zone/account:
   `cd hotel-analytics && npx wrangler deploy`. Inspect the route and the Analytics Engine dataset in the account; confirm the applicable pricing/limits first. This creates a dedicated path, not a booking redirect or a change to the PayPal Worker. Do not change DNS entries, payment or referral links. Only once the endpoint works, set `endpoint = '/api/hotel-click'` in `hotel-tracking.js` and bump its script version in the generator. Rebuild the guide and deploy. The Worker accepts only same-origin POSTs with three enumerated fields. It stores no raw visitor ID, URL, booking information, or IP address. The Cloudflare account may have its own operational logs.
2. Alternatively configure an existing Cloudflare Zaraz tracker with event `hotel_outbound` and variables `provider`, `lang`, `placement`. The frontend uses Zaraz when present and no Worker endpoint has been configured. Verify the actual destination, consent requirements, collection and pricing before enabling. Do not enable both.

Official docs:
- https://developers.cloudflare.com/web-analytics/faq/#does-web-analytics-support-custom-events
- https://developers.cloudflare.com/zaraz/web-api/track/
- https://developers.cloudflare.com/analytics/analytics-engine/get-started/

## Report

Example SQL through the authorized Cloudflare Analytics Engine SQL API (UTC boundaries; use the same exact date window in Web Analytics):

```sql
SELECT blob1 AS provider, blob2 AS language, blob3 AS placement,
       SUM(_sample_interval) AS observed_clicks
FROM chinavisit_hotel_clicks
WHERE timestamp >= now() - INTERVAL '7' DAY
GROUP BY provider, language, placement
ORDER BY observed_clicks DESC
```

Compare observed clicks by provider to same-window exact guide-path page views (not sitewide visits). These are measured interaction counts, not unique visitors, order counts, or settled commissions. Ad blockers, blocked browsers, context-menu opens, network outages, and automated or repeated clicks affect coverage; compare affiliate reporting separately. A WhatsApp click does not establish an actual conversation. Test locally against a mock collector, never by generating real referral clicks.

## Tests

`node --test hotel-analytics/test.mjs` and `python hotel-analytics/test_guides.py` from the repository root. Test live collector with an explicit QA event outside commercial reporting; no referral link should be opened for tests.
