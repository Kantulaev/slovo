# SLOVO Architecture Overview

## 1. Build-Time Python Data & NLP Pipelines (`scripts/`)
All heavy linguistic & corpus processing runs at build time using shared, atomic I/O utilities in `scripts/lib/bible_io.py`:
1. **`build_bible_assets.py`** — Compiles pre-stressed Russian (`BTI`, `SYNOD`, `NRT` via RUAccent ONNX), English (`BSB`), Chinese (`CUV`, `CNV`), and original (`WLCa`, `SBLGNT`) Bibles plus `strongs-index.json.gz`.
2. **`apply_yhwh_names.py`** — Normalizes Divine Names (`耶和华 -> 雅伟` across Chinese, corresponding OT `YHWH -> Я́хве` across Russian preserving MT/LXX Psalm numbering).
3. **`build_nlp_assets.py`** — Generates `public/data/ru-nlp-index.json.gz`: `pymorphy3` (16k Biblical wordforms), algorithmic Slavic root trees, `PPMI + SVD` distributional synonyms, `SYNOD <-> NRT` Slavonic parallel alignments, `IBM Model 1` Russian <-> Strong's (`H`/`G`) alignments, and per-chapter CEFR (`A2–C1`) scores.
4. **`build_study_pack.py`** — Generates `public/data/ru-study-pack.json.gz`: corpus homographs, morphological Cloze drills with grammatical distractors, multilingual thematic Manna verses, and `TF-IDF` OT <-> NT semantic cross-references.
5. **`build_adaptive_course.py`** — Builds `public/data/ru-adaptive-course.json.gz` with CEFR-graded adaptive lessons across all 66 books.
6. **`build_bible_map.py`** — Builds `public/data/bible-map-index.json.gz` mapping 56 Biblical places, 6 historical eras, and 6 animated journeys to exact verse occurrences across all 66 books.
7. **`validate_and_manifest.py`** — Audits all compressed assets and emits `public/data/manifest.json` with SHA-256 content hashes.
8. **`audit_i18n.py`** — Verifies 100% key parity across `src/locales/{en,ru,zh}.json`.

## 2. Client Runtime & Feature Architecture (`src/`)
- **`src/config/`** — Centralized constants: `translations.ts` (allowed 6 Bible translations), `fonts.ts` (custom typography catalogs), and `firebasePaths.ts` (Firestore collection names).
- **`src/locales/`** — Modular JSON UI dictionaries (`en.json`, `ru.json`, `zh.json`) consumed by `src/utils/i18n.ts`.
- **`src/services/`** —
  - `offlineBibleEngine.ts`: SHA-256 manifest sync (`?v=<hash>`) + O(1) chapter/search index stored in IndexedDB (`Dexie.js`).
  - `ruNlpEngine.ts`: O(1) morphological, SVD synonym, Strong's (`H`/`G`), CEFR, and cross-reference lookups.
  - `bibleMapEngine.ts`: Spatial & concordance engine powering the 2D Esri World Topographic Biblical Atlas.
  - `firebaseService.ts`: Schema-validated Firestore cloud sync for public leaderboard profiles, private study telemetry, and Reading Circles.
- **`src/store/`** — `AppContext.tsx` exposes `AuthContext`, `SettingsContext`, and `ProgressContext` via domain hooks (`useAuth`, `useSettings`, `useProgress`) alongside unified `useApp()`.
- **PWA & Code Splitting (`vite.config.ts`)** — `manifest.json` uses `NetworkOnly`; hashed `.json.gz` datasets use `CacheFirst`; secondary tabs (`ParallelBibleView`, `BibleMapView`, `GameHubView`, `ProfileView`) are lazy-loaded and pre-warmed during browser idle time for instant transitions.

## 3. Security & Cross-Device Responsiveness
- **Defense-in-Depth**:
  - **Firestore Security Rules (`firestore.rules`)**: Strict owner-only access on `/users_private/{uid}`, schema and field-whitelist validation on `/users/{uid}` and `/circles/{code}`, and no public enumeration of private user PII.
  - **SVG & HTML Sanitization**: All DiceBear avatar seeds/colors are strictly regex-validated (`^[0-9A-Fa-f]{6}$`) before SVG generation (`BiblicalAvatar.tsx`), and all Leaflet map tooltip strings are HTML-escaped (`BibleMapView.tsx`).
  - **Express Proxy Hardening (`server.ts`)**: `trust proxy` enabled for accurate per-IP rate limiting behind Cloud Run, strict `Content-Security-Policy` and security headers, and strict regex whitelist on `/api/bolls/*` upstream proxy routes.
- **Responsive Design (iPhone, iPad, Desktop)**:
  - Dynamic winding trail scaling (`trailScale`: `0.34` on `<430px` iPhones, `0.62` on `<640px` phablets, `1.0` on tablets/desktops) prevents horizontal clipping.
  - iOS safe-area insets (`env(safe-area-inset-top)`, `env(safe-area-inset-bottom)`), `16px` mobile form inputs (preventing Safari auto-zoom), and full parity between the desktop sidebar and mobile bottom dock + header.

