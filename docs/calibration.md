# Calibration guide

Run `npm run setup` then `npm run dev` (http://localhost:5173).

Verify on real photos under different conditions:
1. **Pose**: frontal within ±15° yaw/pitch (matrix-based pose shown in Results). Off-axis scans show a warning.
2. **Lighting**: `sLum` near 1 when mean luminance ≈ 128; `sSym` near 1 when left/right face illumination matches; `sFocus` near 1 when Laplacian variance ≥ 100.
3. **Scale invariance**: move the camera closer/farther — all ratio metrics must stay unchanged (unit-tested).
4. **Roll**: tilt the phone — landmarks are roll-normalized before measurement; ratios must stay stable.
5. **Consistency**: take 3 scans in the same lighting; Overall, pillar scores, and raw ratios should agree within a few points.

Only edit ideal bands and sigmas in `src/engine/config.ts`; never insert synthetic scores or demo measurements into the production pipeline.
