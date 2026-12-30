/**
 * MediaPipe 478-landmark index constants.
 * Indices and left/right roles follow the deterministic facial-geometry research
 * spec (viewer-left = person's right; mirror is not applied). 468 mesh + 10 iris.
 * Verified: viewer-left outer 33 / inner 133 / upper 159 / lower 145 / iris 468;
 * viewer-right outer 263 / inner 362 / upper 386 / lower 374 / iris 473;
 * gonion 172 & 397 lie on FACE_LANDMARKS_FACE_OVAL.
 */

export const IDX = {
  // Eyes (selfie-left / selfie-right per the research spec)
  LEFT_EYE_OUTER: 33,
  LEFT_EYE_INNER: 133,
  LEFT_EYE_UPPER: 159,
  LEFT_EYE_LOWER: 145,
  RIGHT_EYE_OUTER: 263,
  RIGHT_EYE_INNER: 362,
  RIGHT_EYE_UPPER: 386,
  RIGHT_EYE_LOWER: 374,
  LEFT_IRIS_CENTER: 468,
  RIGHT_IRIS_CENTER: 473,

  // Eyebrows
  LEFT_BROW_OUTER: 70,
  LEFT_BROW_INNER: 107,
  LEFT_BROW_PEAK: 52,
  RIGHT_BROW_OUTER: 300,
  RIGHT_BROW_INNER: 336,
  RIGHT_BROW_PEAK: 282,
  GLABELLA: 9,
  FOREHEAD_TOP: 10,

  // Midline / nose (verified against MediaPipe FaceLandmarker topology)
  NASION: 168,
  NOSE_BRIDGE: 6,
  NOSE_TIP: 1,
  NOSE_TIP_FORWARD: 4,
  ALAR_LEFT: 129,
  ALAR_RIGHT: 358,
  SUBNASALE: 2,

  // Philtrum / mouth
  LIPRALE_SUPERIUS: 0,
  PHILTRUM_TOP: 13,
  STOMION_UPPER: 13,
  STOMION_LOWER: 14,
  LIP_TOP: 13,
  LIP_BOTTOM: 14,
  LIPRALE_INFERIUS: 17,
  MOUTH_LEFT: 61,
  MOUTH_RIGHT: 291,
  LIPS_CENTER: 0,

  // Jaw / chin / cheeks
  CHIN: 152,
  GONION_LEFT: 172,
  GONION_RIGHT: 397,
  CHEEK_LEFT: 234,
  CHEEK_RIGHT: 454,
} as const;

export const IRIS_INDICES = {
  LEFT: [IDX.LEFT_IRIS_CENTER, 469, 470, 471, 472],
  RIGHT: [IDX.RIGHT_IRIS_CENTER, 474, 475, 476, 477],
} as const;

/** Eye contour sets (outer, inner, upper, lower). */
export const EYE_INDICES = {
  LEFT: [IDX.LEFT_EYE_OUTER, IDX.LEFT_EYE_INNER, IDX.LEFT_EYE_UPPER, IDX.LEFT_EYE_LOWER],
  RIGHT: [IDX.RIGHT_EYE_OUTER, IDX.RIGHT_EYE_INNER, IDX.RIGHT_EYE_UPPER, IDX.RIGHT_EYE_LOWER],
} as const;

/** Bilateral pairs used for symmetry (selfie-left, selfie-right). */
export const SYMMETRY_PAIRS: Array<[number, number]> = [
  [IDX.LEFT_EYE_OUTER, IDX.RIGHT_EYE_OUTER],
  [IDX.LEFT_EYE_INNER, IDX.RIGHT_EYE_INNER],
  [IDX.LEFT_EYE_UPPER, IDX.RIGHT_EYE_UPPER],
  [IDX.LEFT_EYE_LOWER, IDX.RIGHT_EYE_LOWER],
  [IDX.MOUTH_LEFT, IDX.MOUTH_RIGHT],
  [IDX.CHEEK_LEFT, IDX.CHEEK_RIGHT],
  [IDX.ALAR_LEFT, IDX.ALAR_RIGHT],
  [IDX.LEFT_BROW_OUTER, IDX.RIGHT_BROW_OUTER],
  [IDX.LEFT_BROW_INNER, IDX.RIGHT_BROW_INNER],
  [IDX.LEFT_BROW_PEAK, IDX.RIGHT_BROW_PEAK],
];

/** Midline anchor points. */
export const MIDLINE_ANCHORS = [IDX.GLABELLA, IDX.NOSE_TIP, IDX.SUBNASALE, IDX.PHILTRUM_TOP, IDX.CHIN];

/** Facial oval (face contour) index list. */
export const FACE_OVAL = [
  10, 338, 297, 332, 284, 251, 389, 356, 454, 323, 361, 288, 397, 365, 379, 378,
  400, 377, 152, 148, 176, 149, 150, 136, 172, 58, 132, 93, 234, 127, 162, 21,
  54, 103, 67, 109,
] as const;
