# Tavli Web 0.1.0
Upload the contents of this folder to the root of a GitHub repository and enable Pages from the main branch/root. HTTPS is required for PWA installation. Use Safari Add to Home Screen / Add to Dock or Chrome/Edge Install. Offline local games work after the first successful cache installation.

Online uses the same room-code and polling approach as BOWL, but a separate Tavli backend. Deploy the included Cloudflare Durable Object worker: `cd worker` then `npx wrangler deploy`. Set `API` in config.mjs to the resulting HTTPS worker URL (no trailing slash), then publish Pages. The backend is not deployed by this ZIP. Room codes can be shared manually; returning players can join using the same browser and code. No Game Center on web. Online requires internet; no competitive anti-cheat guarantees beyond server-side move/turn validation.

Local games support classic backgammon rules, one round, doubling, three save slots, two players or basic computer opponent. No variants. The full iOS version page is Coming Soon. Credits link to CKMyApps. No donation URL was supplied, so no donation button is wired.

Run `node test.mjs` for randomized engine smoke tests. Browser/PWA and live two-device testing still required.

Build 0.1.1: Settings > Donate includes a link and QR code for https://ckmyapps.substack.com/p/support-ck-my-apps. The QR points to the support page, not a direct payment endpoint.
