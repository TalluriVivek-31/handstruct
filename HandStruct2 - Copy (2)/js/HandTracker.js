/**
 * HandTracker.js — MediaPipe Hands (both hands)
 * Initialises the tracker, exposes per-frame results.
 */

export function createHandTracker(videoEl, onResults) {
  const hands = new Hands({
    locateFile: (f) =>
      `https://cdn.jsdelivr.net/npm/@mediapipe/hands/${f}`,
  });

  hands.setOptions({
    maxNumHands:             2,
    modelComplexity:         1,
    minDetectionConfidence:  0.72,
    minTrackingConfidence:   0.60,
  });

  hands.onResults(onResults);

  const cam = new Camera(videoEl, {
    onFrame: async () => { await hands.send({ image: videoEl }); },
    width:  640,
    height: 480,
  });

  cam.start();
  return { hands, cam };
}

// ── Landmark indices ─────────────────────────────────────────
export const LM = {
  WRIST:      0,
  THUMB_TIP:  4,
  INDEX_MCP:  5,
  INDEX_TIP:  8,
  MIDDLE_TIP: 12,
  RING_TIP:   16,
  PINKY_TIP:  20,
};

// ── Parse raw MediaPipe results ──────────────────────────────
export function parseResults(results) {
  const out = { hands: [] };

  if (!results.multiHandLandmarks || results.multiHandLandmarks.length === 0) {
    return out;
  }

  results.multiHandLandmarks.forEach((landmarks, i) => {
    let label = 'Unknown';
    if (results.multiHandedness?.[i]) {
      label = results.multiHandedness[i].label; // 'Left' | 'Right'
    }
    out.hands.push({ landmarks, label });
  });

  return out;
}

// ── Single-hand gesture extraction ──────────────────────────

export function getPinchDistance(lm) {
  const t = lm[LM.THUMB_TIP];
  const i = lm[LM.INDEX_TIP];
  return Math.hypot(t.x - i.x, t.y - i.y);
}

export function isPinching(lm, threshold = 0.065) {
  return getPinchDistance(lm) < threshold;
}

/** Estimate Z depth: larger hand area = closer to camera → positive Z */
export function estimateDepth(lm) {
  const w = lm[LM.WRIST];
  const m = lm[LM.MIDDLE_TIP];
  const dist = Math.hypot(m.x - w.x, m.y - w.y);
  // dist ~ 0.12 (far) → 0.35 (close); map to [-3, 3]
  const t = Math.max(0, Math.min(1, (dist - 0.12) / (0.35 - 0.12)));
  return (t - 0.5) * 6;
}

/** Returns index-tip NDC coords for raycasting (accounts for mirror) */
export function tipToNDC(lm) {
  const tip = lm[LM.INDEX_TIP];
  return {
    x:  (1 - tip.x) * 2 - 1,  // mirrored
    y: -(tip.y)     * 2 + 1,
  };
}

/** Map wrist normalised position to Three.js world */
export function wristToWorld(lm, rangeX = 5.5, rangeY = 4.0) {
  const w = lm[LM.WRIST];
  return {
    x: (0.5 - w.x) * rangeX * 2,
    y: (0.5 - w.y) * rangeY * 2,
    z: estimateDepth(lm),
  };
}

/** Map any normalised point to world */
export function normToWorld(nx, ny, z = 0, rangeX = 5.5, rangeY = 4.0) {
  return {
    x: (0.5 - nx) * rangeX * 2,
    y: (0.5 - ny) * rangeY * 2,
    z,
  };
}

// ── Two-hand metrics ─────────────────────────────────────────

/** Distance between two hand index tips (normalised) */
export function twoHandDistance(lm0, lm1) {
  const a = lm0[LM.INDEX_TIP];
  const b = lm1[LM.INDEX_TIP];
  return Math.hypot(a.x - b.x, a.y - b.y);
}

/** Angle between two wrists (radians) */
export function twoHandAngle(lm0, lm1) {
  const a = lm0[LM.WRIST];
  const b = lm1[LM.WRIST];
  return Math.atan2(b.y - a.y, b.x - a.x);
}

/** Center point between two hands (normalised) */
export function twoHandCenter(lm0, lm1) {
  const a = lm0[LM.WRIST];
  const b = lm1[LM.WRIST];
  return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
}

/** Check if a hand is open (all fingers extended, no pinch) */
export function isOpenHand(lm, pinchThreshold = 0.10) {
  return getPinchDistance(lm) > pinchThreshold;
}

// ── Finger counting ──────────────────────────────────────────

/**
 * Count how many of the 4 main fingers (index→pinky) are extended.
 * Compares fingertip Y to proximal knuckle (pip) Y.
 * In image space, smaller Y = higher up = extended.
 */
export function countExtendedFingers(lm) {
  // [tip, pip] pairs for index, middle, ring, pinky
  const pairs = [[8, 6], [12, 10], [16, 14], [20, 18]];
  return pairs.filter(([tip, pip]) => lm[tip].y < lm[pip].y - 0.025).length;
}

/**
 * Named finger-gesture classification based on count.
 * Returns: 'none' | 'one' | 'two' | 'three' | 'four' | 'open'
 */
export function classifyFingerGesture(lm) {
  const count = countExtendedFingers(lm);
  return ['none', 'one', 'two', 'three', 'four', 'open'][Math.min(count, 5)] ?? 'none';
}

/**
 * Returns normalised [0-1] position of the index fingertip.
 */
export function indexTipNorm(lm) {
  return { x: lm[LM.INDEX_TIP].x, y: lm[LM.INDEX_TIP].y };
}
