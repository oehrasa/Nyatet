# Security audit — Nyatet.

**App:** Nyatet. — Catatan Keuangan Pribadi
**Reviewed:** 2026-12-25
**Reviewer:** oehrasa (local audit)
**Scope:** static multi-page web app (index, tambah, riwayat, laporan, profil), `assets/js/app.js`, `assets/js/capacitor.js`, `assets/js/lock.js`, `sw.js`, `manifest.json`, Android project (`android/`), CI workflow. No backend, no database, no auth provider. Only Nyatet-owned code was reviewed.

## Summary

The app is a client-only PWA with no server, so most slopsec categories (auth, DB rules, SSRF, SQLi, CSRF, rate limits) are not applicable. The client code was audited for secrets, XSS, path handling, service-worker behavior, dependency advisories, and the data-safety work done in this rebuild. Several issues found during the rebuild were fixed on the spot (corrupt-JSON handling, `Store.set()` error reporting, input validation on all restore paths, PBKDF2-hashed PIN, hand-added `lock.js` to the service worker). Remaining findings are below.

Counts: P0 = 0, P1 = 1, P2 = 1, P3 = 4.

## Fixes applied during this rebuild

- Corrupt JSON in `dataKeuanganElegan` no longer silently destroys data: the raw value is kept under `dataKeuanganElegan_corrupt`, writes are blocked while corrupt, and the latest valid snapshot is offered for restore (`assets/js/app.js`).
- `Store.set()` now returns a success boolean, and every call site shows a message only when the write actually worked.
- Every restore path (snapshot, Documents backup, imported JSON file) validates data with `isValidData()` before writing.
- Data is validated on read too: a parseable but invalid transaction list is treated as corrupt.
- After each successful write, the last 10 snapshots are kept (Capacitor Filesystem `DATA` directory on Android, IndexedDB in the PWA).
- Kunci Pengaturan stores only a PBKDF2 hash (600k iterations, random per-device salt); the PIN is never stored. After 5 wrong attempts there is a 30-second lockout persisted in `localStorage`.
- `assets/js/lock.js` added to `sw.js` ASSETS; service worker cache name bumped to `nyatet-v5`.
- `@capgo/capacitor-native-biometric@^7.6.0` added to `package.json`, `capacitor.config.json` plugins, and the Android manifest (`USE_BIOMETRIC`).

## Findings

### [P1] Backup/restore via Documents on Android 11+ (untested)
- **Where:** `profil.html` (export to `Documents/nyatet-backup.json`, restore from the same path), Filesystem plugin mapping
- **Impact:** Unverified. The Filesystem plugin maps directory `DOCUMENTS` to `Environment.getExternalStoragePublicDirectory(Environment.DIRECTORY_DOCUMENTS)` (LegacyFilesystemImplementation.kt, plugin 7.1.9). Capacitor docs say that on Android 11+ an app can only access the files/folders the app created, which may allow the app to read back files it wrote itself; whether the write itself succeeds without `MANAGE_EXTERNAL_STORAGE` is unknown.
- **Evidence:** plugin 7.1.9 Kotlin source (`"DOCUMENTS" -> Environment.getExternalStoragePublicDirectory(Environment.DIRECTORY_DOCUMENTS)`); Capacitor docs on scoped storage ("On Android 11 or newer the app can only access the files/folders the app created").
- **Fix:** Needs a device test. Meanwhile the guaranteed restore path is the file picker (manual JSON import); the Documents path stays a convenience. If the device test shows writes to Documents fail, keep the share-sheet export / file-picker restore as the only guaranteed path.

### [P2] No Content-Security-Policy
- **Where:** `manifest.json`, `sw.js`, inline scripts in the HTML pages
- **Impact:** Several render paths build HTML with `innerHTML` (see below). Without a CSP, an injected HTML/JS string would execute instead of being blocked.
- **Evidence:** `innerHTML` sinks: `riwayat.html:58,72,77`, `laporan.html:67,92,93,98,112`, `tambah.html:91`, `index.html:106,112,129`, `assets/js/app.js:226,227,278,291,296`; plus `manifest.json` has no `content_security_policy`.
- **Fix:** Add a CSP via the manifest (`"content_security_policy": {"extensions": ["script-src 'self' 'unsafe-inline'", "style-src 'self' 'unsafe-inline'", "img-src 'self' data:", "connect-src 'self'"]`) or a meta tag, and prefer DOM APIs for new render code.

### [P3] Data-derived strings interpolated unescaped into `innerHTML`
- **Where:** `riwayat.html:78` (`${dateText(d)}`), `laporan.html:113-114` (`title="${rupiah(m.inc)}"`), `index.html:106` (`rupiah(bal)`), `assets/js/app.js:296-299` (print header uses formatter output)
- **Impact:** Theoretical. The values come from `Intl.NumberFormat`/`Date` formatting and validated dates, so no HTML metacharacter is currently produced.
- **Evidence:** grep of the listed lines.
- **Fix:** Wrap formatter output with `esc()` wherever it is interpolated into HTML.

### [P3] Dependency advisories (npm audit)
- **Where:** `package-lock.json`
- **Impact:** 4 advisories: `@capgo/capacitor-native-biometric` moderate (Authentication Bypass, affects <8.3.6), `cross-spawn` critical (<7.1.1), `minimatch` low, `node-tar` high (multiple).
- **Evidence:** `npm audit --package-lock-only`: 4 advisories total — `cross-spawn` critical (<7.1.1), `node-tar` high, `minimatch` low, and `@capgo/capacitor-native-biometric` moderate (Authentication Bypass, affects <8.3.6).
- **Fix:** Run `npm audit fix`; for the biometric plugin, either upgrade the whole Capacitor stack to v8 (plugin ^8.3.6) or keep v7 and rely on the PIN as the authoritative gate.

### [P3] Service worker asset list is hand-maintained
- **Where:** `sw.js` `ASSETS`
- **Impact:** Any new HTML/JS/CSS/icon file must be added manually to `sw.js`, or it will not be precached.
- **Evidence:** `sw.js:2-9` lists files explicitly.
- **Fix:** Generate the list in `build:web`, or accept the manual step (already done for `lock.js`).

### [P3] `Store.pref` still swallows quota errors silently
- **Where:** `assets/js/app.js` (`pref`)
- **Impact:** A quota error on theme/name prefs is invisible.
- **Fix:** Return a success boolean and surface failures in the UI.

## Prioritized fix order

1. Fix the Documents backup path for Android 11+ (P1)
2. Add a CSP (P2)
3. Escape data-derived strings interpolated into `innerHTML` (P3)
4. Resolve dependency advisories (P3)
5. Generate the service worker asset list (P3)

## Not applicable / verified safe

- No secrets in client code: grep for keys/tokens found nothing (only the PIN password inputs in `profil.html`).
- No `.env` files, no debug pages, no source maps.
- No backend, so no SQLi/NoSQLi/CSRF/rate-limit findings apply.
- No file uploads; filesystem paths are hardcoded (`nyatet-backup.json`, `nyatet-snapshots.json`) and contain no user input (no path traversal).
- Service worker: GET-only fetch handler; asset list bumped (`nyatet-v5`) and `assets/js/lock.js` added.
- Manifest icons exist (`icons/icon-192.png`, `icons/icon-512.png`, maskable) and referenced files exist in the repo.
- Kunci Pengaturan: PIN stored only as PBKDF2 hash (600k iterations, random salt); lockout (5 attempts, 30 s) persisted in `localStorage`.
- Client-side security checks (input validation, lock) are UX only; no sensitive data is encrypted by this feature (documented as a UI lock, not encryption).
