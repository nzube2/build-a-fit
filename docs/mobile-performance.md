# Mobile network performance check

Measured 13 December 2026 using the current app, a 375 CSS-pixel mobile viewport,
and the local throttled HTTP server in `scripts/test-mobile-network.mjs`.

| Measurement | Mobile-data profile | Slow-network profile |
| --- | ---: | ---: |
| Shared download bandwidth | 1.6 Mbps | 400 Kbps |
| Added response latency | 150 ms | 400 ms |
| Cold builder load (`loadEventEnd`) | 4.03 s | 15.26 s |
| Largest contentful paint | 4.06 s | 15.28 s |
| Open Hair / update face preview | 62 ms | 52 ms |
| First Boho Braids selection (retired style) | 797 ms | 2,626 ms |
| First Deep Red lip selection | 212 ms | 566 ms |
| Return to cached Boho Braids | Not measured | 37 ms |
| Return to cached Deep Red lips | Not measured | 41 ms |

These are single-run exploratory measurements, not real-phone field data or
performance guarantees. The simulator limits aggregate outgoing bytes across
requests and adds fixed response latency. It uses gzip for text/font responses
and HTTP caching. It does not simulate a phone CPU/GPU, radio loss, upload
bandwidth, DNS, TLS, CDN behaviour, or Supabase's network. Browser rendering runs
on the development computer. The network profiles are chosen test conditions,
not claims about all 4G/3G connections.

The cold test goes directly to Outfit Builder with an isolated, test-only guest
record and the original hairstyle. It is not a first-time onboarding test.
Interaction timing runs from the click to two animation frames after the avatar
DOM changes; it is a presentation approximation, not an INP benchmark.

## Interpretation

The prepared textures and decoded cache make repeated selections responsive.
The cold load is still too slow on a constrained connection. The next work should
profile the initial font/body/script payload and request order, rather than
increase cache limits or load every hairstyle upfront. Any change should retain
the original art and be compared against this baseline on an actual phone.

## Repeat locally

Run these in separate terminals from the project root:

```powershell
node scripts/test-mobile-network.mjs --profile=4g --port=3101
node scripts/test-mobile-network.mjs --profile=slow --port=3102
```

Set a mobile browser viewport before navigating to `http://localhost:3101/#builder`
or `http://localhost:3102/#builder`. Use a fresh browser cache or new local port
for cold runs. This server is loopback-only, and injects a guest test record only
on that test origin; it does not modify the normal localhost:3000 record.

The hidden `#network-test-results` output contains load, paint, transfer, and
selection timing data. Test Hair, Knotless Braids, Lips, Deep Red, then revisit the
same selections to compare cold and cached results. Stop each server with Ctrl+C.
Never deploy the test server or its injected instrumentation.
