# FaceMetric — Specification

You are a senior full-stack and computer vision engineer. Build a complete, production-ready, free, privacy-first facial analysis and self-improvement web app (PWA, mobile-first) called "FaceMetric" — inspired by the core UX simplicity of six-metric rating apps, but upgraded with deterministic 3D facial geometry so every scan costs $0 on the server, never uploads user photos, and produces consistent, explainable scores.

### 1. Tech Stack & Zero-Cost Architecture
- Frontend: React + Vite + TypeScript + Tailwind CSS (PWA-installable, mobile-first 9:16 layout, dark modern aesthetic).
- On-device Computer Vision: `@mediapipe/tasks-vision` (Face Landmarker running locally via WebAssembly, extracting 478 3D facial landmarks + 52 blendshapes). Cache the model (~5–8 MB) after first load so repeat scans work offline.
- Data Visualization: HTML5 Canvas (landmark mesh overlay, facial thirds/fifths guide lines, symmetry axis, and shareable PNG rating card export) + crisp bar/radar charts.
- Persistence: Local-first using IndexedDB (for encrypted/local scan history, progress comparison photos, and daily routine streaks) + localStorage (preferences & quiz answers). Zero required backend or login for V1.
- Optional Hybrid Module (clean interface/toggle, disabled by default): `/src/services/visionAdvice.ts` adapter where a user or developer can plug in a server-side Vision API endpoint later for visible skin-texture commentary.

### 2. Core User Flow (5 Screens Only — Zero Friction)
1. **Home / Scan Gate:** One bold primary button ("Scan Face"), subtle trust badge ("100% On-Device • Free • Photos Never Leave Your Phone"), plus quick tab access to Progress and Routine.
2. **Guided Capture Camera (Front + Optional Side Profile):**
   - Live webcam/front-camera view with an oval alignment guide.
   - Real-time **Quality Gate** running before capture is allowed:
     - Single face detected check (visibility/obstruction).
     - Head pose estimation (pitch, yaw, roll within ±8° for front photo; profile angle check for optional side photo).
     - Brightness/lighting balance & blur (Laplacian variance) check.
     - Show clear live feedback chips ("Center face", "More light", "Hold still", "Ready").
   - Also allow uploading an existing clear front photo from gallery.
3. **Six-Factor Rating Card (The Viral Share Screen):**
   - FIFA/Madden-style clean card layout showing **Overall** (0–100 + 0.0–10.0) and **Potential** (calculated realistically from *changeable* factors: skin/lighting/grooming/body-fat indicators + current baseline, never fake hype), alongside 4 pillar bars:
     1. **Jawline & Lower Third** (jaw-to-cheekbone width ratio, gonial angle proxy, chin-to-philtrum ratio, side profile convexity if provided)
     2. **Cheekbones & Midface** (FWHR, midface compactness, bizygomatic proportion, nasal proportion)
     3. **Eye Area & Structure** (canthal tilt, eye aspect ratio, interpupillary distance ratio, eyebrow tilt)
     4. **Harmony & Symmetry** (bilateral landmark deviation, eye height delta, midline drift, mouth corner symmetry, facial thirds & fifths balance)
   - Plus a separate **Skin Clarity / Presentation Proxy** card (local computer-vision heuristics for evenness, redness variance, shine/contrast, and dark-circle brightness relative to cheek luminance—explicitly labeled as lighting-sensitive photo estimates, NOT medical diagnosis).
   - Interactive **Overlay Toggle**: Show/hide the 478-point mesh, horizontal facial thirds, symmetry midline, and angle arcs directly on the photo.
   - **Percentile Bell Curve**: Clearly explain whether the distribution is an *illustrative geometry curve* vs clinical data (do not fabricate fake peer-reviewed claims).
   - **Export Share Card Button**: Renders a crisp 1080×1920 PNG summary card (optionally blurred/cropped photo toggle) ready for TikTok, Instagram Stories, or Telegram.
