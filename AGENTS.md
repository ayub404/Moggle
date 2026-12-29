# AGENTS.md

Guidance for AI agents working in this repo. Keep changes consistent with the spec in `SPEC.md`.

## Commands
- `npm run setup` — fetch the MediaPipe model and copy WASM into `public/`.
- `npm run dev` — dev server (WASM copy runs automatically via `predev`).
- `npm run build` — `tsc --noEmit && vite build` (also copies WASM via `prebuild`).
- `node scripts/make-standalone.mjs` — after build, inline dist JS/CSS into single-file `facemetric.html` (runs from `file://`; MediaPipe falls back to CDN).
- `npm test` / `npm run test:watch` — Vitest.
- `npm run typecheck` — `tsc --noEmit`.

## Layout
- `src/engine/` — pure TypeScript, no React/DOM/MediaPipe imports. Modules: `config.ts` (all weights, ideal bands, sigma), `landmarks.ts` (all MediaPipe index constants), `geometry.ts`, `pose.ts`, `quality.ts`, `measurements.ts`, `scoring.ts`, `skinHeuristics.ts`, `coachRules.ts`, `analyzeFace.ts`, `landmarker.ts` (MediaPipe lazy loader, CDN wasm/model URLs), `types.ts`. Tests in `src/engine/__tests__/`.
- `src/vision/` — MediaPipe wrapper (`faceLandmarker.ts`).
- `src/services/` — IndexedDB storage (`storage.ts`), optional advice adapter (`visionAdvice.ts`, disabled by default), share-card PNG renderer (`shareCard.ts`), localStorage preferences (`preferences.ts`).
- `src/screens/` — the 5 screens: Home, Capture, Rating, Breakdown, Routine.
- `src/components/` — canvas overlay, pillar bars, metric accordions, settings panel.
- `public/models/`, `public/wasm/`, `public/icons/`.

## Conventions
- All landmark indices are defined only in `src/engine/landmarks.ts`. Never hardcode index numbers elsewhere.
- All calibration constants (weights, ideal bands, sigma) live only in `src/engine/config.ts`.
- Engine functions must be pure and null-safe: invalid/missing landmarks yield `null`, never `NaN`/`Infinity` or throws.
- Gaussian score: inside `[idealMin, idealMax]` → 100; outside → `clamp(100 * exp(-0.5 * (excess/sigma)^2), 10, 100)`.
- `LandmarkOverlay`: photo and landmarks are drawn on the same canvas through ONE contain rect `(offsetX, offsetY, drawW, drawH)` computed from `canvas.width/height` + `naturalWidth/Height`. Canvas backing store stays `maxWidth x maxHeight`; never resize it to the drawn image while reusing letterbox offsets (caused mesh shifted onto chest). Regression test: `src/components/__tests__/LandmarkOverlay.test.tsx`.
- No photo ever leaves the device; all persistence is IndexedDB (scans) + localStorage (preferences).
- Neutral, non-judgmental wording only; never insult or make demographic/race/ethnicity judgments.
- No `// TODO` or placeholder stubs in shipped code.

## Docs
- `docs/landmarks.md` — exact MediaPipe indices used by each metric.
- `docs/calibration.md` — how to verify score consistency across lighting conditions.
