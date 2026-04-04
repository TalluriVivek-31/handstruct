/**
 * CursorRenderer.js — 2D overlay: both hand skeletons, beacons & finger-count rings
 */

const CONNECTIONS = [
  [0,1],[1,2],[2,3],[3,4],
  [0,5],[5,6],[6,7],[7,8],
  [0,9],[9,10],[10,11],[11,12],
  [0,13],[13,14],[14,15],[15,16],
  [0,17],[17,18],[18,19],[19,20],
  [5,9],[9,13],[13,17],
];

// Base colors per finger-gesture
const GESTURE_COLORS = {
  none:    { base: '0,229,255',  ring: null },
  pinch:   { base: '255,69,0',   ring: null },
  one:     { base: '0,229,255',  ring: '0,229,255'   }, // cyan  — move/trash
  two:     { base: '0,255,136',  ring: '0,255,136'   }, // green — duplicate
  three:   { base: '230,64,251', ring: '230,64,251'  }, // purple
  four:    { base: '255,185,0',  ring: null },
  open:    { base: '255,255,255',ring: null },
};

const HAND_COLORS = [
  { base: '0,229,255',  grab: '255,69,0'   },  // hand 0
  { base: '0,255,136',  grab: '230,64,251' },  // hand 1
];

export function createCursorRenderer(canvas) {
  const ctx = canvas.getContext('2d');
  let W = window.innerWidth, H = window.innerHeight;

  function resize() {
    W = canvas.width  = window.innerWidth;
    H = canvas.height = window.innerHeight;
  }
  resize();
  window.addEventListener('resize', resize);

  const toX = (nx) => (1 - nx) * W; // mirror
  const toY = (ny) =>       ny  * H;

  /** Draw a single hand skeleton + beacon, with finger-gesture coloring */
  function drawHand(lm, pinching, colorIdx, fingerCount, fingerGesture) {
    const gc  = GESTURE_COLORS[fingerGesture] ?? GESTURE_COLORS.none;
    const hc  = HAND_COLORS[colorIdx % HAND_COLORS.length];
    // Use gesture color if a finger gesture is active
    const col = (fingerCount >= 1 && fingerCount <= 3)
      ? gc.base
      : (pinching ? hc.grab : hc.base);

    // Skeleton lines
    ctx.lineWidth = 1.5;
    CONNECTIONS.forEach(([a, b]) => {
      ctx.beginPath();
      ctx.moveTo(toX(lm[a].x), toY(lm[a].y));
      ctx.lineTo(toX(lm[b].x), toY(lm[b].y));
      ctx.strokeStyle = `rgba(${col}, 0.38)`;
      ctx.stroke();
    });

    // Joint dots — extended fingertips glow brighter
    lm.forEach((pt, i) => {
      const isTip = [4,8,12,16,20].includes(i);
      ctx.beginPath();
      ctx.arc(toX(pt.x), toY(pt.y), isTip ? 4.5 : 2.5, 0, Math.PI*2);
      ctx.fillStyle = `rgba(${col}, ${isTip ? 0.9 : 0.55})`;
      ctx.fill();
    });

    // Index tip beacon
    const tip = lm[8];
    const tx  = toX(tip.x);
    const ty  = toY(tip.y);
    const gRad = (fingerCount >= 1 && fingerCount <= 3) ? 15 : (pinching ? 20 : 13);

    const g = ctx.createRadialGradient(tx, ty, 0, tx, ty, gRad * 2.5);
    g.addColorStop(0,    `rgba(${col}, 0.6)`);
    g.addColorStop(0.45, `rgba(${col}, 0.2)`);
    g.addColorStop(1,    `rgba(${col}, 0)`);
    ctx.beginPath();
    ctx.arc(tx, ty, gRad * 2.5, 0, Math.PI*2);
    ctx.fillStyle = g;
    ctx.fill();

    // Inner core
    ctx.beginPath();
    ctx.arc(tx, ty, gRad * 0.38, 0, Math.PI*2);
    ctx.fillStyle = `rgba(${col}, 1)`;
    ctx.fill();

    // Finger-count orbit ring(s) — animated dashes around the beacon
    if (fingerCount >= 1 && fingerCount <= 3 && gc.ring) {
      const ringR = gRad * 2.0;
      const time  = performance.now() * 0.002;
      for (let r = 0; r < fingerCount; r++) {
        ctx.save();
        ctx.translate(tx, ty);
        ctx.rotate(time + r * (Math.PI * 2 / fingerCount));
        ctx.beginPath();
        ctx.arc(0, 0, ringR + r * 5, 0, Math.PI * 1.3); // partial arc
        ctx.strokeStyle = `rgba(${gc.ring}, ${0.7 - r * 0.1})`;
        ctx.lineWidth   = 1.5;
        ctx.setLineDash([4, 5]);
        ctx.stroke();
        ctx.restore();
      }
      ctx.setLineDash([]);
    }

    // Crosshair
    ctx.save();
    ctx.strokeStyle = `rgba(${col}, 0.35)`;
    ctx.lineWidth   = 1;
    ctx.setLineDash([2, 5]);
    ctx.beginPath(); ctx.moveTo(tx-18, ty); ctx.lineTo(tx+18, ty); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(tx, ty-18); ctx.lineTo(tx, ty+18); ctx.stroke();
    ctx.restore();

    // Pinch bridge (thumb–index)
    if (pinching && fingerCount === 0) {
      const thumb = lm[4];
      ctx.beginPath();
      ctx.moveTo(toX(thumb.x), toY(thumb.y));
      ctx.lineTo(tx, ty);
      ctx.strokeStyle = `rgba(${col}, 0.7)`;
      ctx.lineWidth   = 2;
      ctx.setLineDash([]);
      ctx.stroke();
    }

    // 2-finger line: draw line from index to middle fingertip
    if (fingerCount === 2) {
      const mid = lm[12];
      ctx.beginPath();
      ctx.moveTo(tx, ty);
      ctx.lineTo(toX(mid.x), toY(mid.y));
      ctx.strokeStyle = `rgba(${col}, 0.55)`;
      ctx.lineWidth   = 2;
      ctx.setLineDash([4, 4]);
      ctx.stroke();
      ctx.setLineDash([]);
    }

    // 3-finger triangle: index – middle – ring
    if (fingerCount >= 3) {
      const mid  = lm[12];
      const ring = lm[16];
      ctx.beginPath();
      ctx.moveTo(tx, ty);
      ctx.lineTo(toX(mid.x), toY(mid.y));
      ctx.lineTo(toX(ring.x), toY(ring.y));
      ctx.closePath();
      ctx.strokeStyle = `rgba(${col}, 0.4)`;
      ctx.lineWidth   = 1.5;
      ctx.setLineDash([]);
      ctx.stroke();
    }
  }

  /** Two-hand scale line */
  function drawTwoHandLine(lm0, lm1, dist, refDist) {
    const ax = toX(lm0[8].x), ay = toY(lm0[8].y);
    const bx = toX(lm1[8].x), by = toY(lm1[8].y);
    const ratio = refDist > 0 ? dist / refDist : 1;
    const clr   = ratio > 1 ? '255,107,53' : '0,255,136';
    ctx.beginPath();
    ctx.moveTo(ax, ay); ctx.lineTo(bx, by);
    ctx.strokeStyle = `rgba(${clr}, 0.5)`;
    ctx.lineWidth   = 2;
    ctx.setLineDash([5, 6]);
    ctx.stroke();
    ctx.setLineDash([]);
  }

  /**
   * Main draw — handData: [{ landmarks, pinching, fingerCount, fingerGesture }]
   */
  function draw(handData, twoHand, twoHandRef) {
    ctx.clearRect(0, 0, W, H);

    handData.forEach(({ landmarks, pinching, fingerCount = 0, fingerGesture = 'none' }, i) => {
      drawHand(landmarks, pinching, i, fingerCount, fingerGesture);
    });

    if (twoHand && handData.length === 2 && twoHandRef) {
      drawTwoHandLine(
        handData[0].landmarks,
        handData[1].landmarks,
        twoHand.dist,
        twoHandRef,
      );
    }
  }

  return { draw };
}
