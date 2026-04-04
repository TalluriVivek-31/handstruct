/**
 * hand.js — MediaPipe Hands Integration
 * Initialises the Hands model, runs detection on each webcam frame,
 * and extracts gesture data (wrist position, pinch state, Z depth).
 */

// Landmark indices
const WRIST       = 0;
const THUMB_TIP   = 4;
const INDEX_TIP   = 8;
const MIDDLE_TIP  = 12;
const RING_TIP    = 16;
const PINKY_TIP   = 20;

const PINCH_THRESHOLD = 0.065; // normalised distance for pinch detection

export function createHandTracker(videoEl, onResults) {
  const hands = new Hands({
    locateFile: (file) =>
      `https://cdn.jsdelivr.net/npm/@mediapipe/hands/${file}`,
  });

  hands.setOptions({
    maxNumHands:          1,
    modelComplexity:      1,
    minDetectionConfidence:  0.75,
    minTrackingConfidence:   0.65,
  });

  hands.onResults(onResults);

  // Use Camera utility to feed frames
  const camera = new Camera(videoEl, {
    onFrame: async () => {
      await hands.send({ image: videoEl });
    },
    width:  640,
    height: 480,
  });

  camera.start();

  return { hands, camera };
}

/** Extract normalised [0-1] landmark set from results */
export function getLandmarks(results) {
  if (!results.multiHandLandmarks || results.multiHandLandmarks.length === 0) {
    return null;
  }
  return results.multiHandLandmarks[0];
}

/** Returns {x, y} normalised screen position of the index fingertip */
export function getIndexTip(landmarks) {
  const lm = landmarks[INDEX_TIP];
  return { x: lm.x, y: lm.y };
}

/** Returns {x, y} normalised wrist position */
export function getWristPos(landmarks) {
  const lm = landmarks[WRIST];
  return { x: lm.x, y: lm.y };
}

/**
 * Estimate Z depth from the distance between wrist and middle finger tip.
 * Larger distance = hand closer to camera.
 * Returns value roughly in [-2, 2] (world units).
 */
export function estimateHandZ(landmarks) {
  const w = landmarks[WRIST];
  const m = landmarks[MIDDLE_TIP];
  const dx = m.x - w.x;
  const dy = m.y - w.y;
  const dist = Math.sqrt(dx * dx + dy * dy);
  // dist is typically 0.15 (far) → 0.35 (close)
  // Map to -3 (far) → +3 (close)
  const mapped = (dist - 0.15) / (0.35 - 0.15); // 0..1
  return (mapped - 0.5) * 6;
}

/**
 * Pinch detection: distance between thumb tip and index tip.
 * Returns true if distance < threshold (pinch active).
 */
export function isPinching(landmarks) {
  const t = landmarks[THUMB_TIP];
  const i = landmarks[INDEX_TIP];
  const dx = t.x - i.x;
  const dy = t.y - i.y;
  return Math.sqrt(dx * dx + dy * dy) < PINCH_THRESHOLD;
}

/**
 * Returns the raw pinch distance (for visual feedback).
 */
export function getPinchDistance(landmarks) {
  const t = landmarks[THUMB_TIP];
  const i = landmarks[INDEX_TIP];
  const dx = t.x - i.x;
  const dy = t.y - i.y;
  return Math.sqrt(dx * dx + dy * dy);
}

/**
 * Convert normalised [0-1] hand x,y to Three.js world coords.
 * x:  0 (right in webcam) → +rangeX,  1 → -rangeX  (mirrored)
 * y:  0 (top)             → +rangeY,  1 → -rangeY
 */
export function handToWorld(nx, ny, z = 0, rangeX = 4.5, rangeY = 3.5) {
  const wx = (0.5 - nx) * rangeX * 2;
  const wy = (0.5 - ny) * rangeY * 2;
  return { x: wx, y: wy, z };
}