4. **Breakdown & Transparent Formulas:**
   - Accordion cards for every sub-metric showing: raw measured value, target reference range, deviation, formula used, and plain-language neutral explanation (never insulting, no demographic/race/ethnicity scoring).
   - Explainable confidence score badge (e.g., "Scan Confidence: 88% — Good Lighting").
5. **Action Plan, Daily Routine & Progress Tracker:**
   - Deterministic, rule-based coaching engine that maps the user's lowest-scoring *actionable* pillars + quick onboarding goals (grooming, skincare, posture, haircut framing, fitness) into a ranked 4-week plan.
   - Checkable daily habit list with streak counter.
   - Side-by-side **Progress Comparison** slider pulling past local scans from IndexedDB, comparing raw geometric trends and lighting-matched photos.

### 3. Exact Mathematical & Scoring Engine (`/src/engine/`)
Implement pure TypeScript functions with full unit tests (Vitest) for:
- `pose.ts`: Head pose (yaw/pitch/roll) normalization so slight head tilt doesn't distort ratios.
- `quality.ts`: Lighting mean/std, left-right shadow imbalance, sharpness (variance of Laplacian), landmark visibility.
- `measurements.ts`: Compute Euclidean distances, normalized ratios (scale-invariant using IPD or face height), angles (gonial, canthal tilt, brow tilt, nasolabial & facial convexity for optional side profile), and bilateral mirror symmetry deviations. Document the exact MediaPipe 478 landmark indices used for every metric (verify indices carefully against MediaPipe Face Mesh topology!).
- `scoring.ts`: Smooth **Gaussian-decay scoring** per metric:
  - Within `[idealMin, idealMax]` tolerance band → `100`.
  - Outside tolerance → `100 * Math.exp(-0.5 * Math.pow(excess / sigma, 2))`, clamped to `[10, 100]`.
  - Pillar weights: Eye Area 20%, Cheekbones & Midface 20%, Jawline & Lower Third 25%, Symmetry 15%, Facial Harmony/Thirds 20%. (Re-weight cleanly when optional side profile is included.)
  - Expose every weight and `sigma` parameter inside a single `/src/engine/config.ts` file so I can calibrate scores easily.
- `skinHeuristics.ts`: Safe, lighting-aware pixel analysis on cheek/forehead/under-eye ROIs extracted from landmark polygons (texture roughness variance, local redness ratio in LAB color space, under-eye vs cheek lightness delta, specular highlight ratio).

### 4. Ethics, Safety & Legal Guardrails
- Add a clear, concise disclaimer on onboarding and results: *"Informational & self-improvement estimate based on photo geometry — not medical, dermatological, or objective human-worth evaluation."*
- Neutral, constructive wording only (e.g., "Lower-third proportion sits slightly outside target range — beard/hair framing tips below", never insults or derogatory looksmaxxing slang).
- Zero race, ethnicity, or gender attractiveness stereotyping; provide optional neutral proportion profile selection only if the user wants masculine/feminine styling presets for grooming tips.
- Zero external trackers, zero photo uploads, one-click "Delete All Local Data" button in Settings.

### 5. Deliverables
Build cleanly in phases, outputting complete working code (no placeholders or `// TODO` stubs):
1. Project scaffold (`package.json`, folder structure, Vite PWA config).
2. `/src/engine/` modules (`config.ts`, `landmarks.ts`, `quality.ts`, `pose.ts`, `measurements.ts`, `scoring.ts`, `skinHeuristics.ts`, `coachRules.ts`) + unit tests.
3. All 5 UI screens, Canvas overlay renderer, PNG Share Card generator, and IndexedDB storage layer.
4. Clear setup/run commands and a calibration guide explaining how to test on sample lighting conditions to verify consistent scores.

Start by presenting the complete folder structure and confirming exact MediaPipe 478 landmark indices before writing each file.

build this
