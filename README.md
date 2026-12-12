# Tavli Web 0.1.2
Upload the contents of this folder to the root of a GitHub repository and enable Pages from the main branch/root. HTTPS is required for PWA installation. Use Safari Add to Home Screen / Add to Dock or Chrome/Edge Install. Offline local games work after the first successful cache installation.

Online rooms use the separate Tavli room service configured in `config.mjs`. Choose Online → Create Room, share the invitation link or room code, and have the second player join on their device. Your seat can be restored in the same browser with the same link or code. Rooms expire after seven days without play. The local game and its saved slots do not use the room service. No Game Center on web. Server-side turn and move checks apply.

The original standalone Cloudflare Worker in `worker/` is still available for self-hosting. The CK My Apps deployment uses its own isolated hosted room service.

Local games support classic backgammon rules, one round, doubling, three save slots, two players or basic computer opponent. No variants. The full iOS version page is Coming Soon. Credits link to CKMyApps. No donation URL was supplied, so no donation button is wired.

Run `node test.mjs` for randomized engine smoke tests. Browser/PWA and live two-device testing still required.

Build 0.1.1: Settings > Donate includes a link and QR code for https://ckmyapps.substack.com/p/support-ck-my-apps. The QR points to the support page, not a direct payment endpoint.
