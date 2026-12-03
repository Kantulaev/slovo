# SLOVO — Walkthrough & Security Audit Report

## Overview of Improvements
1. **Smooth Spring Animations & Micro-Interactions**:
   - Upgraded interactive cards, buttons, modals, and tab transitions with hardware-accelerated spring curves (`cubic-bezier(0.22, 1, 0.36, 1)`) and Framer Motion spring physics (`stiffness: 380–450, damping: 24–32`).
   - Added a subtle pulsing halo ring (`.frontier-pulse`) around the active frontier stepping stone on the course trail, while respecting `prefers-reduced-motion: reduce`.
2. **Full Cross-Device Responsiveness (iPhone, iPad, Desktop)**:
   - Added visible localized labels underneath icons in the mobile/tablet bottom navigation bar (`AppShell.tsx`) and inside the 4 Profile Hub section tabs (`ProfileView.tsx`).
   - Added a quick-access Level badge and 1-tap PWA Install button in the mobile header for full feature parity with the desktop sidebar.
   - Added the 2D Interactive Bible Atlas (`map`) destination to `QuickJumpModal.tsx`.
3. **Full SEO Optimization**:
   - Configured `<title>`, `<meta name="description">`, canonical link, OpenGraph (`og:*`), Twitter Cards (`twitter:*`), and Schema.org JSON-LD (`WebApplication` + `Course`) in `index.html`, plus dynamic title and `<html lang>` updates per active tab and language in `src/App.tsx`.
4. **Comprehensive Documentation**:
   - Created `README.md` and updated `ARCHITECTURE.md` with full product, pipeline, and security documentation.

---

# Security Summary

| Finding / Risk Area | Severity | Location | Remediation Applied |
| :--- | :--- | :--- | :--- |
| **SVG Attribute Injection via Avatar Options** (`GHSA-gcr2-9v8m-gq45` in `@dicebear/core`) | Medium | `src/components/avatar/BiblicalAvatar.tsx` | Added strict regex whitelist `sanitizeHex6` (`^[0-9A-Fa-f]{6}$`) for `bgColor`, `skinColor`, and `hairColor`, plus `sanitizeAvatarSeed` (`[^a-zA-Z0-9_\u0400-\u04FF-]`) before invoking `createAvatar()`. |
| **HTML Injection in Leaflet Map Tooltips** | Medium | `src/components/map/BibleMapView.tsx` | Added `escapeHtml()` helper and escaped all place names, metadata, and region titles before passing HTML strings to `marker.bindTooltip()`. |
| **Rate-Limit Bypass Behind Cloud Run Proxy** | Medium | `server.ts` | Enabled `app.set('trust proxy', 1)` so per-IP rate limiting keys on the client's actual IP rather than the shared proxy address; added `Content-Security-Policy` and `Cache-Control: no-store` on `/api/*`. |
| **Firestore Schema Desync for Extended Avatar Fields & Talents** | Low | `firestore.rules`, `src/services/firebaseService.ts` | Updated `isValidAvatarMap()` and `isValidUserPrivate()` in `firestore.rules` and `firebaseService.ts` to validate and sync `style`, `seed`, `bgColor`, `skinColor`, `hairColor`, `aura`, `pet`, `titleId`, and `talents` with strict type and length bounds. |

## PoC Verification

| Vulnerability / Check | Verification Method | Result |
| :--- | :--- | :--- |
| **DiceBear SVG Option Sanitization** | Passed malformed color payload `ff0000" onload="alert(1)` and seed `<script>evil()</script>` through `sanitizeHex6` and `sanitizeAvatarSeed` in `BiblicalAvatar.tsx`. | Malformed hex falls back to safe default (`2D6A4F`), and non-alphanumeric characters are stripped from `seed` (`scriptevilscript`), preventing any SVG attribute breakout. |
| **Leaflet Tooltip HTML Escaping** | Verified `escapeHtml` against `<img src=x onerror=alert(1)>` in `BibleMapView.tsx`. | Output is safely encoded as `&lt;img src=x onerror=alert(1)&gt;`, rendering inert text inside Leaflet tooltips. |
| **Firestore Rules Static & Deployment Verification** | Executed `npx eslint firestore.rules` and deployed rules via `DeployRules` RPC. | `0` lint/security errors; rules compiled and deployed cleanly to `ai-studio-e29d203b-246f-43f4-85d2-073db115b948`. |
| **Server Upstream Proxy Path Traversal & SSRF Check** | Verified `/api/bolls/chapter/:translation/:book/:chapter` and `/api/bolls/search/:translation` in `server.ts` against `ALLOWED_BOLLS_TRANSLATIONS` set and integer bounds (`1..66`, `1..150`). | Any unapproved translation or out-of-range book/chapter is rejected with HTTP `400` before reaching `fetch()`. |
