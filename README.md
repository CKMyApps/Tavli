# Tavli Web 0.1.5
Upload the contents of this folder to the root of a GitHub repository and enable Pages from the main branch/root. HTTPS is required for PWA installation. Use Safari Add to Home Screen / Add to Dock or Chrome/Edge Install. Offline local games work after the first successful cache installation.

Online rooms use the separate Tavli room service configured in `config.mjs`. Choose Online → Create Room, share the invitation link or room code, and have the second player join on their device. Your seat can be restored in the same browser with the same link or code. Rooms expire after seven days without play. The local game and its saved slots do not use the room service. No Game Center on web. Server-side turn and move checks apply.

The original standalone Cloudflare Worker in `worker/` is still available for self-hosting. The CK My Apps deployment uses its own isolated hosted room service.

Local games support classic backgammon rules, one round, doubling, three save slots, two players or basic computer opponent. No variants. The full iOS version is available on the [App Store](https://apps.apple.com/us/app/mobile-tavli/id6845922684). Credits link to CKMyApps. The Donate option links to the CK My Apps support page.

Run `node test.mjs` for randomized engine smoke tests. Browser/PWA and live two-device testing still required.

Build 0.1.1: Settings > Donate includes a link and QR code for https://ckmyapps.substack.com/p/support-ck-my-apps. The QR points to the support page, not a direct payment endpoint.

## Build 0.1.4 — BOWL-style online rooms
The game remains on GitHub Pages. As in BOWL, online play requires a separate hosted room API; GitHub Pages cannot run a room server. Tavli keeps its existing, independent API URL in config.mjs. The BOWL room API is not used and no external deployment is changed by this commit.

- Create Room, copy the invitation link or room code, and let the second player join. The opening roll is enabled when both seats are filled.
- The room code is retained in the current URL so a reload opens the join screen with the code filled in. Rejoining in the original browser uses its saved seat token.
- Bilingual status and error handling, request locking, revision checks, adaptive polling, and retry backoff.
- Updated service-worker cache: offline local play remains available after successful caching; API responses are never cached. The three local save slots and game engine are unchanged.

## Verification
Run `node test.mjs` for game-engine smoke tests and `node test-online.mjs` for room response validation, error mapping, and polling policy. For live testing, create a room on the published site and open the invitation in a different browser or private window, then play a turn, reload, and rejoin. The configured remote API and production PWA still require live end-to-end verification. The standalone worker remains optional and is not deployed by this change.

### Ελληνικά
Online → Δημιουργία δωματίου → Αντιγραφή πρόσκλησης. Ο δεύτερος παίκτης ανοίγει τον σύνδεσμο ή εισάγει τον κωδικό. Η παρτίδα ξεκινά με τη ζαριά όταν συνδεθούν και οι δύο. Με ανανέωση της σελίδας, ο κωδικός εμφανίζεται αυτόματα και η Είσοδος επαναφέρει τη θέση στον ίδιο browser. Οι τοπικές αποθηκεύσεις και το offline παιχνίδι δεν χρησιμοποιούν την online υπηρεσία.

## Build 0.1.5
Replace Coming Soon with the released Mobile Tavli App Store link in both languages and refresh the PWA cache.

### Two-player regression QA
The reusable suite in [qa/](qa/) exercises invitation, joining, game actions,
refresh/rejoin, polling recovery and isolation of the three local saves in
English and Greek. It does not change the game or deploy a backend.

```sh
node test-online.mjs
node test.mjs
node --experimental-vm-modules qa/test-two-player.mjs --vm
```

For actual browser testing, install Playwright from `qa/` and use
`--browser` (local standalone Worker) or the explicit `--live` mode
(published service; creates a disposable test room). See
[QA instructions / Οδηγίες QA](qa/README-QA.md) and
[test results](qa/TEST-RESULTS.md). The local VM checks passed; real
browser, production service and PWA verification remain pending.
