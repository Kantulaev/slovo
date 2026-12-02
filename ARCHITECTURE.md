# SLOVO Architecture Overview

## 1. Build-Time Python Data & NLP Pipelines (`scripts/`)
All heavy linguistic & corpus processing runs locally at build time (`py -3.13 scripts/build_bible_assets.py`) using shared helpers in `scripts/lib/bible_io.py`:
1. **`build_bible_assets.py`** — Compiles pre-stressed Russian (`BTI`, `SYNOD`, `NRT` via RUAccent ONNX), English (`BSB`), Chinese (`CUV`, `CNV`), and original (`WLCa`, `SBLGNT`) Bibles plus `strongs-index.json.gz`.
2. **`apply_yhwh_names.py`** — Normalizes Divine Names (`耶和华 -> 雅伟` across Chinese, corresponding OT `YHWH -> Я́хве` across Russian preserving MT/LXX Psalm numbering).
3. **`build_nlp_assets.py`** — Generates `public/data/ru-nlp-index.json.gz`: `pymorphy3` (16k Biblical wordforms), algorithmic Slavic root trees, `PPMI + SVD` distributional synonyms, `SYNOD <-> NRT` Slavonic parallel alignments, `IBM Model 1` Russian <-> Strong's (`H`/`G`) alignments, and per-chapter CEFR (`A2–C1`) scores.
4. **`build_study_pack.py`** — Generates `public/data/ru-study-pack.json.gz`: corpus homographs, morphological Cloze drills with grammatical distractors, multilingual thematic Manna verses, and `TF-IDF` OT <-> NT semantic cross-references.
5. **`validate_and_manifest.py`** — Audits all compressed assets and emits `public/data/manifest.json` with SHA-256 content hashes.
6. **`audit_i18n.py`** — Verifies 100% key parity across `src/locales/{en,ru,zh}.json`.

## 2. Client Runtime & Feature Architecture (`src/`)
- **`src/config/`** — Centralized constants: `translations.ts` (allowed 6 Bible translations) and `firebasePaths.ts` (Firestore collection names).
- **`src/locales/`** — Modular JSON UI dictionaries (`en.json`, `ru.json`, `zh.json`) consumed by `src/utils/i18n.ts`.
- **`src/services/`** — `offlineBibleEngine.ts` (manifest sync `?v=<hash>` + O(1) chapter/search index), `ruNlpEngine.ts` (O(1) morph/SVD/Strong's/CEFR/xref lookups), unified via `bibleRepository.ts`.
- **`src/store/`** — `AppContext.tsx` exposes `AuthContext`, `SettingsContext`, and `ProgressContext` via domain hooks (`useAuth`, `useSettings`, `useProgress`) alongside backwards-compatible `useApp()`.
- **`src/features/`** — Feature modules (`bible-reader`, `lexicon`, `brain-gym`, `srs`, `friends`, `settings`) + extracted subcomponents like `ChapterHeader.tsx`.
- **PWA Workbox (`vite.config.ts`)** — `manifest.json` uses `NetworkOnly`; hashed `.json.gz` datasets use `CacheFirst`; `BiblicalThreeScene` (`three`) is lazy-loaded inside `<ErrorBoundary>`.
