# Hotel outbound click measurement

The three hotel guides retain their existing platform links and affiliate IDs. A compact, localized booking CTA is available immediately after the title; the existing in-article buttons remain. Each click is tagged by provider (trip, agoda, whatsapp), language (en, ja, ko), and placement (top, body).

## Production activation

The dedicated Worker is deployed on workers.dev with Analytics Engine binding HOTEL_CLICKS, separate from the site's DNS and payment services. The frontend uses its HTTPS endpoint; only ChinaVisit origins are permitted by CORS. Deploy updates in the authorized account with `cd hotel-analytics && npx wrangler deploy`. Keep the free plan and existing DNS/affiliate links unchanged. Verify /health, CORS and an explicitly marked QA event before publishing changes. Ordinary Web Analytics cannot collect these custom events. No historical data is backfilled.

The Worker stores only a provider, language, placement and aggregate count. No raw visitor identifier, booking data, IP address, URL or cookies are stored in the dataset. Operational logs are disabled on this Worker. CORS is not authentication; counts can be affected by invalid or repeated requests and must not be treated as verified conversions.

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
  AND blob1 IN ('trip','agoda','whatsapp')
GROUP BY provider, language, placement
ORDER BY observed_clicks DESC
```

Compare observed clicks by provider to same-window exact guide-path page views (not sitewide visits). These are measured interaction counts, not unique visitors, order counts, or settled commissions. Ad blockers, blocked browsers, context-menu opens, network outages, and automated or repeated clicks affect coverage; compare affiliate reporting separately. A WhatsApp click does not establish an actual conversation. Test locally against a mock collector, never by generating real referral clicks.

## Tests

`node --test hotel-analytics/test.mjs` and `python hotel-analytics/test_guides.py` from the repository root. Test live collector with an explicit QA event outside commercial reporting; no referral link should be opened for tests.
