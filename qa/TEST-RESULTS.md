# Tavli Web 0.1.5 — QA results

**Date:** 2026-12-15 (Asia/Shanghai)  
**Source:** CKMyApps/Tavli, commit `dd008bf8cd066cafad008fbf2016c4407bd9bf84`  
**Environment:** Node.js v24.24.0; Playwright package v1.62.1 available to the runtime; Chromium executable unavailable.

## Review of the existing code

- `README.md` identifies 0.1.5; describes room invitations, rejoin in
  the same browser, a separate configured room API, and local saves
  independent of the online service. It explicitly requires live
  two-device and production PWA verification.
- `test-online.mjs` contains 16 assertions: room payload validation,
  mapping errors, polling delay/backoff. It does not create a room or
  execute a browser refresh or check local saved slots.
- `app.mjs` stores online identity at `tavli-room-<room code>`, retains
  the code in the URL and reopens the join screen after reload. The
  user must press Join Room. Local saved games use `tavli-slot-1`,
  `tavli-slot-2` and `tavli-slot-3`.
- Online actions send bearer token and X-Revision; polling updates the
  rendered state only when a newer revision arrives. The UI hides
  Save/Undo during online play.
- `worker/index.mjs` is the optional standalone Worker. The production
  hosted room service is separate; its implementation and runtime
  behavior must not be inferred from local Worker results.

## Executed results (final QA source)

| Test | Result | Evidence |
|---|---|---|
| Original protocol/polling | PASS 16/16 | runlogs/protocol.txt |
| Original engine smoke test | PASS 10/10 complete random games | runlogs/engine.txt |
| Two-player VM scenario | PASS 20/20 independent executions, 10 checkpoints per run (200 checkpoint passes) | runlogs/vm-1.txt … vm-20.txt |
| Loopback HTTP server smoke test | PASS: config response, room create, guest join, authenticated GET | runlogs/http-adapter.txt |
| JavaScript syntax | PASS: all four new .mjs files | runlogs/syntax.txt |
| Mutation: overwrite local slot during online action | EXPECTED FAIL, exit 1, first roll and move / saved slot bytes changed | runlogs/mutation-overwrite-save.txt |
| Mutation: discard token before rejoin | EXPECTED FAIL, exit 1, refresh both seats / HTTP 409 | runlogs/mutation-lost-token.txt |
| Mutation: suppress application of new poll revisions | EXPECTED FAIL, exit 1, guest join / room status timeout | runlogs/mutation-no-poll-update.txt |
| Actual Chromium local E2E | BLOCKED at startup: browser executable missing | runlogs/browser.txt |
| Production site and API reachability | BLOCKED: read-only HTTP probes timed out from this environment; not proof of server outage | runlogs/connectivity.txt |
| Live Chromium / Safari / installed PWA | NOT RUN; requires an executable browser and network / real devices | README-QA.md checklist |

The 200 checkpoint passes are repetitions of ten scenario checkpoints,
not 200 independent test cases. Opening and subsequent dice were random;
the engine selects a legal action from the state, so the scenario does
not assume a particular first player or particular dice.

Mutation tests were run only on temporary local copies of the source.
They confirm the suite fails when these three regression mechanisms are
introduced. They are not defects found in the original 0.1.5 source.

## Observed conclusions

In the tested VM + standalone Worker configuration, both independent
clients joined the same room, moved and synchronized, retained their
seat and game state through reload/rejoin, recovered from a failed
poll after simulated network loss, and completed another player's
move. All three original local slots in each client (six total) were
byte-identical and loadable, and local save/load issued no room
requests. The separate room identity keys were retained.

This is positive regression evidence, **not a production certification**.
The VM shims do not simulate the browser's rendering engine, real
storage restrictions, service-worker caching, cross-origin policy,
mobile background lifecycle, real network timing or deployed service
persistence. The Playwright driver was syntax-checked and attempted but
could not start Chromium here; its real end-to-end execution remains
pending.

During the original QA execution on 2026-12-15, no GitHub file, commit,
branch, Pages deployment, Cloudflare Worker or remote room state was
changed. No live room was created. The QA files and documentation were
subsequently added to the repository on 2026-12-16 with the owner's
permission; game source and backend configuration were not changed.
