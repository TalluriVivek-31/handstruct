/**
 * GestureDetector.js — High-level gesture state machine
 * Converts raw hand landmarks into discrete named gestures.
 */

import {
  isPinching, getPinchDistance, twoHandDistance,
  twoHandAngle, twoHandCenter, tipToNDC, wristToWorld, normToWorld,
  countExtendedFingers, classifyFingerGesture,
} from './HandTracker.js';

const PINCH_ON  = 0.060;
const PINCH_OFF = 0.085; // hysteresis

export function createGestureDetector() {
  // Per-hand pinch state (hysteresis)
  const pinchState = [false, false];

  /** Process one frame of hand data. Returns gesture summary. */
  function detect(hands) {
    const summary = {
      count:    hands.length,
      hand:     [], // per-hand data
      twoHand:  null,
    };

    hands.forEach(({ landmarks: lm, label }, i) => {
      const wasPinching = pinchState[i];
      const dist        = getPinchDistance(lm);

      // Hysteresis: need to cross a wider threshold to release
      let pinching = wasPinching
        ? dist < PINCH_OFF
        : dist < PINCH_ON;
      pinchState[i] = pinching;

      const ndc         = tipToNDC(lm);
      const wPos        = wristToWorld(lm);
      const tipLM       = lm[8]; // index tip
      const fingerCount = countExtendedFingers(lm);
      const fingerGesture = classifyFingerGesture(lm);

      summary.hand.push({
        label,
        landmarks:     lm,
        pinching,
        pinchDist:     dist,
        pinchStart:    !wasPinching && pinching,
        pinchEnd:      wasPinching && !pinching,
        fingerCount,
        fingerGesture,
        ndc,
        worldPos:      wPos,
        tipNorm:       { x: tipLM.x, y: tipLM.y },
        tipWorld:      normToWorld(tipLM.x, tipLM.y, wPos.z),
      });
    });

    // Two-hand metrics
    if (summary.count === 2) {
      const lm0 = hands[0].landmarks;
      const lm1 = hands[1].landmarks;
      summary.twoHand = {
        dist:   twoHandDistance(lm0, lm1),
        angle:  twoHandAngle(lm0, lm1),
        center: twoHandCenter(lm0, lm1),
        bothPinching: pinchState[0] && pinchState[1],
      };
    }

    return summary;
  }

  function reset() {
    pinchState[0] = false;
    pinchState[1] = false;
  }

  return { detect, reset };
}
