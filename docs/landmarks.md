# MediaPipe 478 indices & deterministic algorithm

Indices follow the research spec (`SPEC.md` / attached Umax Product Research doc), selfie left/right convention (mirror not applied).

## Core indices

| Landmark | Index |
|---|---|
| Left eye outer / inner / upper / lower | 33 / 133 / 159 / 153 |
| Right eye outer / inner / upper / lower | 263 / 362 / 386 / 373 |
| Left / right iris center | 468 / 473 (iris rings 469–472, 474–477) |
| Left brow outer / inner / peak | 70 / 107 / 52 |
| Right brow outer / inner / peak | 300 / 336 / 282 |
| Glabella / forehead top | 9 / 10 |
| Nose tip / subnasale / alae | 4 / 2 / 129, 358 |
| Philtrum / upper lip / lower lip | 13 / 13 / 14 |
| Mouth left / right / center | 61 / 291 / 0 |
| Chin / bigonial proxies / zygions | 152 / 172, 397 / 234, 454 |

## Preprocessing
1. `outputFacialTransformationMatrixes: true` → Euler yaw/pitch/roll from the 4×4 matrix R (Z–Y–X):
   `pitch = atan2(-R20, sqrt(R21² + R22²))`, `yaw = atan2(R10, R00)`, `roll = atan2(R21, R22)`.
   Frontal pass: |yaw| ≤ 15°, |pitch| ≤ 15°. Otherwise flagged `turned`/`tilted`.
2. Roll normalization: `roll = atan2(y263 - y33, x263 - x33)`; rotate all 478 landmarks by −roll around the eye midpoint.
3. Scale: all ratios normalized by IPD (3D |468−473|, eye-corner fallback) or face width |234−454| / height |9−152|.

## Metrics (scored vs descriptive)

| Metric | Formula | Ideal band / σ | Source |
|---|---|---|---|
| ear | mean |upper−lower|/|outer−inner| | [0.25,0.30] / 0.05 | Soukupova & Cech 2016 |
| ipdWidthRatio | 3D IPD / |234−454| | [0.45,0.55] / 0.05 | anthropometry |
| lowerThirdRatio | |152−2| / |2−9| | [0.9,1.1] / 0.05 | facial thirds |
| fwr | |234−454| / |9−2| | [1.85,1.95] / 0.05 | Weston/Weinberg |
| symmetryScore | mean normalized bilateral deviation (10 pairs) | [0,0] / 0.04 | symmetry = 0 |
| canthalTilt, intercanthalRatio, eyebrowTilt, chinPhiltrumRatio, bigonialBizygomatic, midfaceCompactness, noseToIntercanthal, eyeHeightDelta, midlineDrift, mouthCornerSymmetry, thirdsBalance | see `config.ts` | descriptive (no score) | no defensible norm |

## Scoring
- Gaussian (smooth, no plateau): `round(clamp(96*exp(-0.5*((v-μ)/σ)²), 25, 96))`, μ=(min+max)/2.
- All distances/angles/ratios are computed in pixel space (`x*imageWidth`, `y*imageHeight`, `z*imageWidth`) with eye-line roll normalization first.
- 5 equal pillars (20% each): Eyes, Jawline & Lips, Cheeks/Midface, Symmetry, Presentation (scanConfidence + skin evenness).
- Overall = weighted average; Potential = Overall/10 (no speculative uplift).
- Image quality: `sLum = clamp(1-|μL-128|/128,0,1)`, `sSym = 1-|μL,left-μL,right|/255`, `sFocus = min(1, LaplacianVariance/100)`; `scanConfidence = 100*(0.4*sLum + 0.3*sSym + 0.3*sFocus)`.
- Skin: CIELAB σL/σa/σb, specular fraction, under-eye L delta from landmark-defined ROI polygons (non-medical).
