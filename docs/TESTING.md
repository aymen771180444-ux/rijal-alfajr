# Testing and blind spots

No C- task is done until its tests pass. Unit: Vitest. Flows: Playwright on Chromium and WebKit (closest to Safari).
Before every release: manual test on a real iPhone (installed to home screen) and a real Android phone.

| Blind spot | What can go wrong | Required test |
|---|---|---|
| Phone clock is wrong | A valid code is rejected | Fake the clock ±2 min; offset calibration + ±1 step must still accept |
| Safari deletes data of non-installed sites after 7 days | Unsynced days lost | Detect "not installed" on iOS and show an install prompt; test 7 offline days |
| Double scan same Fajr | Day counted twice | Two scans in one window = one attendance |
| Sync fails | Day lost | Retry with backoff; pending rows survive app restarts |
| App update with pending days | Data lost | Update the service worker while pending rows exist; rows remain and sync |
| Day boundary / DST | Attendance on the wrong date | Date computed in mosque time zone; tests on DST change days (e.g. Europe/Paris, America/New_York) |
| Camera permission denied | App stuck | Clear screen explaining how to allow the camera on iOS and Android |
| Low-end phones / dim light | Slow or failed scan | Test on an old phone; fallback "type the code" not needed in v0.1, but log the failure |
| Dirty or folded paper card | Card unreadable | QR level H, ≥ 3 cm; test with a printed, folded card |
| Arabic names | «محمد» vs «محمّد» treated as two kids | normalize() unit tests |
| RTL | Mirrored or broken layout | Playwright screenshots in ar, en, fr |
| Siblings on one phone | Wrong child marked | One scan → choose children; undo within the same day |
| Code screenshot sent to a friend at home | Cheating | Accepted risk (code lives 30–60 s); imam is the control. Do not add heavy checks. |
